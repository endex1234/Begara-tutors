import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { getApp, getApps, initializeApp, type App as FirebaseAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_STUDY_UPLOADS_PER_USER = 2;
const ADMIN_EMAIL = 'nbrete2013@gmail.com';
const studyUploadHashesByUid = new Map<string, Set<string>>();
const assistantAskedUids = new Set<string>();
const assistantInFlightUids = new Set<string>();

function getFirebaseProjectConfig(): { projectId: string; firestoreDatabaseId: string } | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string; firestoreDatabaseId?: string };
    const projectId = typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
    const firestoreDatabaseId =
      typeof parsed.firestoreDatabaseId === 'string' && parsed.firestoreDatabaseId.trim()
        ? parsed.firestoreDatabaseId.trim()
        : '(default)';
    if (!projectId || projectId === 'remixed-project-id') {
      return null;
    }
    return { projectId, firestoreDatabaseId };
  } catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
    return null;
  }
}

function getFirebaseAdminApp(): FirebaseAdminApp | null {
  try {
    if (getApps().length > 0) {
      return getApp();
    }
    const cfg = getFirebaseProjectConfig();
    if (!cfg) {
      return null;
    }
    return initializeApp({ projectId: cfg.projectId });
  } catch (err) {
    console.error('Failed to initialize Firebase Admin for token verification:', err);
    return null;
  }
}

async function isVerifiedPublishedLibraryFile(
  materialId: string,
  fileDataUrl: string
): Promise<boolean> {
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(materialId)) return false;
  const cfg = getFirebaseProjectConfig();
  if (!cfg) return false;
  try {
    const baseDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/studyMaterials/${encodeURIComponent(
      materialId
    )}`;
    const res = await fetch(baseDocUrl, { signal: AbortSignal.timeout(3500) });
    if (!res.ok) return false;
    const docJson = (await res.json()) as {
      fields?: {
        published?: { booleanValue?: boolean };
        hasFile?: { booleanValue?: boolean };
        fileDataUrl?: { stringValue?: string };
      };
    };
    if (
      docJson.fields?.published?.booleanValue !== true ||
      docJson.fields?.hasFile?.booleanValue !== true
    ) {
      return false;
    }
    const storedUrl = docJson.fields?.fileDataUrl?.stringValue || '';
    if (storedUrl && storedUrl === fileDataUrl) {
      return true;
    }
    if (storedUrl.startsWith('chunked://')) {
      const chunkRes = await fetch(`${baseDocUrl}/fileChunks/study_0`, {
        signal: AbortSignal.timeout(3500),
      });
      if (!chunkRes.ok) return false;
      const chunkJson = (await chunkRes.json()) as {
        fields?: { data?: { stringValue?: string } };
      };
      const firstChunk = chunkJson.fields?.data?.stringValue || '';
      return firstChunk.length > 0 && fileDataUrl.startsWith(firstChunk);
    }
    return false;
  } catch {
    return false;
  }
}

async function hasPersistedAssistantUsage(uid: string, idToken: string): Promise<boolean> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return false;
  const cfg = getFirebaseProjectConfig();
  if (!cfg) return false;
  try {
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/assistantUsage/${encodeURIComponent(
      uid
    )}`;
    const res = await fetch(docUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      assistantAskedUids.add(uid);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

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
    `You are Ask Birhan, a helpful, concise Q&A assistant for Birhan Tutors (ብርሃን ቱተርስ — a home-to-home and online 1-to-1 tutoring platform in Addis Ababa and across Ethiopia covering KG 1 to Grade 12).`,
    `Active UI language preference: ${lang}. Reply in the same language as the user's latest message (English, Amharic, Afaan Oromoo, or Tigrigna).`,
    `Viewer role: ${isAdmin ? 'Coordinator Admin (Endalamaw)' : 'Visitor / Member'}.`,
    `STRICT GROUNDING RULES:`,
    `- Answer ONLY from the live tutors and parent requests listed below plus core platform policies.`,
    `- Never invent names, phone numbers, rates, grades, or villages not listed below.`,
    `- Private contact details (phone numbers, email addresses, house directions, National ID numbers) are never shared in public chat. Parents and tutors cannot message each other directly; Coordinator Admin Endalamaw Yemataw (Phone & Telegram: +251 948 039 021 / 0948039021, Jemo, Addis Ababa, or MESSAGE ME in the app) approves matches and handles offline placement fees after ID verification.`,
    `- Keep answers clear, well-structured, and concise using plain bullet points when listing matching tutors or parent requests.`,
    ``,
    `AVAILABLE TUTORS (${tutorLines.length}):`,
    tutorLines.length > 0 ? tutorLines.join('\n') : 'No tutors currently loaded.',
    ``,
    `PARENT TUTORING REQUESTS (${parentLines.length}):`,
    parentLines.length > 0 ? parentLines.join('\n') : 'No parent requests currently loaded.',
  ].join('\n');
}

