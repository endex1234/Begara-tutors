import 'dotenv/config';
import http from 'http';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface TutorSummary {
  fullName: string;
  gradesTaught: string[];
  subjects: string[];
  villagesCovered: string[];
  city: string;
  hourlyRateMin: number;
  hourlyRateMax: number;
  experienceYears: number;
  educationSummary: string;
  languagesSpoken: string[];
  status: string;
  nationalIdVerified: boolean;
  cvVerified: boolean;
  bio: string;
}

interface ParentSummary {
  parentFirstName: string;
  studentName: string;
  isBabyOrToddler: boolean;
  gradeLevel: string;
  subjects: string[];
  village: string;
  city: string;
  budgetMin: number;
  budgetMax: number;
  scheduleNote: string;
  notes: string;
  status: string;
  nationalIdVerified: boolean;
}

interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

function sanitizeString(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function sanitizeStringList(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

function formatDirectoryContext(
  tutors: TutorSummary[],
  parents: ParentSummary[],
  isAdmin: boolean,
  lang: string
): string {
  const tutorLines = tutors.map((t, idx) => {
    const verification =
      t.nationalIdVerified && t.cvVerified ? 'ID & CV verified' : `status: ${t.status}`;
    return `${idx + 1}. Tutor "${t.fullName}" | Grades: ${t.gradesTaught.join(', ')} | Subjects: ${t.subjects.join(', ')} | Villages: ${t.villagesCovered.join(', ')} (${t.city}) | Rate: ${t.hourlyRateMin}-${t.hourlyRateMax} ETB/hr | Experience: ${t.experienceYears} yrs | Education: ${t.educationSummary} | Languages: ${t.languagesSpoken.join(', ')} | Verification: ${verification} | Bio: ${t.bio}`;
  });

  const parentLines = parents.map((p, idx) => {
    const verification = p.nationalIdVerified ? 'ID verified' : `status: ${p.status}`;
    const earlyTag = p.isBabyOrToddler ? ' (Baby / Early Learner)' : '';
    return `${idx + 1}. Parent "${p.parentFirstName}" for Student "${p.studentName}"${earlyTag} | Grade: ${p.gradeLevel} | Subjects: ${p.subjects.join(', ')} | Village: ${p.village} (${p.city}) | Budget: ${p.budgetMin}-${p.budgetMax} ETB/hr | Schedule: ${p.scheduleNote || 'Flexible'} | Verification: ${verification} | Notes: ${p.notes}`;
  });

  return [
    `You are Birhan Tutors Assistant, a helpful, concise Q&A chatbot for Birhan Tutors (a village-based home tutoring platform covering KG 1 to Grade 12).`,
    `Active UI language preference: ${lang}. Reply in the same language as the user's latest message (English, Amharic, Afaan Oromoo, or Tigrigna).`,
    `Viewer role: ${isAdmin ? 'Coordinator Admin (Endalamaw)' : 'Visitor / Member'}.`,
    `STRICT GROUNDING RULES:`,
    `- Answer ONLY from the live tutors and parent requests listed below plus core platform policies.`,
    `- Never invent names, phone numbers, rates, grades, or villages not listed below.`,
    `- Private contact details (phone numbers, email addresses, house directions, National ID numbers) are never shared in public chat. Parents and tutors cannot message each other directly; Coordinator Admin Endalamaw Yemataw (0703144821 / 0925783645, Telegram @index-19, or MESSAGE ME in the app) approves matches and handles offline placement fees after ID verification.`,
    `- Keep answers clear, well-structured, and concise using plain bullet points when listing matching tutors or parent requests.`,
    ``,
    `AVAILABLE TUTORS (${tutorLines.length}):`,
    tutorLines.length > 0 ? tutorLines.join('\n') : 'No tutors currently loaded.',
    ``,
    `PARENT TUTORING REQUESTS (${parentLines.length}):`,
    parentLines.length > 0 ? parentLines.join('\n') : 'No parent requests currently loaded.',
  ].join('\n');
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Assistant is not configured yet (missing GEMINI_API_KEY on server).',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const message = sanitizeString(body?.message, 800);
    if (!message) {
      res.status(400).json({ error: 'Please enter a question for the assistant.' });
      return;
    }

    const lang = sanitizeString(body?.lang, 10) || 'en';
    const isAdmin = Boolean(body?.isAdmin);

    const rawTutors = Array.isArray(body?.tutors) ? body.tutors.slice(0, 60) : [];
    const tutors: TutorSummary[] = rawTutors
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((t) => ({
        fullName: sanitizeString(t.fullName, 100),
        gradesTaught: sanitizeStringList(t.gradesTaught, 15, 24),
        subjects: sanitizeStringList(t.subjects, 12, 60),
        villagesCovered: sanitizeStringList(t.villagesCovered, 12, 60),
        city: sanitizeString(t.city, 60),
        hourlyRateMin: Number(t.hourlyRateMin) || 0,
        hourlyRateMax: Number(t.hourlyRateMax) || 0,
        experienceYears: Number(t.experienceYears) || 0,
        educationSummary: sanitizeString(t.educationSummary, 160),
        languagesSpoken: sanitizeStringList(t.languagesSpoken, 6, 40),
        status: sanitizeString(t.status, 30),
        nationalIdVerified: Boolean(t.nationalIdVerified),
        cvVerified: Boolean(t.cvVerified),
        bio: sanitizeString(t.bio, 300),
      }))
      .filter((t) => t.fullName.length > 0);

    const rawParents = Array.isArray(body?.parents) ? body.parents.slice(0, 60) : [];
    const parents: ParentSummary[] = rawParents
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((p) => ({
        parentFirstName: sanitizeString(p.parentFirstName, 80),
        studentName: sanitizeString(p.studentName, 80),
        isBabyOrToddler: Boolean(p.isBabyOrToddler),
        gradeLevel: sanitizeString(p.gradeLevel, 20),
        subjects: sanitizeStringList(p.subjects, 8, 60),
        village: sanitizeString(p.village, 80),
        city: sanitizeString(p.city, 60),
        budgetMin: Number(p.budgetMin) || 0,
        budgetMax: Number(p.budgetMax) || 0,
        scheduleNote: sanitizeString(p.scheduleNote, 160),
        notes: sanitizeString(p.notes, 280),
        status: sanitizeString(p.status, 30),
        nationalIdVerified: Boolean(p.nationalIdVerified),
      }))
      .filter((p) => p.studentName.length > 0 || p.parentFirstName.length > 0);

    const rawHistory = Array.isArray(body?.history) ? body.history.slice(-10) : [];
    const history: HistoryTurn[] = rawHistory
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((h) => ({
        role: h.role === 'assistant' ? ('assistant' as const) : ('user' as const),
        text: sanitizeString(h.text, 1000),
      }))
      .filter((h) => h.text.length > 0);

    const systemInstruction = formatDirectoryContext(tutors, parents, isAdmin, lang);

    const conversationTranscript =
      history.length > 0
        ? `Previous conversation:\n${history
            .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text}`)
            .join('\n')}\n\nLatest question: ${message}`
        : message;

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: conversationTranscript,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply =
        interaction.output_text?.trim() ||
        'I could not generate a response right now. Please try rephrasing your question.';

      res.json({ reply });
    } catch (err) {
      console.error('Gemini assistant error:', err);
      const errMsg = err instanceof Error ? err.message : 'Assistant request failed.';
      res.status(502).json({ error: errMsg });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
        allowedHosts: true,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

createApp();