type InteractionCreateParams = Parameters<GoogleGenAI['interactions']['create']>[0];

function getHttpStatusFromError(err: unknown): number {
  if (typeof err === 'object' && err !== null) {
    const rec = err as { status?: unknown; statusCode?: unknown; cause?: { status?: unknown } };
    if (typeof rec.status === 'number') return rec.status;
    if (typeof rec.statusCode === 'number') return rec.statusCode;
    if (typeof rec.cause?.status === 'number') return rec.cause.status;
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (/\b429\b|rate limit|resource_exhausted|too_many_requests/i.test(msg)) return 429;
  if (/\b503\b|high demand|overloaded|unavailable/i.test(msg)) return 503;
  return 502;
}

function getRetryDelayMs(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/retry in\s+(\d+(?:\.\d+)?)\s*s/i);
  if (match) {
    const secs = Number(match[1]);
    if (Number.isFinite(secs) && secs > 0) {
      return Math.min(Math.ceil(secs * 1000) + 250, 8000);
    }
  }
  return 2000;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function createGeminiInteraction(
  apiKey: string,
  params: Omit<InteractionCreateParams, 'model' | 'stream'>
) {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const attempts: Array<{ model: string; thinkingLevel: 'low' | 'minimal' }> = [
    { model: 'gemini-helium', thinkingLevel: 'low' },
    { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' },
    { model: 'gemini-helium', thinkingLevel: 'low' },
  ];

  let lastErr: unknown;
  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    try {
      return await ai.interactions.create({
        ...params,
        model: attempt.model,
        generation_config: { thinking_level: attempt.thinkingLevel },
        stream: false,
        store: false,
      });
    } catch (err) {
      lastErr = err;
      const status = getHttpStatusFromError(err);
      const isTransient = status === 429 || status === 503;
      if (!isTransient || i === attempts.length - 1) {
        throw err;
      }
      const delay = i === 0 ? 500 : getRetryDelayMs(err);
      await waitMs(delay);
    }
  }
  throw lastErr;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Assistant is not configured yet (missing GEMINI_API_KEY on server).',
      });
      return;
    }

    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
    const idToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : '';

    if (!idToken) {
      res.status(401).json({
        error: 'Please sign in with Google before using Ask Birhan.',
      });
      return;
    }

    const adminApp = getFirebaseAdminApp();
    if (!adminApp) {
      res.status(503).json({
        error: 'Authentication verification is unavailable on server.',
      });
      return;
    }

    let authenticatedUid = '';
    try {
      const decoded = await getAdminAuth(adminApp).verifyIdToken(idToken);
      if (!decoded?.uid) {
        res.status(401).json({
          error: 'Please sign in with Google before using Ask Birhan.',
        });
        return;
      }
      authenticatedUid = decoded.uid;
    } catch {
      res.status(401).json({
        error: 'Your sign-in session is invalid or expired. Please sign in with Google again.',
      });
      return;
    }

    if (
      assistantAskedUids.has(authenticatedUid) ||
      (await hasPersistedAssistantUsage(authenticatedUid, idToken))
    ) {
      res.status(429).json({
        error:
          'Question limit reached (1 / 1 used). Each signed-in account can use Ask Birhan once.',
      });
      return;
    }

    if (assistantInFlightUids.has(authenticatedUid)) {
      res.status(429).json({
        error: 'Your Ask Birhan question is already being processed. Please wait a moment.',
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

    const systemInstruction = formatDirectoryContext(tutors, parents, isAdmin, lang);

    assistantInFlightUids.add(authenticatedUid);
    try {
      const interaction = await createGeminiInteraction(apiKey, {
        input: message,
        system_instruction: systemInstruction,
      });

      const reply =
        interaction.output_text?.trim() ||
        'I could not generate a response right now. Please try rephrasing your question.';

      assistantAskedUids.add(authenticatedUid);
      res.json({ reply });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      if (status === 429) {
        res.status(429).json({
          error: 'The AI assistant is busy right now (rate limit reached). Please wait a few seconds and try again.',
        });
      } else if (status === 503) {
        res.status(503).json({
          error: 'The AI assistant is temporarily experiencing high demand. Please try again in a moment.',
        });
      } else {
        console.error('Gemini assistant error:', err);
        const errMsg = err instanceof Error ? err.message : 'Assistant request failed.';
        res.status(502).json({ error: errMsg });
      }
    } finally {
      assistantInFlightUids.delete(authenticatedUid);
    }
  });

  app.post('/api/learn/study', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Study AI bot is not configured yet (missing GEMINI_API_KEY on server).',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawMode = sanitizeString(body?.mode, 20);
    const mode: 'notes' | 'questions' | 'answers' | 'qa' | 'quiz' | 'exam' | 'hint' | 'flashcards' | 'lesson_plan' | 'diagnostic' =
      rawMode === 'questions' ||
      rawMode === 'answers' ||
      rawMode === 'qa' ||
      rawMode === 'quiz' ||
      rawMode === 'exam' ||
      rawMode === 'hint' ||
      rawMode === 'flashcards' ||
      rawMode === 'lesson_plan' ||
      rawMode === 'diagnostic'
        ? rawMode
        : 'notes';

    const gradeLevel = sanitizeString(body?.gradeLevel, 24) || 'Grade 8';
    const durationMinutesRaw = Number(body?.durationMinutes);
    const durationMinutes =
      durationMinutesRaw === 60 || durationMinutesRaw === 90 || durationMinutesRaw === 120
        ? durationMinutesRaw
        : 60;
    const subject = sanitizeString(body?.subject, 80) || 'General';
    const chapterTitle = sanitizeString(body?.chapterTitle, 180) || 'Ethiopian Curriculum Topic';
    const chapterNotes = sanitizeString(body?.chapterNotes, 8000);
    const studentPrompt = sanitizeString(body?.prompt, 2000);
    const contextQuestions = sanitizeString(body?.contextQuestions, 6000);
    const lang = sanitizeString(body?.lang, 10) || 'en';
    const fileDataUrl = typeof body?.fileDataUrl === 'string' ? body.fileDataUrl.trim() : '';
    const materialId = sanitizeString(body?.materialId, 128);

    if (fileDataUrl.length > 4_600_000) {
      res.status(413).json({ error: 'Attached textbook file exceeds the 3 MB processing limit.' });
      return;
    }

    if (fileDataUrl.length > 0) {
      const authHeader =
        typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
      const idToken = authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : '';

      if (!idToken) {
        res.status(401).json({
          error: 'Please sign in with Google before uploading a file to the AI Study Bot.',
        });
        return;
      }

      const adminApp = getFirebaseAdminApp();
      if (!adminApp) {
        res.status(503).json({
          error: 'Authentication verification is unavailable on server.',
        });
        return;
      }

      let authenticatedUid = '';
      try {
        const decoded = await getAdminAuth(adminApp).verifyIdToken(idToken);
        if (!decoded?.uid) {
          res.status(401).json({
            error: 'Please sign in with Google before uploading a file to the AI Study Bot.',
          });
          return;
        }
        authenticatedUid = decoded.uid;
      } catch {
        res.status(401).json({
          error: 'Your sign-in session is invalid or expired. Please sign in with Google again.',
        });
        return;
      }

      const isLibraryFile = materialId
        ? await isVerifiedPublishedLibraryFile(materialId, fileDataUrl)
        : false;

      if (!isLibraryFile) {
        const fileHash = crypto.createHash('sha256').update(fileDataUrl).digest('hex');
        let userHashes = studyUploadHashesByUid.get(authenticatedUid);
        if (!userHashes) {
          userHashes = new Set<string>();
          studyUploadHashesByUid.set(authenticatedUid, userHashes);
        }
        if (!userHashes.has(fileHash)) {
          if (userHashes.size >= MAX_STUDY_UPLOADS_PER_USER) {
            res.status(429).json({
              error:
                'Upload limit reached (2 / 2 used). Maximum 2 file uploads are allowed per account.',
            });
            return;
          }
          userHashes.add(fileHash);
        }
      }
    }

    let attachedMediaBlock:
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'document'; mime_type: string; data: string }
      | null = null;
    let decodedTextFile = '';

    if (fileDataUrl.startsWith('data:')) {
      const commaIdx = fileDataUrl.indexOf(',');
      if (commaIdx !== -1) {
        const header = fileDataUrl.slice(0, commaIdx);
        const rawBody = fileDataUrl.slice(commaIdx + 1).replace(/\s+/g, '');
        const mimeMatch = header.match(/^data:([^;,]+)/i);
        const mime = (mimeMatch ? mimeMatch[1] : '').toLowerCase();
        const isBase64 = /;base64/i.test(header);

        if (isBase64 && rawBody.length > 0) {
          if (
            mime === 'image/jpeg' ||
            mime === 'image/png' ||
            mime === 'image/webp' ||
            mime === 'image/gif'
          ) {
            attachedMediaBlock = { type: 'image', mime_type: mime, data: rawBody };
          } else if (mime === 'application/pdf') {
            attachedMediaBlock = { type: 'document', mime_type: 'application/pdf', data: rawBody };
          } else if (mime.startsWith('text/')) {
            try {
              decodedTextFile = Buffer.from(rawBody, 'base64').toString('utf8').slice(0, 8000);
            } catch {
              decodedTextFile = '';
            }
          }
        }
      }
    }

    const langNames: Record<string, string> = {
      en: 'English',
      am: 'Amharic (አማርኛ)',
      om: 'Afaan Oromoo',
      ti: 'Tigrigna (ትግርኛ)',
    };
    const preferredLangLabel = langNames[lang] || 'English';

    const systemInstruction = [
      `You are Birhan Learn Online AI Tutor — an Ethiopian curriculum study assistant covering KG 1 through Grade 12.`,
      `Student Grade: ${gradeLevel} | Subject: ${subject} | Unit/Topic: ${chapterTitle}.`,
      `Target response language: ${preferredLangLabel} (unless the student's question explicitly asks in another language, in which case reply in their question's language).`,
      `Rules:`,
      `- Ground your explanation in the attached textbook PDF/page image and provided chapter notes when available, and align explanations with Ethiopian Ministry of Education standards for ${gradeLevel}.`,
      `- Keep explanations age-appropriate for ${gradeLevel}, crystal-clear, structured with clean headings and bullet points, and encouraging.`,
      `- Never fabricate citations or claim external sources you didn't read.`,
    ].join('\n');

    let taskPrompt = '';
    if (mode === 'notes') {
      taskPrompt = [
        `Create well-structured Study Notes for "${chapterTitle}" (${subject}, ${gradeLevel}).`,
        `Include: 1) Core Concepts & Definitions, 2) Key Rules / Formulas / Vocabulary, 3) 2 Clear Worked Examples, and 4) Quick Revision Takeaways.`,
        studentPrompt ? `Special focus from student: ${studentPrompt}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
    } else if (mode === 'questions') {
      taskPrompt = [
        `Generate Practice Questions for "${chapterTitle}" (${subject}, ${gradeLevel}).`,
        `Include: Part A — 5 Multiple-Choice Questions (labeled A, B, C, D), and Part B — 4 Short-Answer / Problem-Solving Questions.`,
        `Do NOT include the full answer key right below the questions so the student can test themselves first (they can click "Answers & Solutions" next).`,
        studentPrompt ? `Special focus from student: ${studentPrompt}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
    } else if (mode === 'answers') {
      taskPrompt = [
        `Provide clear, step-by-step Answers & Solutions for "${chapterTitle}" (${subject}, ${gradeLevel}).`,
        contextQuestions
          ? `Questions to solve and explain:\n${contextQuestions}`
          : '',
        studentPrompt ? `Specific question(s) from student: ${studentPrompt}` : '',
        !contextQuestions && !studentPrompt
          ? `Create 5 key practice problems on this topic and show complete step-by-step answers.`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');
    } else if (mode === 'quiz') {
      taskPrompt = [
        `Create an interactive 5-question Multiple-Choice Quiz for "${chapterTitle}" (${subject}, ${gradeLevel}).`,
        `Respond ONLY with valid JSON (no markdown fences, no commentary) matching this exact shape:`,
        `{"quiz":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"...","topic":"..."}]}`,
        `Each item must have exactly 4 distinct options, correctIndex as integer 0..3, a concise 1-sentence explanation, and a short 2-3 word topic label for weak-topic tracking.`,
        studentPrompt ? `Special focus from student: ${studentPrompt}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
    } else if (mode === 'exam') {
      taskPrompt = [
        `Create a realistic 10-question Ethiopian National Exam practice mock test for ${gradeLevel} ${subject}${chapterTitle ? ` (focus: "${chapterTitle}")` : ''}.`,
        `Match the style and rigor of the Ethiopian Ministry of Education ${gradeLevel === 'Grade 8' ? 'Grade 8 Regional/Ministry' : 'Grade 12 ESSLCE National'} Examination, covering key curriculum topics across the subject.`,
        `Respond ONLY with valid JSON matching the schema: {"quiz":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"...","topic":"..."}]}`,
        `Each item must have exactly 4 distinct options, correctIndex as integer 0..3, a clear 1-2 sentence explanation showing why the correct choice is right, and a short 2-3 word curriculum topic label for weak-area tracking.`,
        studentPrompt ? `Special focus from student: ${studentPrompt}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
    } else if (mode === 'hint') {
      taskPrompt = [
        `The student wants help solving a homework problem from ${gradeLevel} ${subject}${chapterTitle ? ` ("${chapterTitle}")` : ''} using step-by-step hints instead of just copying the answer.`,
        `Structure your response clearly into:`,
        `1) What the Problem Is Asking (restate simply)`,
        `2) Hint 1 — Core Concept / Formula to Recall`,
        `3) Hint 2 — First Step Setup (show how to start WITHOUT finishing the whole calculation)`,
        `4) Hint 3 — Guided Next Step (show the key reasoning or transformation)`,
        `5) Quick Self-Check Tip (how the student can verify their own answer once they solve it)`,
        `Do NOT spoil the full final numerical/letter answer in Hints 1–3; end with a brief "Final Answer Check" line clearly separated at the bottom so the student only reads it after trying.`,
        studentPrompt ? `Student's homework question / note: ${studentPrompt}` : 'Read the attached homework photo or text and guide the student step by step.',
      ]
        .filter(Boolean)
        .join('\n\n');
    } else if (mode === 'flashcards') {
      taskPrompt = [
        `Create 8 concise, high-value study flashcards for "${chapterTitle}" (${subject}, ${gradeLevel}).`,
        `Respond ONLY with valid JSON (no markdown fences, no commentary) matching this exact shape:`,
        `{"cards":[{"front":"...","back":"...","hint":"..."}]}`,
        `Each "front" is a clear question/term (max 140 chars), "back" is a crisp memorable answer/definition (max 240 chars), and "hint" is a short 1-line memory cue.`,
        studentPrompt ? `Special focus from student: ${studentPrompt}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
    } else if (mode === 'lesson_plan') {
      taskPrompt = [
        `Create a practical, ready-to-teach ${durationMinutes}-minute Home Tutoring Lesson Plan for a ${gradeLevel} student studying ${subject}: "${chapterTitle}".`,
        `Structure cleanly with exact minute allocations totaling ${durationMinutes} minutes:`,
        `1) Learning Objectives (2–3 measurable goals)`,
        `2) Warm-Up & Prior Knowledge Check`,
        `3) Core Teaching & Visual/Real-Life Explanation (Ethiopian context examples welcome)`,
        `4) Guided Practice & Student Check-In Questions`,
        `5) Quick Exit Quiz (2 questions)`,
        `6) Homework Checklist for Next Session`,
        studentPrompt ? `Tutor note / student needs: ${studentPrompt}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
    } else if (mode === 'diagnostic') {
      taskPrompt = [
        `Create a fast 5-minute Baseline Diagnostic Checkup for a ${gradeLevel} student studying ${subject}${chapterTitle ? ` (optional focus: "${chapterTitle}")` : ''}.`,
        `Include 6 diverse Multiple-Choice diagnostic questions spanning core foundational units of ${gradeLevel} ${subject} (easy to medium-hard) plus a suggested 4-week Ethiopian curriculum Tutoring Roadmap.`,
        `Respond ONLY with valid JSON (no markdown fences, no commentary) matching this exact shape:`,
        `{"quiz":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"...","topic":"..."}],"roadmap":[{"week":1,"focus":"...","goal":"...","practice":"..."}]}`,
        `Each quiz item must have exactly 4 distinct options, correctIndex 0..3, concise 1-sentence explanation, and a short unit/topic label.`,
        `The roadmap array must have exactly 4 items (week 1, 2, 3, 4) with clear focus, measurable goal, and recommended weekly practice.`,
        studentPrompt ? `Student / parent notes: ${studentPrompt}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
    } else {
      taskPrompt = studentPrompt
        ? `Student question on "${chapterTitle}" (${subject}, ${gradeLevel}): ${studentPrompt}`
        : `Summarize the most important points of "${chapterTitle}" (${subject}, ${gradeLevel}) and give 1 practice question with its answer.`;
    }

    const combinedTextContext = [
      chapterNotes ? `UPLOADED CHAPTER TEXT / NOTES:\n${chapterNotes}` : '',
      decodedTextFile ? `ATTACHED TEXT FILE CONTENT:\n${decodedTextFile}` : '',
      taskPrompt,
    ]
      .filter(Boolean)
      .join('\n\n---\n\n');

    try {
      const inputPayload = attachedMediaBlock
        ? [attachedMediaBlock, { type: 'text' as const, text: combinedTextContext }]
        : combinedTextContext;

      const interaction = await createGeminiInteraction(apiKey, {
        input: inputPayload,
        system_instruction: systemInstruction,
        ...(mode === 'quiz' || mode === 'exam'
          ? {
              response_format: {
                type: 'text' as const,
                mime_type: 'application/json' as const,
                schema: {
                  type: 'object' as const,
                  properties: {
                    quiz: {
                      type: 'array' as const,
                      items: {
                        type: 'object' as const,
                        properties: {
                          question: { type: 'string' as const },
                          options: {
                            type: 'array' as const,
                            items: { type: 'string' as const },
                          },
                          correctIndex: { type: 'integer' as const },
                          explanation: { type: 'string' as const },
                          topic: { type: 'string' as const },
                        },
                        required: ['question', 'options', 'correctIndex', 'explanation', 'topic'],
                      },
                    },
                  },
                  required: ['quiz'],
                },
              },
            }
          : mode === 'diagnostic'
            ? {
                response_format: {
                  type: 'text' as const,
                  mime_type: 'application/json' as const,
                  schema: {
                    type: 'object' as const,
                    properties: {
                      quiz: {
                        type: 'array' as const,
                        items: {
                          type: 'object' as const,
                          properties: {
                            question: { type: 'string' as const },
                            options: {
                              type: 'array' as const,
                              items: { type: 'string' as const },
                            },
                            correctIndex: { type: 'integer' as const },
                            explanation: { type: 'string' as const },
                            topic: { type: 'string' as const },
                          },
                          required: ['question', 'options', 'correctIndex', 'explanation', 'topic'],
                        },
                      },
                      roadmap: {
                        type: 'array' as const,
                        items: {
                          type: 'object' as const,
                          properties: {
                            week: { type: 'integer' as const },
                            focus: { type: 'string' as const },
                            goal: { type: 'string' as const },
                            practice: { type: 'string' as const },
                          },
                          required: ['week', 'focus', 'goal', 'practice'],
                        },
                      },
                    },
                    required: ['quiz', 'roadmap'],
                  },
                },
              }
            : mode === 'flashcards'
              ? {
                  response_format: {
                    type: 'text' as const,
                    mime_type: 'application/json' as const,
                    schema: {
                      type: 'object' as const,
                      properties: {
                        cards: {
                          type: 'array' as const,
                          items: {
                            type: 'object' as const,
                            properties: {
                              front: { type: 'string' as const },
                              back: { type: 'string' as const },
                              hint: { type: 'string' as const },
                            },
                            required: ['front', 'back', 'hint'],
                          },
                        },
                      },
                      required: ['cards'],
                    },
                  },
                }
              : {}),
      });

      const output =
        interaction.output_text?.trim() ||
        'Could not generate study content right now. Please try again.';

      if (mode === 'quiz' || mode === 'exam') {
        let parsedQuiz: Array<{
          question: string;
          options: string[];
          correctIndex: number;
          explanation: string;
          topic: string;
        }> = [];
        try {
          const cleaned = output
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '')
            .trim();
          const startIdx = cleaned.indexOf('{');
          const endIdx = cleaned.lastIndexOf('}');
          const jsonText =
            startIdx !== -1 && endIdx > startIdx ? cleaned.slice(startIdx, endIdx + 1) : cleaned;
          const parsed = JSON.parse(jsonText) as { quiz?: unknown };
          if (Array.isArray(parsed.quiz)) {
            parsedQuiz = parsed.quiz
              .filter(
                (q): q is Record<string, unknown> =>
                  typeof q === 'object' && q !== null && Array.isArray((q as Record<string, unknown>).options)
              )
              .map((q) => {
                const options = (q.options as unknown[])
                  .map((o) => sanitizeString(o, 220))
                  .filter((o) => o.length > 0)
                  .slice(0, 4);
                const rawIdx = Number(q.correctIndex);
                const correctIndex =
                  Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < options.length ? rawIdx : 0;
                return {
                  question: sanitizeString(q.question, 320),
                  options,
                  correctIndex,
                  explanation: sanitizeString(q.explanation, 320) || 'Review the textbook summary for this concept.',
                  topic: sanitizeString(q.topic, 60) || chapterTitle.slice(0, 40),
                };
              })
              .filter((q) => q.question.length > 0 && q.options.length >= 2)
              .slice(0, mode === 'exam' ? 12 : 8);
          }
        } catch {
          parsedQuiz = [];
        }

        if (parsedQuiz.length === 0) {
          res.status(502).json({
            error: 'Could not build an interactive quiz right now. Please try again.',
          });
          return;
        }
        res.json({ quiz: parsedQuiz, output });
        return;
      }

      if (mode === 'flashcards') {
        let parsedCards: Array<{ front: string; back: string; hint: string }> = [];
        try {
          const cleaned = output
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '')
            .trim();
          const startIdx = cleaned.indexOf('{');
          const endIdx = cleaned.lastIndexOf('}');
          const jsonText =
            startIdx !== -1 && endIdx > startIdx ? cleaned.slice(startIdx, endIdx + 1) : cleaned;
          const parsed = JSON.parse(jsonText) as { cards?: unknown };
          if (Array.isArray(parsed.cards)) {
            parsedCards = parsed.cards
              .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
              .map((c) => ({
                front: sanitizeString(c.front, 200),
                back: sanitizeString(c.back, 360),
                hint: sanitizeString(c.hint, 160),
              }))
              .filter((c) => c.front.length > 0 && c.back.length > 0)
              .slice(0, 12);
          }
        } catch {
          parsedCards = [];
        }

        if (parsedCards.length === 0) {
          res.status(502).json({
            error: 'Could not generate flashcards right now. Please try again.',
          });
          return;
        }
        res.json({ cards: parsedCards, output });
        return;
      }

      if (mode === 'diagnostic') {
        let parsedQuiz: Array<{
          question: string;
          options: string[];
          correctIndex: number;
          explanation: string;
          topic: string;
        }> = [];
        let parsedRoadmap: Array<{
          week: number;
          focus: string;
          goal: string;
          practice: string;
        }> = [];
        try {
          const cleaned = output
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '')
            .trim();
          const startIdx = cleaned.indexOf('{');
          const endIdx = cleaned.lastIndexOf('}');
          const jsonText =
            startIdx !== -1 && endIdx > startIdx ? cleaned.slice(startIdx, endIdx + 1) : cleaned;
          const parsed = JSON.parse(jsonText) as { quiz?: unknown; roadmap?: unknown };
          if (Array.isArray(parsed.quiz)) {
            parsedQuiz = parsed.quiz
              .filter(
                (q): q is Record<string, unknown> =>
                  typeof q === 'object' && q !== null && Array.isArray((q as Record<string, unknown>).options)
              )
              .map((q) => {
                const options = (q.options as unknown[])
                  .map((o) => sanitizeString(o, 220))
                  .filter((o) => o.length > 0)
                  .slice(0, 4);
                const rawIdx = Number(q.correctIndex);
                const correctIndex =
                  Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < options.length ? rawIdx : 0;
                return {
                  question: sanitizeString(q.question, 320),
                  options,
                  correctIndex,
                  explanation: sanitizeString(q.explanation, 320) || 'Review this foundational unit together.',
                  topic: sanitizeString(q.topic, 60) || chapterTitle.slice(0, 40),
                };
              })
              .filter((q) => q.question.length > 0 && q.options.length >= 2)
              .slice(0, 8);
          }
          if (Array.isArray(parsed.roadmap)) {
            parsedRoadmap = parsed.roadmap
              .filter((r): r is Record<string, unknown> => typeof r === 'object' && r !== null)
              .map((r, idx) => ({
                week: Number.isInteger(Number(r.week)) && Number(r.week) >= 1 && Number(r.week) <= 8 ? Number(r.week) : idx + 1,
                focus: sanitizeString(r.focus, 140),
                goal: sanitizeString(r.goal, 220),
                practice: sanitizeString(r.practice, 240),
              }))
              .filter((r) => r.focus.length > 0)
              .slice(0, 4);
          }
        } catch {
          parsedQuiz = [];
          parsedRoadmap = [];
        }

        if (parsedQuiz.length === 0) {
          res.status(502).json({
            error: 'Could not generate the diagnostic checkup right now. Please try again.',
          });
          return;
        }
        res.json({ quiz: parsedQuiz, roadmap: parsedRoadmap, output });
        return;
      }

      res.json({ output });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      if (status === 429) {
        res.status(429).json({
          error: 'The AI Study Bot is temporarily busy (rate limit reached). Please wait a few seconds and try again.',
        });
      } else if (status === 503) {
        res.status(503).json({
          error: 'The AI Study Bot is temporarily experiencing high demand. Please try again in a moment.',
        });
      } else {
        console.error('Gemini study bot error:', err);
        const errMsg = err instanceof Error ? err.message : 'Study AI request failed.';
        res.status(502).json({ error: errMsg });
      }
    }
  });

  app.post('/api/admin/reset-quota', async (req: Request, res: Response) => {
    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
    const idToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : '';

    if (!idToken) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return;
    }

    const adminApp = getFirebaseAdminApp();
    if (!adminApp) {
      res.status(503).json({ error: 'Authentication verification is unavailable on server.' });
      return;
    }

    try {
      const decoded = await getAdminAuth(adminApp).verifyIdToken(idToken);
      const isVerifiedAdmin =
        decoded?.email === ADMIN_EMAIL && decoded?.email_verified === true;
      if (!isVerifiedAdmin) {
        res.status(403).json({ error: 'Only the verified coordinator admin can reset quotas.' });
        return;
      }
    } catch {
      res.status(401).json({ error: 'Your admin session is invalid or expired.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const targetUid = sanitizeString(body?.targetUid, 128);
    const kind = sanitizeString(body?.kind, 20);

    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(targetUid)) {
      res.status(400).json({ error: 'Valid targetUid is required.' });
      return;
    }
    if (kind !== 'assistant' && kind !== 'studyUpload' && kind !== 'both') {
      res.status(400).json({ error: 'Quota kind must be assistant, studyUpload, or both.' });
      return;
    }

    if (kind === 'assistant' || kind === 'both') {
      assistantAskedUids.delete(targetUid);
      assistantInFlightUids.delete(targetUid);
    }
    if (kind === 'studyUpload' || kind === 'both') {
      studyUploadHashesByUid.delete(targetUid);
    }

    res.json({ ok: true, targetUid, kind });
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
