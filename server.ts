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

  // ===== ONLINE LEARNING: MULTI-PROVIDER AI TUTOR (GEMINI + OPENAI) & YOUTUBE API =====
  const ALLOWED_GEMINI_MODELS = new Set([
    'gemini-helium',
    'gemini-3.5-flash-lite',
  ]);
  const ALLOWED_OPENAI_MODELS = new Set([
    'gpt-4o-mini',
    'gpt-4o',
    'gpt-4.1-mini',
    'gpt-4.1-nano',
  ]);
  const aiTutorInFlightUids = new Set<string>();

  function extractServerYouTubeId(raw: string): string | null {
    const trimmed = raw.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return null;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return v;
      const m = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{6,20})/);
      if (m) return m[1];
    }
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) return id;
    }
    return null;
  }

  function formatIsoDuration(iso: string): string {
    const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/i);
    if (!match) return '';
    const h = Number(match[1] || 0);
    const m = Number(match[2] || 0);
    const s = Number(match[3] || 0);
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  async function verifyBearerUser(req: Request, res: Response): Promise<{ uid: string; email: string } | null> {
    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
    const idToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : '';
    if (!idToken) {
      res.status(401).json({ error: 'Please sign in with Google to use this feature.' });
      return null;
    }
    const adminApp = getFirebaseAdminApp();
    if (!adminApp) {
      res.status(503).json({ error: 'Authentication verification is unavailable on server.' });
      return null;
    }
    try {
      const decoded = await getAdminAuth(adminApp).verifyIdToken(idToken);
      if (!decoded?.uid) {
        res.status(401).json({ error: 'Invalid sign-in session. Please sign in again.' });
        return null;
      }
      return { uid: decoded.uid, email: (decoded.email || '').toLowerCase() };
    } catch {
      res.status(401).json({ error: 'Your sign-in session expired. Please sign in again.' });
      return null;
    }
  }

  app.get('/api/learning/providers', (_req: Request, res: Response) => {
    res.json({
      gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
      openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
      youtube: Boolean(process.env.YOUTUBE_API_KEY?.trim()),
      defaultGeminiModel: 'gemini-helium',
      defaultOpenAiModel: 'gpt-4o-mini',
    });
  });

  app.post('/api/learning/ai-tutor', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req, res);
    if (!caller) return;

    if (aiTutorInFlightUids.has(caller.uid)) {
      res.status(429).json({
        error: 'Your previous AI Tutor request is still running. Please wait a moment.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawProvider = sanitizeString(body?.provider, 16).toLowerCase();
    const provider: 'gemini' | 'openai' = rawProvider === 'openai' ? 'openai' : 'gemini';

    const rawMode = sanitizeString(body?.mode, 20).toLowerCase();
    const mode: 'question' | 'explain' | 'practice' | 'feedback' =
      rawMode === 'explain' || rawMode === 'practice' || rawMode === 'feedback'
        ? rawMode
        : 'question';

    const rawLang = sanitizeString(body?.language, 8).toLowerCase();
    const language: 'en' | 'am' | 'om' | 'ti' =
      rawLang === 'am' || rawLang === 'om' || rawLang === 'ti' ? rawLang : 'en';

    const gradeLevel = sanitizeString(body?.gradeLevel, 24) || 'Grade 8';
    const subject = sanitizeString(body?.subject, 60) || 'Mathematics';
    const topic = sanitizeString(body?.topic, 120);
    const message = sanitizeString(body?.message, 2500);
    const studentAnswer = sanitizeString(body?.studentAnswer, 2000);
    const requestedModel = sanitizeString(body?.model, 64);

    if (!message && mode !== 'practice') {
      res.status(400).json({ error: 'Please type a question or topic for the AI Tutor.' });
      return;
    }
    if (mode === 'feedback' && !studentAnswer) {
      res.status(400).json({ error: 'Please enter your answer attempt so the AI Tutor can give feedback.' });
      return;
    }

    const rawHistory = Array.isArray(body?.history) ? body.history.slice(-8) : [];
    const history: HistoryTurn[] = rawHistory
      .filter((h): h is Record<string, unknown> => typeof h === 'object' && h !== null)
      .map((h) => ({
        role: (h.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
        text: sanitizeString(h.text, 1200),
      }))
      .filter((h) => h.text.length > 0);

    const langLabels: Record<'en' | 'am' | 'om' | 'ti', string> = {
      en: 'English',
      am: 'Amharic (አማርኛ)',
      om: 'Afaan Oromo (Oromiffa)',
      ti: 'Tigrigna (ትግርኛ)',
    };

    const modeGuidance: Record<typeof mode, string> = {
      question:
        'Give a clear, friendly, accurate answer tailored to the student grade. End with a short 1-sentence check question or takeaway.',
      explain:
        'Teach step-by-step using clean numbered steps: 1) Core Concept in plain language, 2) Key Rule/Formula, 3) Full Worked Steps, 4) Common Mistake to Avoid, 5) Quick Self-Check.',
      practice:
        'Generate 5 grade-appropriate practice questions (3 multiple-choice A–D and 2 short problem-solving questions) aligned with the Ethiopian curriculum. Place a short "Answer Hints" section at the very bottom separated cleanly so the student can try first.',
      feedback:
        'Review the student question and their answer attempt carefully. Start with what they did well, clearly point out any error or missing step, show the corrected step-by-step solution, give an encouraging rating/score (e.g., 7/10 or Correct!), and suggest 1 next study step.',
    };

    const systemInstruction = [
      `You are Birhan AI Tutor, an encouraging expert Ethiopian curriculum tutor for KG 1 through Grade 12.`,
      `Grade: ${gradeLevel} | Subject: ${subject}${topic ? ` | Topic: ${topic}` : ''}.`,
      `CRITICAL LANGUAGE RULE: Write your entire response in ${langLabels[language]}. Use accurate academic terminology suitable for ${gradeLevel} Ethiopian students.`,
      `Mode instructions (${mode}): ${modeGuidance[mode]}`,
      `Formatting: Use clear short paragraphs, numbered steps, and clean bullet lists. Never fabricate external URLs or textbook page numbers.`,
    ].join('\n');

    const userContent =
      mode === 'feedback'
        ? `Question / Problem:\n${message}\n\nStudent's Answer Attempt:\n${studentAnswer}\n\nPlease evaluate my answer and give constructive step-by-step feedback.`
        : mode === 'practice'
          ? message || `Generate 5 practice questions for ${gradeLevel} ${subject}${topic ? ` on "${topic}"` : ''}.`
          : message;

    const startTime = Date.now();
    aiTutorInFlightUids.add(caller.uid);

    try {
      if (provider === 'openai') {
        const openAiKey = process.env.OPENAI_API_KEY?.trim();
        if (!openAiKey) {
          res.status(503).json({
            error:
              'ChatGPT (OpenAI) is not configured on the server yet (missing OPENAI_API_KEY). Switch to Google Gemini or add OPENAI_API_KEY in server environment variables.',
          });
          return;
        }
        const model = ALLOWED_OPENAI_MODELS.has(requestedModel) ? requestedModel : 'gpt-4o-mini';
        const messages = [
          { role: 'system', content: systemInstruction },
          ...history.map((turn) => ({ role: turn.role, content: turn.text })),
          { role: 'user', content: userContent },
        ];

        const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: mode === 'practice' ? 0.65 : 0.4,
            max_tokens: 1400,
          }),
          signal: AbortSignal.timeout(45000),
        });

        const data = (await upstream.json().catch(() => ({}))) as {
          choices?: Array<{ message?: { content?: string } }>;
          error?: { message?: string };
        };

        if (!upstream.ok) {
          const errMsg = data.error?.message || `OpenAI request failed (${upstream.status}).`;
          res.status(upstream.status === 429 ? 429 : upstream.status === 401 ? 401 : 502).json({
            error: errMsg,
          });
          return;
        }

        const reply = data.choices?.[0]?.message?.content?.trim();
        if (!reply) {
          res.status(502).json({ error: 'OpenAI returned an empty reply. Please try again.' });
          return;
        }
        res.json({
          reply,
          provider: 'openai',
          model,
          durationMs: Date.now() - startTime,
        });
        return;
      }

      // Google Gemini via official @google/genai Interactions API
      const geminiKey = process.env.GEMINI_API_KEY?.trim();
      if (!geminiKey) {
        res.status(503).json({
          error:
            'Google Gemini is not configured on the server yet (missing GEMINI_API_KEY). Add GEMINI_API_KEY in server environment variables.',
        });
        return;
      }
      const chosenModel = ALLOWED_GEMINI_MODELS.has(requestedModel)
        ? requestedModel
        : 'gemini-helium';

      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const conversationBlock =
        history.length > 0
          ? `RECENT CONVERSATION:\n${history
              .map((h) => `${h.role === 'user' ? 'Student' : 'Tutor'}: ${h.text}`)
              .join('\n\n')}\n\n---\n\n`
          : '';

      const interaction = await ai.interactions.create({
        model: chosenModel,
        input: `${conversationBlock}${userContent}`,
        system_instruction: systemInstruction,
        ...(chosenModel === 'gemini-3.5-flash-lite'
          ? { generation_config: { thinking_level: 'minimal' } }
          : { generation_config: { thinking_level: 'low' } }),
        stream: false,
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Gemini returned an empty reply. Please try again.' });
        return;
      }

      res.json({
        reply,
        provider: 'gemini',
        model: chosenModel,
        durationMs: Date.now() - startTime,
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      console.error(`AI Tutor (${provider}) error:`, err);
      if (status === 429) {
        res.status(429).json({
          error: `${provider === 'openai' ? 'OpenAI' : 'Gemini'} is temporarily busy (rate limit). Please wait a moment and retry.`,
        });
      } else if (status === 503) {
        res.status(503).json({
          error: `${provider === 'openai' ? 'OpenAI' : 'Gemini'} is temporarily unavailable. Please try again shortly.`,
        });
      } else {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'AI Tutor request failed.',
        });
      }
    } finally {
      aiTutorInFlightUids.delete(caller.uid);
    }
  });

  const assessmentInFlightUids = new Set<string>();

  interface GeneratedAssessmentItem {
    question: string;
    options: [string, string, string, string];
    correctIndex: number;
    explanation: string;
    skillTag: string;
  }

  function parseAssessmentJson(rawText: string, maxCount: number): GeneratedAssessmentItem[] {
    const cleaned = rawText
      .replace(/^\s*```(?:json)?\s*/i, '')
      .replace(/\s*```\s*$/i, '')
      .trim();
    const startIdx = cleaned.indexOf('[');
    const endIdx = cleaned.lastIndexOf(']');
    if (startIdx === -1 || endIdx <= startIdx) return [];
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned.slice(startIdx, endIdx + 1));
    } catch {
      return [];
    }
    if (!Array.isArray(parsed)) return [];
    const results: GeneratedAssessmentItem[] = [];
    for (const item of parsed) {
      if (results.length >= maxCount) break;
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const question = sanitizeString(obj.question, 380);
      const rawOpts = Array.isArray(obj.options) ? obj.options : [];
      if (question.length < 5 || rawOpts.length !== 4) continue;
      const opts = rawOpts.map((o) => sanitizeString(o, 190));
      if (opts.some((o) => o.length === 0)) continue;
      const rawCorrect = Number(obj.correctIndex);
      const correctIndex = Number.isInteger(rawCorrect) && rawCorrect >= 0 && rawCorrect <= 3 ? rawCorrect : 0;
      results.push({
        question,
        options: [opts[0], opts[1], opts[2], opts[3]],
        correctIndex,
        explanation: sanitizeString(obj.explanation, 380),
        skillTag: sanitizeString(obj.skillTag, 55) || 'Core Concept',
      });
    }
    return results;
  }

  app.post('/api/learning/generate-assessment', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req, res);
    if (!caller) return;

    if (assessmentInFlightUids.has(caller.uid)) {
      res.status(429).json({
        error: 'An assessment is already being generated. Please wait a moment.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawLang = sanitizeString(body?.language, 8).toLowerCase();
    const language: 'en' | 'am' | 'om' | 'ti' =
      rawLang === 'am' || rawLang === 'om' || rawLang === 'ti' ? rawLang : 'en';
    const gradeLevel = sanitizeString(body?.gradeLevel, 24) || 'Grade 8';
    const subject = sanitizeString(body?.subject, 60) || 'Mathematics';
    const topic = sanitizeString(body?.topic, 120) || subject;
    const requestedCount = Number(body?.count);
    const count = Number.isFinite(requestedCount)
      ? Math.max(5, Math.min(10, Math.round(requestedCount)))
      : 5;
    const preferredProvider =
      sanitizeString(body?.provider, 16).toLowerCase() === 'openai' ? 'openai' : 'gemini';
    const requestedModel = sanitizeString(body?.model, 64);

    const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
    const hasOpenAi = Boolean(process.env.OPENAI_API_KEY?.trim());
    if (!hasGemini && !hasOpenAi) {
      res.status(503).json({
        error:
          'No AI provider is configured on the server yet. Add reusable questions in Admin Question Bank or configure GEMINI_API_KEY / OPENAI_API_KEY.',
      });
      return;
    }

    const provider: 'gemini' | 'openai' =
      preferredProvider === 'openai'
        ? hasOpenAi
          ? 'openai'
          : 'gemini'
        : hasGemini
          ? 'gemini'
          : 'openai';

    const langLabels: Record<'en' | 'am' | 'om' | 'ti', string> = {
      en: 'English',
      am: 'Amharic (አማርኛ)',
      om: 'Afaan Oromo (Oromiffa)',
      ti: 'Tigrigna (ትግርኛ)',
    };

    const systemInstruction = [
      'You are an Ethiopian curriculum assessment author for KG 1 through Grade 12.',
      `Write all questions, options, explanations, and skill tags in ${langLabels[language]}.`,
      'Return ONLY a valid JSON array with no prose or markdown fences.',
      'Each item must have exact keys: "question" (string), "options" (array of exactly 4 distinct choice strings), "correctIndex" (integer 0 to 3), "explanation" (short clear 1-sentence reason), "skillTag" (2-4 word concept label).',
    ].join('\n');

    const prompt = `Create ${count} age-appropriate multiple-choice questions to check student understanding after studying:\nGrade: ${gradeLevel}\nSubject: ${subject}\nTopic: ${topic}\nTest genuine comprehension and problem solving across varied sub-skills of the topic.`;

    const startTime = Date.now();
    assessmentInFlightUids.add(caller.uid);

    try {
      let rawText = '';
      let usedModel = '';

      if (provider === 'openai') {
        const openAiKey = process.env.OPENAI_API_KEY!.trim();
        usedModel = ALLOWED_OPENAI_MODELS.has(requestedModel) ? requestedModel : 'gpt-4o-mini';
        const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: usedModel,
            messages: [
              { role: 'system', content: systemInstruction },
              { role: 'user', content: prompt },
            ],
            temperature: 0.4,
            max_tokens: 2200,
          }),
          signal: AbortSignal.timeout(45000),
        });
        const data = (await upstream.json().catch(() => ({}))) as {
          choices?: Array<{ message?: { content?: string } }>;
          error?: { message?: string };
        };
        if (!upstream.ok) {
          res.status(upstream.status === 429 ? 429 : 502).json({
            error: data.error?.message || `OpenAI request failed (${upstream.status}).`,
          });
          return;
        }
        rawText = data.choices?.[0]?.message?.content?.trim() || '';
      } else {
        const geminiKey = process.env.GEMINI_API_KEY!.trim();
        usedModel = ALLOWED_GEMINI_MODELS.has(requestedModel) ? requestedModel : 'gemini-helium';
        const ai = new GoogleGenAI({
          apiKey: geminiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const interaction = await ai.interactions.create({
          model: usedModel,
          input: prompt,
          system_instruction: systemInstruction,
          generation_config: {
            thinking_level: usedModel === 'gemini-3.5-flash-lite' ? 'minimal' : 'low',
          },
          stream: false,
          store: false,
        });
        rawText = interaction.output_text?.trim() || '';
      }

      const questions = parseAssessmentJson(rawText, count);
      if (questions.length < 3) {
        res.status(502).json({
          error: 'Could not format valid assessment questions. Please try again.',
        });
        return;
      }

      res.json({
        questions,
        provider,
        model: usedModel,
        durationMs: Date.now() - startTime,
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      console.error(`Assessment generation (${provider}) error:`, err);
      res.status(status === 429 ? 429 : status === 503 ? 503 : 502).json({
        error:
          status === 429
            ? 'AI provider is temporarily busy. Please wait a moment and retry.'
            : err instanceof Error
              ? err.message
              : 'Assessment generation failed.',
      });
    } finally {
      assessmentInFlightUids.delete(caller.uid);
    }
  });

  app.post('/api/learning/youtube-meta', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req, res);
    if (!caller) return;

    const body = req.body as Record<string, unknown> | undefined;
    const rawUrl = sanitizeString(body?.url, 300);
    const youtubeId = extractServerYouTubeId(rawUrl);
    if (!youtubeId) {
      res.status(400).json({ error: 'Please paste a valid YouTube video URL (youtube.com or youtu.be).' });
      return;
    }

    const canonicalUrl = `https://www.youtube.com/watch?v=${youtubeId}`;
    const ytKey = process.env.YOUTUBE_API_KEY?.trim();

    if (ytKey) {
      try {
        const apiUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${encodeURIComponent(
          youtubeId
        )}&key=${encodeURIComponent(ytKey)}`;
        const upstream = await fetch(apiUrl, { signal: AbortSignal.timeout(8000) });
        if (upstream.ok) {
          const json = (await upstream.json()) as {
            items?: Array<{
              snippet?: {
                title?: string;
                description?: string;
                channelTitle?: string;
                thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
              };
              contentDetails?: { duration?: string };
            }>;
          };
          const item = json.items?.[0];
          if (item?.snippet) {
            res.json({
              youtubeId,
              youtubeUrl: canonicalUrl,
              title: sanitizeString(item.snippet.title, 160),
              description: sanitizeString(item.snippet.description, 550),
              channelName: sanitizeString(item.snippet.channelTitle, 120),
              thumbnailUrl:
                item.snippet.thumbnails?.high?.url ||
                item.snippet.thumbnails?.medium?.url ||
                `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
              durationLabel: item.contentDetails?.duration
                ? formatIsoDuration(item.contentDetails.duration)
                : '',
              source: 'youtube_data_api',
            });
            return;
          }
        }
      } catch (err) {
        console.warn('YouTube Data API lookup failed, falling back to oEmbed:', err);
      }
    }

    // Key-free public YouTube oEmbed fallback for instant title/channel/thumbnail fill
    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;
      const upstream = await fetch(oembedUrl, { signal: AbortSignal.timeout(7000) });
      if (!upstream.ok) {
        res.status(404).json({
          error: 'Could not read video details from YouTube. Make sure the video is public and embeddable.',
        });
        return;
      }
      const data = (await upstream.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      res.json({
        youtubeId,
        youtubeUrl: canonicalUrl,
        title: sanitizeString(data.title, 160),
        description: '',
        channelName: sanitizeString(data.author_name, 120),
        thumbnailUrl:
          sanitizeString(data.thumbnail_url, 300) ||
          `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
        durationLabel: '',
        source: 'youtube_oembed',
      });
    } catch {
      res.status(502).json({
        error: 'Could not reach YouTube right now. You can still enter the title and save the link manually.',
      });
    }
  });

  app.post('/api/learning/youtube-search', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req, res);
    if (!caller) return;

    const ytKey = process.env.YOUTUBE_API_KEY?.trim();
    if (!ytKey) {
      res.status(503).json({
        error:
          'YouTube search requires YOUTUBE_API_KEY on the server. You can still paste any YouTube URL above to add & auto-fill videos.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const q = sanitizeString(body?.query, 120);
    if (q.length < 2) {
      res.status(400).json({ error: 'Enter at least 2 characters to search YouTube.' });
      return;
    }

    try {
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&safeSearch=strict&maxResults=8&q=${encodeURIComponent(
        q
      )}&key=${encodeURIComponent(ytKey)}`;
      const upstream = await fetch(url, { signal: AbortSignal.timeout(9000) });
      const data = (await upstream.json().catch(() => ({}))) as {
        items?: Array<{
          id?: { videoId?: string };
          snippet?: {
            title?: string;
            description?: string;
            channelTitle?: string;
            thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
          };
        }>;
        error?: { message?: string };
      };
      if (!upstream.ok) {
        res.status(upstream.status === 403 ? 403 : 502).json({
          error: data.error?.message || 'YouTube search request failed.',
        });
        return;
      }
      const results = (data.items || [])
        .map((item) => {
          const vid = item.id?.videoId || '';
          if (!/^[a-zA-Z0-9_-]{6,20}$/.test(vid)) return null;
          return {
            youtubeId: vid,
            youtubeUrl: `https://www.youtube.com/watch?v=${vid}`,
            title: sanitizeString(item.snippet?.title, 160),
            description: sanitizeString(item.snippet?.description, 320),
            channelName: sanitizeString(item.snippet?.channelTitle, 120),
            thumbnailUrl:
              item.snippet?.thumbnails?.medium?.url ||
              item.snippet?.thumbnails?.default?.url ||
              `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      res.json({ results });
    } catch {
      res.status(502).json({ error: 'Could not reach YouTube Data API right now.' });
    }
  });

  // ===== SERVER-SIDE TELEGRAM ADMIN ALERTS (NO SECRETS IN CLIENT, NO PII SENT) =====
  const ALLOWED_TELEGRAM_EVENTS = new Set([
    'parent_request',
    'tutor_application',
    'request_decision',
    'tutor_assigned',
    'tutor_assignment_response',
    'progress_report',
    'attendance_updated',
    'receipt_uploaded',
    'match_proposed',
    'complaint_submitted',
    'feedback_submitted',
    'admin_created',
    'admin_activity',
    'same_location_match',
    'exam_submitted',
    'learner_feedback',
    'subscription_payment',
    'trial_completed',
    'online_tutoring_request',
    'referral_registered',
    'test',
  ]);
  const telegramRateByUid = new Map<string, number[]>();
  const telegramDedupeCache = new Map<string, number>();
  let telegramPrefsCache: { fetchedAt: number; enabled: boolean; prefs: Record<string, boolean> } | null = null;
  let lastTelegramTestAtMs = 0;

  function isDuplicateTelegramAlert(key: string): boolean {
    if (!key) return false;
    const now = Date.now();
    if (telegramDedupeCache.size > 500) {
      for (const [k, exp] of telegramDedupeCache.entries()) {
        if (exp <= now) telegramDedupeCache.delete(k);
      }
    }
    const existingExp = telegramDedupeCache.get(key);
    if (existingExp && existingExp > now) return true;
    telegramDedupeCache.set(key, now + 5 * 60 * 1000);
    return false;
  }

  async function isTelegramEventEnabled(eventType: string, bearerToken: string): Promise<boolean> {
    if (eventType === 'test') return true;
    const now = Date.now();
    if (telegramPrefsCache && now - telegramPrefsCache.fetchedAt < 30_000) {
      if (!telegramPrefsCache.enabled) return false;
      return telegramPrefsCache.prefs[eventType] !== false;
    }
    const projectId = (process.env.VITE_FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || 'analytical-alcove-3bpf3').trim();
    const dbId = (process.env.VITE_FIREBASE_DATABASE_ID || 'ai-studio-90259f8e-e54f-42a3-a4b8-2cb34a5e3b52').trim();
    if (!bearerToken) return true;
    try {
      const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/agencySettings/config`;
      const cfgRes = await fetch(restUrl, {
        headers: { Authorization: `Bearer ${bearerToken}` },
        signal: AbortSignal.timeout(3000),
      });
      if (!cfgRes.ok) return true;
      const cfgJson = (await cfgRes.json()) as {
        fields?: {
          telegramAlertsEnabled?: { booleanValue?: boolean };
          telegramNotificationPrefs?: { mapValue?: { fields?: Record<string, { booleanValue?: boolean }> } };
        };
      };
      const enabled = cfgJson.fields?.telegramAlertsEnabled?.booleanValue !== false;
      const prefs: Record<string, boolean> = {};
      const rawMap = cfgJson.fields?.telegramNotificationPrefs?.mapValue?.fields || {};
      for (const [k, v] of Object.entries(rawMap)) {
        if (typeof v?.booleanValue === 'boolean') prefs[k] = v.booleanValue;
      }
      telegramPrefsCache = { fetchedAt: now, enabled, prefs };
      if (!enabled) return false;
      return prefs[eventType] !== false;
    } catch {
      return true;
    }
  }

  function escapeTelegramHtml(raw: unknown): string {
    return String(raw ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function safePositiveIntStr(val: unknown): string {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return '0';
    return String(Math.round(Math.min(n, 1_000_000)));
  }

  function isTelegramConfigValid(): { hasToken: boolean; hasChatId: boolean; botToken: string; chatId: string } {
    const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const chatId = (process.env.TELEGRAM_ADMIN_CHAT_ID || '').trim();
    const hasToken = botToken.length > 10;
    const hasChatId = /^-?\d{5,20}$/.test(chatId) || /^@[a-zA-Z0-9_]{5,64}$/.test(chatId);
    return { hasToken, hasChatId, botToken, chatId };
  }

  function checkTelegramRateLimit(uid: string): boolean {
    const now = Date.now();
    const windowStart = now - 60_000;
    const recent = (telegramRateByUid.get(uid) || []).filter((ts) => ts > windowStart);
    if (recent.length >= 5) {
      telegramRateByUid.set(uid, recent);
      return false;
    }
    recent.push(now);
    telegramRateByUid.set(uid, recent);
    return true;
  }

  function buildTelegramAlertHtml(
    eventType: string,
    summaryRaw: unknown,
    actorEmail: string
  ): string | null {
    const d = (summaryRaw && typeof summaryRaw === 'object' ? summaryRaw : {}) as Record<string, unknown>;
    const stamp = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
    const lines: string[] = [];

    if (eventType === 'parent_request') {
      lines.push('<b>New Parent Tutor Request</b>');
      lines.push(`Grade: ${escapeTelegramHtml(sanitizeString(d.gradeLevel, 24) || 'Not specified')}`);
      lines.push(`Subjects: ${escapeTelegramHtml(sanitizeString(d.subjects, 140) || 'Not specified')}`);
      const subCity = sanitizeString(d.subCity, 60);
      lines.push(`Location: ${escapeTelegramHtml(sanitizeString(d.city, 60) || 'Ethiopia')}${subCity ? ` — ${escapeTelegramHtml(subCity)}` : ''}`);
      lines.push(`Mode: ${d.tutoringMethod === 'online' ? 'Online 1-to-1 (0% fee)' : 'Home-to-Home'}`);
      const min = safePositiveIntStr(d.budgetMin);
      const max = safePositiveIntStr(d.budgetMax);
      if (Number(max) > 0) lines.push(`Budget: ${min}–${max} ETB/hr`);
    } else if (eventType === 'tutor_application') {
      lines.push('<b>New Tutor Application</b>');
      lines.push(`Subjects: ${escapeTelegramHtml(sanitizeString(d.subjects, 140) || 'Not specified')}`);
      lines.push(`City: ${escapeTelegramHtml(sanitizeString(d.city, 60) || 'Ethiopia')}`);
      lines.push(`Mode: ${escapeTelegramHtml(sanitizeString(d.tutoringMode, 20) || 'both')}`);
      lines.push(`Experience: ${safePositiveIntStr(d.experienceYears)} yrs`);
      lines.push(`Grades covered: ${safePositiveIntStr(d.gradesCount)}`);
    } else if (eventType === 'receipt_uploaded') {
      lines.push('<b>Telebirr Receipt Uploaded (Manual Review)</b>');
      lines.push(`Role: ${d.payerRole === 'tutor' ? 'Tutor' : 'Parent'}`);
      lines.push(`Amount: ${safePositiveIntStr(d.amountPaidEtb)} ETB (expected ${safePositiveIntStr(d.expectedAmountEtb)} ETB)`);
      const assignmentRef = sanitizeString(d.assignmentRef, 40);
      if (assignmentRef) lines.push(`Assignment: ${escapeTelegramHtml(assignmentRef)}`);
      const refHint = sanitizeString(d.refHint, 16);
      if (refHint) lines.push(`Ref hint: ${escapeTelegramHtml(refHint)}`);
      lines.push('Open Admin → Receipt Verification to review the screenshot.');
    } else if (eventType === 'match_proposed') {
      lines.push(d.isTrial ? '<b>New Trial Lesson Proposal</b>' : '<b>New Match Proposal</b>');
      lines.push(`Grade: ${escapeTelegramHtml(sanitizeString(d.gradeLevel, 24) || 'Not specified')}`);
      lines.push(`Rate: ${safePositiveIntStr(d.agreedHourlyRate)} ETB/hr`);
      lines.push(`Proposed by: ${escapeTelegramHtml(sanitizeString(d.proposedByRole, 20) || 'member')}`);
    } else if (eventType === 'complaint_submitted') {
      lines.push('<b>New Complaint / Replacement Request</b>');
      lines.push(`Role: ${escapeTelegramHtml(sanitizeString(d.reporterRole, 20) || 'member')}`);
      lines.push(`Category: ${escapeTelegramHtml(sanitizeString(d.category, 40) || 'general')}`);
      lines.push(`Subject: ${escapeTelegramHtml(sanitizeString(d.subject, 120) || 'Request submitted')}`);
    } else if (eventType === 'same_location_match') {
      lines.push('<b>Same-Location (Village) Match Found!</b>');
      lines.push(`Trigger: ${escapeTelegramHtml(sanitizeString(d.trigger, 60) || 'New registration')}`);
      const loc = sanitizeString(d.village, 80);
      lines.push(`Location: ${escapeTelegramHtml(sanitizeString(d.city, 60) || 'Ethiopia')}${loc ? ` — ${escapeTelegramHtml(loc)}` : ''}`);
      lines.push(`Matching ${d.trigger === 'New Tutor Application' ? 'parent request(s)' : 'tutor(s)'}: ${safePositiveIntStr(d.matchCount)}`);
      const shared = sanitizeString(d.sharedSubjects, 140);
      if (shared) lines.push(`Shared subjects: ${escapeTelegramHtml(shared)}`);
      const grade = sanitizeString(d.gradeLevel, 24);
      if (grade) lines.push(`Grade: ${escapeTelegramHtml(grade)}`);
      lines.push('Open Admin → Applications / Assign Tutor to review and connect them.');
    } else if (eventType === 'exam_submitted') {
      lines.push('<b>Birhan Tutors – New Examination Result</b>');
      lines.push(`Teacher: ${escapeTelegramHtml(sanitizeString(d.teacherName, 100) || 'Applicant')}`);
      lines.push(`Teacher ID: ${escapeTelegramHtml(sanitizeString(d.tutorId, 60) || '-')}`);
      lines.push(`Subject: ${escapeTelegramHtml(sanitizeString(d.subject, 120) || '-')}`);
      lines.push(`Location: ${escapeTelegramHtml(sanitizeString(d.location, 100) || '-')}`);
      lines.push(`Self-Introduction: ${safePositiveIntStr(d.selfIntroScore)}/10`);
      lines.push(`Grammar: ${safePositiveIntStr(d.grammarScore)}/30`);
      lines.push(`Reading: ${safePositiveIntStr(d.readingScore)}/20`);
      lines.push(`Writing: ${safePositiveIntStr(d.writingScore)}/10`);
      lines.push(`Listening: ${safePositiveIntStr(d.listeningScore)}/30`);
      lines.push(`<b>Total Score: ${safePositiveIntStr(d.totalScore)}/100</b>`);
      lines.push(`Performance: ${escapeTelegramHtml(sanitizeString(d.classification, 32) || 'Manual Review')}`);
      lines.push(`Recommendation: ${escapeTelegramHtml(sanitizeString(d.aiRecommendation, 160) || 'Admin review required')}`);
      lines.push('Open Admin → English Entrance Examination to review answers and decide.');
    } else if (eventType === 'learner_feedback') {
      lines.push('<b>New Learner Feedback Submitted</b>');
      lines.push(`Category: ${escapeTelegramHtml(sanitizeString(d.category, 40) || 'suggestion')}`);
      const grade = sanitizeString(d.gradeLevel, 24);
      if (grade) lines.push(`Grade: ${escapeTelegramHtml(grade)}`);
      lines.push(`Rating: ${safePositiveIntStr(d.rating)}/5`);
      lines.push('Open Admin → Feedback to read and respond.');
    } else if (eventType === 'subscription_payment') {
      lines.push('<b>Online Subscription Receipt Uploaded (Manual Review)</b>');
      lines.push(`Amount: ${safePositiveIntStr(d.amountPaidEtb)} ETB (expected ${safePositiveIntStr(d.expectedAmountEtb)} ETB)`);
      const refHint = sanitizeString(d.refHint, 16);
      if (refHint) lines.push(`Ref hint: ${escapeTelegramHtml(refHint)}`);
      if (d.duplicateRefWarning) lines.push('<b>Warning:</b> Possible duplicate transaction reference.');
      lines.push('Open Admin → Pending Payments to verify the Telebirr screenshot.');
    } else if (eventType === 'trial_completed') {
      lines.push('<b>Online Tutoring 3-Day Free Trial Ended</b>');
      lines.push(`Role: ${escapeTelegramHtml(sanitizeString(d.role, 20) || 'learner')}`);
      lines.push('User prompted to submit 50 ETB manual Telebirr payment to continue.');
    } else if (eventType === 'online_tutoring_request') {
      lines.push('<b>New Online Tutoring Request</b>');
      lines.push(`Grade: ${escapeTelegramHtml(sanitizeString(d.gradeLevel, 24) || 'Not specified')}`);
      lines.push(`Subject: ${escapeTelegramHtml(sanitizeString(d.subject, 80) || 'General')}`);
    } else if (eventType === 'referral_registered') {
      lines.push('<b>New Referral Registration</b>');
      lines.push(`Code: ${escapeTelegramHtml(sanitizeString(d.referralCode, 24) || 'REF')}`);
      lines.push('Open Admin → Referrals to monitor activity.');
    } else if (eventType === 'request_decision') {
      lines.push(`<b>Home Tutoring Request ${d.approved ? 'Approved' : 'Closed / Rejected'}</b>`);
      lines.push(`Grade: ${escapeTelegramHtml(sanitizeString(d.gradeLevel, 24) || 'Not specified')}`);
      lines.push(`Subjects: ${escapeTelegramHtml(sanitizeString(d.subjects, 140) || 'Not specified')}`);
      lines.push(`City: ${escapeTelegramHtml(sanitizeString(d.city, 60) || 'Ethiopia')}`);
      lines.push(`Updated by: ${escapeTelegramHtml(sanitizeString(d.actorRole, 40) || 'admin')}`);
    } else if (eventType === 'tutor_assigned') {
      lines.push('<b>Tutor Assigned to Family</b>');
      lines.push(`Assignment Ref: ${escapeTelegramHtml(sanitizeString(d.assignmentRef, 40) || 'Pending')}`);
      lines.push(`Grade: ${escapeTelegramHtml(sanitizeString(d.gradeLevel, 24) || 'Not specified')}`);
      lines.push(`City: ${escapeTelegramHtml(sanitizeString(d.city, 60) || 'Ethiopia')}`);
      lines.push(`Rate: ${safePositiveIntStr(d.agreedHourlyRate)} ETB/hr`);
    } else if (eventType === 'tutor_assignment_response') {
      lines.push(`<b>Tutor ${d.accepted ? 'Accepted' : 'Declined'} Assignment</b>`);
      lines.push(`Assignment Ref: ${escapeTelegramHtml(sanitizeString(d.assignmentRef, 40) || 'Pending')}`);
      lines.push(`Grade: ${escapeTelegramHtml(sanitizeString(d.gradeLevel, 24) || 'Not specified')}`);
      lines.push(`Mode: ${d.tutoringMethod === 'online' ? 'Online 1-to-1' : 'Home-to-Home'}`);
    } else if (eventType === 'attendance_updated') {
      lines.push('<b>Lesson Attendance Updated</b>');
      lines.push(`Status: ${escapeTelegramHtml(sanitizeString(d.attendanceStatus, 24) || 'present')}`);
      lines.push(`Grade: ${escapeTelegramHtml(sanitizeString(d.gradeLevel, 24) || 'Not specified')}`);
      lines.push(`Hours: ${escapeTelegramHtml(String(Number(d.hours) || 0))}`);
      lines.push(`Confirmed by parent: ${d.parentConfirmed ? 'Yes' : 'Pending'}`);
    } else if (eventType === 'progress_report') {
      lines.push('<b>New Student Progress Report Submitted</b>');
      lines.push(`Grade: ${escapeTelegramHtml(sanitizeString(d.gradeLevel, 24) || 'Not specified')}`);
      lines.push(`Homework status: ${escapeTelegramHtml(sanitizeString(d.homeworkStatus, 24) || 'none')}`);
      if (d.subjectCount) lines.push(`Subjects recorded: ${safePositiveIntStr(d.subjectCount)}`);
      if (d.averageScore !== undefined) lines.push(`Average score: ${safePositiveIntStr(d.averageScore)}/100`);
    } else if (eventType === 'feedback_submitted') {
      lines.push('<b>New Home Tutoring Feedback / Review</b>');
      lines.push(`Role: ${escapeTelegramHtml(sanitizeString(d.reporterRole, 20) || 'parent')}`);
      if (d.rating) lines.push(`Rating: ${safePositiveIntStr(d.rating)}/5`);
      if (d.gradeLevel) lines.push(`Grade: ${escapeTelegramHtml(sanitizeString(d.gradeLevel, 24))}`);
    } else if (eventType === 'admin_created') {
      lines.push('<b>New Administrator Account Created</b>');
      lines.push(`Role: ${escapeTelegramHtml(sanitizeString(d.role, 40) || 'admin')}`);
      lines.push(`Permissions enabled: ${safePositiveIntStr(d.permissionsCount)}`);
      lines.push(`Created by: ${escapeTelegramHtml(sanitizeString(actorEmail, 100) || 'Super Admin')}`);
    } else if (eventType === 'admin_activity') {
      lines.push('<b>Important Administrative Activity</b>');
      lines.push(`Action: ${escapeTelegramHtml(sanitizeString(d.action, 60) || 'settings_updated')}`);
      lines.push(`Area: ${escapeTelegramHtml(sanitizeString(d.area, 60) || 'governance')}`);
      lines.push(`By: ${escapeTelegramHtml(sanitizeString(actorEmail, 100) || 'admin')}`);
    } else if (eventType === 'test') {
      lines.push('<b>Birhan Tutors — Telegram Test Alert</b>');
      lines.push('Server-side alerts are connected and working.');
      lines.push(`Triggered by: ${escapeTelegramHtml(sanitizeString(actorEmail, 100) || 'Super Admin')}`);
    } else {
      return null;
    }

    lines.push('');
    lines.push('<i>Privacy note: Children names, exact residential addresses, Fayda IDs, CVs, phone numbers, and receipt images are never sent to Telegram.</i>');
    lines.push(`<i>${escapeTelegramHtml(stamp)}</i>`);
    return lines.join('\n');
  }

  async function verifyBearerSuperAdmin(req: Request, res: Response): Promise<{ uid: string; email: string } | null> {
    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
    const idToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : '';
    if (!idToken) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return null;
    }
    const adminApp = getFirebaseAdminApp();
    if (!adminApp) {
      res.status(503).json({ error: 'Authentication verification is unavailable on server.' });
      return null;
    }
    try {
      const decoded = await getAdminAuth(adminApp).verifyIdToken(idToken);
      const email = (decoded?.email || '').toLowerCase();
      if (!decoded?.uid || email !== ADMIN_EMAIL || decoded.email_verified !== true) {
        res.status(403).json({ error: 'Only the verified Super Admin can access Telegram alert controls.' });
        return null;
      }
      return { uid: decoded.uid, email };
    } catch {
      res.status(401).json({ error: 'Your admin session is invalid or expired.' });
      return null;
    }
  }

  app.get('/api/notify/telegram/status', async (req: Request, res: Response) => {
    const admin = await verifyBearerSuperAdmin(req, res);
    if (!admin) return;
    const { hasToken, hasChatId } = isTelegramConfigValid();
    res.json({
      configured: hasToken && hasChatId,
      hasToken,
      hasChatId,
    });
  });

  app.post('/api/notify/telegram', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const eventType = sanitizeString(body?.eventType, 32);

    if (!ALLOWED_TELEGRAM_EVENTS.has(eventType)) {
      res.status(400).json({ error: 'Unsupported Telegram alert event type.' });
      return;
    }

    let caller: { uid: string; email: string } | null = null;
    if (eventType === 'test') {
      caller = await verifyBearerSuperAdmin(req, res);
      if (!caller) return;
      const now = Date.now();
      if (now - lastTelegramTestAtMs < 15_000) {
        res.status(429).json({ error: 'Please wait a few seconds before sending another test alert.' });
        return;
      }
      lastTelegramTestAtMs = now;
    } else {
      caller = await verifyBearerUser(req, res);
      if (!caller) return;
    }

    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    const dedupeKey = sanitizeString(body?.dedupeKey, 120);
    if (eventType !== 'test' && dedupeKey && isDuplicateTelegramAlert(`${eventType}:${caller.uid}:${dedupeKey}`)) {
      res.json({ ok: true, skipped: true, duplicate: true });
      return;
    }

    const enabledForEvent = await isTelegramEventEnabled(eventType, bearerToken);
    if (!enabledForEvent) {
      res.json({ ok: true, skipped: true, disabledBySetting: true });
      return;
    }

    if (!checkTelegramRateLimit(caller.uid)) {
      res.status(429).json({ error: 'Too many alert requests. Please wait a minute.' });
      return;
    }

    const { hasToken, hasChatId, botToken, chatId } = isTelegramConfigValid();
    if (!hasToken || !hasChatId) {
      res.status(503).json({
        ok: false,
        configured: false,
        error: 'Telegram alerts are not configured yet (set TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_CHAT_ID on server).',
      });
      return;
    }

    const textHtml = buildTelegramAlertHtml(eventType, body?.summary, caller.email);
    if (!textHtml) {
      res.status(400).json({ error: 'Could not format alert message.' });
      return;
    }

    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: textHtml,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(7000),
      });
      const tgData = (await tgRes.json().catch(() => ({}))) as { ok?: boolean };
      if (!tgRes.ok || !tgData.ok) {
        res.status(502).json({
          ok: false,
          configured: true,
          error: 'Telegram rejected the alert. Verify bot token, chat ID, and that the bot was started or added as channel admin.',
        });
        return;
      }
      res.json({ ok: true, configured: true });
    } catch {
      res.status(502).json({
        ok: false,
        configured: true,
        error: 'Could not reach Telegram right now.',
      });
    }
  });

  // ===== ENGLISH TEACHER ENTRANCE EXAMINATION SERVER APIS (ZERO-TRUST SEALED VAULT) =====
  const EXAM_EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);
  const EXAM_GRAMMAR_SKILLS = [
    'English Tenses',
    'Subject-Verb Agreement',
    'Prepositions',
    'Articles',
    'Active & Passive Voice',
    'Reported Speech',
    'Conditional Sentences',
    'Sentence Correction',
    'Pronouns',
    'Vocabulary',
  ];
  const EXAM_READING_TOPICS = [
    'Education and digital literacy in modern classrooms',
    'Technology-enhanced formative assessment for students',
    'Active and differentiated teaching methods',
    'Effective school management and teacher collaboration',
    'Parent-teacher communication for student success',
    'Environmental protection education in Ethiopian schools',
    'Continuous professional development for educators',
  ];
  const EXAM_WRITING_TOPICS = [
    'The importance of technology in education.',
    'The responsibilities of a good teacher.',
    'How to improve student performance.',
    'The importance of online learning.',
    'How to support students with different learning needs.',
    'Why effective classroom communication builds student confidence.',
    'The value of daily reading habits for young learners.',
  ];
  const EXAM_LISTENING_TOPICS = [
    'A head teacher explaining strategies to motivate struggling learners',
    'An educational workshop on balancing textbooks and interactive learning',
    'A school coordinator describing a successful reading club initiative',
    'A discussion on helping students prepare calmly for national exams',
    'A mentor giving advice on classroom management and positive feedback',
    'A brief talk on how environmental projects teach teamwork at school',
  ];

  function getExamVaultKey(): Buffer {
    const explicit = (process.env.EXAM_SIGNING_SECRET || '').trim();
    if (explicit.length >= 16) {
      return crypto.createHash('sha256').update(explicit).digest();
    }
    const gemKey = (process.env.GEMINI_API_KEY || '').trim();
    if (gemKey.length >= 16) {
      return crypto.createHash('sha256').update(`birhan-exam-vault::${gemKey}`).digest();
    }
    return EXAM_EPHEMERAL_FALLBACK_KEY;
  }

  function sealExamVault(payload: Record<string, unknown>): string {
    const key = getExamVaultKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
  }

  function unsealExamVault(sealed: unknown): Record<string, unknown> | null {
    if (typeof sealed !== 'string' || sealed.length < 20 || sealed.length > 40000) return null;
    const parts = sealed.split('.');
    if (parts.length !== 3) return null;
    try {
      const key = getExamVaultKey();
      const iv = Buffer.from(parts[0], 'base64url');
      const tag = Buffer.from(parts[1], 'base64url');
      const ciphertext = Buffer.from(parts[2], 'base64url');
      if (iv.length !== 12 || tag.length !== 16) return null;
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      const decoded = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
      return JSON.parse(decoded) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  function examClampInt(val: unknown, min: number, max: number): number {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n)) return min;
    return Math.max(min, Math.min(max, n));
  }

  function examClampHalf(val: unknown, min: number, max: number): number {
    const n = Number(val);
    if (!Number.isFinite(n)) return min;
    return Math.max(min, Math.min(max, Math.round(n * 10) / 10));
  }

  function examShuffleArray<T>(items: T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = crypto.randomInt(0, i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function examShuffleOptions(
    optionsRaw: unknown,
    correctIndexRaw: unknown
  ): { options: [string, string, string, string]; correctIndex: number } {
    const arr = Array.isArray(optionsRaw) ? optionsRaw.slice(0, 4) : [];
    while (arr.length < 4) arr.push('Option');
    const safeOpts = arr.map((o) => sanitizeString(o, 240));
    const origCorrect = examClampInt(correctIndexRaw, 0, 3);
    const indices = examShuffleArray([0, 1, 2, 3]);
    const shuffled = indices.map((i) => safeOpts[i]) as [string, string, string, string];
    const newCorrectIndex = Math.max(0, indices.indexOf(origCorrect));
    return { options: shuffled, correctIndex: newCorrectIndex };
  }

  function examExtractJson(raw: string): Record<string, unknown> | null {
    const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    try {
      return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  function examExtractText(interaction: unknown): string {
    const obj = interaction as { output_text?: unknown; outputs?: Array<{ text?: unknown }> } | null;
    if (!obj) return '';
    if (typeof obj.output_text === 'string' && obj.output_text.trim()) return obj.output_text;
    if (Array.isArray(obj.outputs)) {
      for (let i = obj.outputs.length - 1; i >= 0; i -= 1) {
        const t = obj.outputs[i]?.text;
        if (typeof t === 'string' && t.trim()) return t;
      }
    }
    return '';
  }

  function examClassifyScore(
    total: number,
    thresholds?: Record<string, unknown>
  ): 'Excellent' | 'Very Good' | 'Qualified' | 'Manual Review' | 'Not Qualified' {
    const s = examClampInt(total, 0, 100);
    const exc = examClampInt(thresholds?.excellentMin ?? 90, 0, 100);
    const vg = examClampInt(thresholds?.veryGoodMin ?? 80, 0, 100);
    const qual = examClampInt(thresholds?.qualifiedMin ?? 70, 0, 100);
    const man = examClampInt(thresholds?.manualReviewMin ?? 60, 0, 100);
    if (s >= exc) return 'Excellent';
    if (s >= vg) return 'Very Good';
    if (s >= qual) return 'Qualified';
    if (s >= man) return 'Manual Review';
    return 'Not Qualified';
  }

  function examDefaultRecommendation(
    classification: string,
    pendingAi: boolean,
    pendingAudio: boolean
  ): string {
    if (pendingAi || pendingAudio) {
      return 'Hold for manual administrator review (automated check partially unavailable).';
    }
    if (classification === 'Excellent') return 'Strongly recommend approving for teaching placement.';
    if (classification === 'Very Good') return 'Recommend approving; strong English proficiency demonstrated.';
    if (classification === 'Qualified') return 'Meets qualification standard; recommend approval after document verification.';
    if (classification === 'Manual Review') return 'Borderline score; administrator should inspect written responses before deciding.';
    return 'Below minimum threshold; consider rejection or authorizing a targeted retake.';
  }

  async function sendExamTelegramNotification(summary: Record<string, string | number>): Promise<boolean> {
    const { hasToken, hasChatId, botToken, chatId } = isTelegramConfigValid();
    if (!hasToken || !hasChatId) return false;
    const html = buildTelegramAlertHtml('exam_submitted', summary, 'System');
    if (!html) return false;
    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: html,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(7000),
      });
      const tgData = (await tgRes.json().catch(() => ({}))) as { ok?: boolean };
      return Boolean(tgRes.ok && tgData.ok);
    } catch {
      return false;
    }
  }

  async function sendExamEmailNotification(summary: {
    teacherName: string;
    tutorId: string;
    subject: string;
    location: string;
    examDateIso: string;
    selfIntroScore: number;
    grammarScore: number;
    readingScore: number;
    writingScore: number;
    listeningScore: number;
    totalScore: number;
    classification: string;
    aiRecommendation: string;
  }): Promise<boolean> {
    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    const toEmail = (process.env.ADMIN_ALERT_EMAIL || '').trim();
    if (!resendKey || !toEmail || !toEmail.includes('@')) return false;
    const html = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#1e3a8a;margin-top:0;">Birhan Tutors – New Examination Result</h2>
        <p><strong>Teacher name:</strong> ${escapeTelegramHtml(summary.teacherName)}<br/>
        <strong>Teacher ID:</strong> ${escapeTelegramHtml(summary.tutorId)}<br/>
        <strong>Subject:</strong> ${escapeTelegramHtml(summary.subject)}<br/>
        <strong>Location:</strong> ${escapeTelegramHtml(summary.location)}<br/>
        <strong>Examination date:</strong> ${escapeTelegramHtml(summary.examDateIso.slice(0, 16).replace('T', ' '))} UTC</p>
        <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:14px;">
          <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Self-Introduction</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">${summary.selfIntroScore}/10</td></tr>
          <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Grammar</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">${summary.grammarScore}/30</td></tr>
          <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Reading</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">${summary.readingScore}/20</td></tr>
          <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Writing</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">${summary.writingScore}/10</td></tr>
          <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Listening</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">${summary.listeningScore}/30</td></tr>
          <tr><td style="padding:8px;font-weight:bold;">Total Score</td><td style="padding:8px;font-weight:bold;text-align:right;">${summary.totalScore}/100</td></tr>
        </table>
        <p><strong>Performance:</strong> ${escapeTelegramHtml(summary.classification)}<br/>
        <strong>AI recommendation:</strong> ${escapeTelegramHtml(summary.aiRecommendation)}</p>
        <p style="font-size:12px;color:#64748b;">Sign in to the Admin Portal → English Entrance Examination to review answers and issue final approval.</p>
      </div>
    `;
    try {
      const emailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: 'Birhan Tutors <onboarding@resend.dev>',
          to: [toEmail],
          subject: `Birhan Tutors – New Exam Result: ${summary.teacherName} (${summary.totalScore}/100)`,
          html,
        }),
        signal: AbortSignal.timeout(7000),
      });
      return emailRes.ok;
    } catch {
      return false;
    }
  }

  const audioApiKey = (process.env.GEMINI_API_KEY || '').trim();
  const examAudioAi = audioApiKey
    ? new GoogleGenAI({
        apiKey: audioApiKey,
        apiVersion: 'v1beta',
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      })
    : null;

  app.post('/api/exam/generate', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req, res);
    if (!caller) return;
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const attemptId = sanitizeString(body.attemptId, 128);
    const tutorId = sanitizeString(body.tutorId, 128);
    const teacherName = sanitizeString(body.teacherName, 120) || 'Teacher Applicant';
    const subject = sanitizeString(body.subject, 120) || 'General';
    const durationMinutes = examClampInt(body.durationMinutes ?? 60, 15, 180);
    const maxAudioPlays = examClampInt(body.maxAudioPlays ?? 2, 1, 5);
    if (!attemptId || !tutorId) {
      res.status(400).json({ error: 'Missing attemptId or tutorId.' });
      return;
    }

    const readingTopic = EXAM_READING_TOPICS[crypto.randomInt(0, EXAM_READING_TOPICS.length)];
    const listeningTopic = EXAM_LISTENING_TOPICS[crypto.randomInt(0, EXAM_LISTENING_TOPICS.length)];
    const writingTopic = EXAM_WRITING_TOPICS[crypto.randomInt(0, EXAM_WRITING_TOPICS.length)];
    const seedHint = crypto.randomBytes(3).toString('hex');

    const prompt = `You are a senior English proficiency examination author for Birhan Tutors (an Ethiopian tutoring agency).
Generate a completely NEW, ORIGINAL, high-accuracy entrance exam (uniqueness seed: ${seedHint}).
Return ONLY valid JSON with NO markdown fences and NO extra text matching this exact structure:
{
  "grammarQuestions": [
    // EXACTLY 10 unique MCQs covering these skills in order: ${EXAM_GRAMMAR_SKILLS.join(', ')}.
    // Each: { "skillTag": "...", "prompt": "...", "options": ["...", "...", "...", "..."], "correctIndex": 0 }
  ],
  "readingTopic": "${readingTopic}",
  "readingPassage": "165 to 230 word original English passage about ${readingTopic}.",
  "readingQuestions": [
    // EXACTLY 10 unique MCQs strictly answerable from readingPassage (main idea, supporting details, vocabulary in context, inference, understanding meaning, author's purpose).
    // Each: { "skillTag": "...", "prompt": "...", "options": ["...", "...", "...", "..."], "correctIndex": 0 }
  ],
  "writingTopic": "${writingTopic}",
  "writingPrompt": "Clear prompt asking the teacher to write at least 5 lines (60+ words) explaining their view on the writing topic.",
  "listeningTopic": "${listeningTopic}",
  "listeningTranscript": "170 to 230 word natural spoken English monologue (clear, natural pace, no stage directions, no speaker labels) about ${listeningTopic}.",
  "listeningQuestions": [
    // EXACTLY 8 unique MCQs strictly answerable ONLY from listeningTranscript.
    // Each: { "skillTag": "...", "prompt": "...", "options": ["...", "...", "...", "..."], "correctIndex": 0 }
  ]
}
QUALITY RULES:
- Every MCQ must have EXACTLY 4 distinct plausible options and EXACTLY 1 unambiguously correct answer (correctIndex 0-3).
- Do NOT include A), B), C), D) prefixes inside option strings.
- Ensure listeningTranscript contains concrete facts, numbers, reasons, and examples that match all 8 listeningQuestions.
- Difficulty level: CEFR B2 (professional teacher proficiency), consistent and fair.`;

    try {
      const interaction = await createGeminiInteraction(apiKey, { input: prompt });
      const rawText = examExtractText(interaction);
      const parsed = examExtractJson(rawText);
      const grammarRaw = Array.isArray(parsed?.grammarQuestions) ? parsed.grammarQuestions : [];
      const readingRaw = Array.isArray(parsed?.readingQuestions) ? parsed.readingQuestions : [];
      const listeningRaw = Array.isArray(parsed?.listeningQuestions) ? parsed.listeningQuestions : [];
      const readingPassageRaw = typeof parsed?.readingPassage === 'string' ? parsed.readingPassage.trim() : '';
      const listeningTranscriptRaw =
        typeof parsed?.listeningTranscript === 'string' ? parsed.listeningTranscript.trim() : '';

      if (
        grammarRaw.length < 10 ||
        readingRaw.length < 10 ||
        listeningRaw.length < 8 ||
        readingPassageRaw.length < 100 ||
        listeningTranscriptRaw.length < 100
      ) {
        res.status(502).json({ error: 'Generated examination did not pass quality validation. Please try again.' });
        return;
      }

      const answerKey: Record<string, { correctIndex: number; marks: number; section: string; skillTag: string }> = {};

      const sectionB = examShuffleArray(grammarRaw.slice(0, 10)).map((qRaw, idx) => {
        const q = qRaw as Record<string, unknown>;
        const qNum = 2 + idx;
        const { options, correctIndex } = examShuffleOptions(q.options, q.correctIndex);
        const skillTag = sanitizeString(q.skillTag, 60) || EXAM_GRAMMAR_SKILLS[idx];
        answerKey[String(qNum)] = { correctIndex, marks: 3, section: 'B', skillTag };
        return {
          questionNumber: qNum,
          section: 'B' as const,
          marks: 3,
          skillTag,
          prompt: sanitizeString(q.prompt, 480),
          options,
        };
      });

      const readingQuestions = examShuffleArray(readingRaw.slice(0, 10)).map((qRaw, idx) => {
        const q = qRaw as Record<string, unknown>;
        const qNum = 12 + idx;
        const { options, correctIndex } = examShuffleOptions(q.options, q.correctIndex);
        const skillTag = sanitizeString(q.skillTag, 60) || 'Comprehension';
        answerKey[String(qNum)] = { correctIndex, marks: 2, section: 'C', skillTag };
        return {
          questionNumber: qNum,
          section: 'C' as const,
          marks: 2,
          skillTag,
          prompt: sanitizeString(q.prompt, 480),
          options,
        };
      });

      const listeningQuestions = examShuffleArray(listeningRaw.slice(0, 8)).map((qRaw, idx) => {
        const q = qRaw as Record<string, unknown>;
        const qNum = 23 + idx;
        const marks = idx < 6 ? 4 : 3; // Q23-28: 4 marks each (24), Q29-30: 3 marks each (6) => 30 total
        const { options, correctIndex } = examShuffleOptions(q.options, q.correctIndex);
        const skillTag = sanitizeString(q.skillTag, 60) || 'Listening';
        answerKey[String(qNum)] = { correctIndex, marks, section: 'E', skillTag };
        return {
          questionNumber: qNum,
          section: 'E' as const,
          marks,
          skillTag,
          prompt: sanitizeString(q.prompt, 480),
          options,
        };
      });

      const finalWritingTopic = sanitizeString(parsed?.writingTopic, 200) || writingTopic;
      const publicExam = {
        attemptId,
        tutorId,
        durationMinutes,
        totalQuestions: 30,
        totalMarks: 100,
        sectionA: {
          questionNumber: 1 as const,
          marks: 10 as const,
          prompt: 'Tell us about yourself in at least seven lines (approximately 90+ words).',
          checklist: [
            'Educational background',
            'Teaching experience',
            'Subject specialization',
            'Teaching methods',
            'Communication skills',
            'Professional strengths',
            'Reasons for joining Birhan Tutors',
          ],
          minLines: 7,
          minWords: 90,
        },
        sectionB,
        sectionC: {
          topic: sanitizeString(parsed?.readingTopic, 160) || readingTopic,
          passage: readingPassageRaw.slice(0, 3200),
          questions: readingQuestions,
        },
        sectionD: {
          questionNumber: 22 as const,
          marks: 10 as const,
          topic: finalWritingTopic,
          prompt:
            sanitizeString(parsed?.writingPrompt, 420) ||
            `Write a clear five-line paragraph (approximately 60+ words) on: "${finalWritingTopic}"`,
          minLines: 5,
          minWords: 60,
        },
        sectionE: {
          topic: sanitizeString(parsed?.listeningTopic, 160) || listeningTopic,
          maxPlays: maxAudioPlays,
          audioAvailable: true,
          questions: listeningQuestions,
        },
      };

      const sealedVault = sealExamVault({
        attemptId,
        uid: caller.uid,
        tutorId,
        teacherName,
        subject,
        issuedAtIso: new Date().toISOString(),
        durationMinutes,
        writingTopic: finalWritingTopic,
        answerKey,
        listeningTranscript: listeningTranscriptRaw.slice(0, 3500),
      });

      res.json({ ok: true, publicExam, sealedVault });
    } catch (err) {
      console.error('Exam generation error:', err);
      res.status(502).json({ error: 'Could not generate examination right now. Please try again in a moment.' });
    }
  });

  app.post('/api/exam/audio', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req, res);
    if (!caller) return;
    const body = (req.body || {}) as Record<string, unknown>;
    const vault = unsealExamVault(body.sealedVault);
    const transcript = typeof vault?.listeningTranscript === 'string' ? vault.listeningTranscript : '';
    if (!vault || vault.uid !== caller.uid || !transcript) {
      res.status(403).json({ ok: false, audioUnavailable: true, error: 'Invalid examination session.' });
      return;
    }

    const activeAudioAi =
      examAudioAi ||
      ((process.env.GEMINI_API_KEY || '').trim()
        ? new GoogleGenAI({
            apiKey: (process.env.GEMINI_API_KEY || '').trim(),
            apiVersion: 'v1beta',
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
          })
        : null);

    if (!activeAudioAi) {
      res.json({
        ok: false,
        audioUnavailable: true,
        error: 'Audio synthesis is temporarily unavailable. You will not be penalized; Section E will be reviewed by an administrator.',
      });
      return;
    }

    try {
      const interaction = await activeAudioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: transcript,
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ language: 'en-US', voice: 'Kore' }] },
        store: false,
      });
      const audioBase64 = (interaction as { output_audio?: { data?: unknown } })?.output_audio?.data;
      if (typeof audioBase64 !== 'string' || audioBase64.length < 100) {
        res.json({
          ok: false,
          audioUnavailable: true,
          error: 'Audio passage could not be generated. You will not be penalized; Section E will be marked pending admin review.',
        });
        return;
      }
      res.json({ ok: true, audioBase64, mimeType: 'audio/wav' });
    } catch (err) {
      console.error('Exam TTS generation error:', err);
      res.json({
        ok: false,
        audioUnavailable: true,
        error: 'Audio service is temporarily unavailable. You will not be penalized; Section E will be marked pending admin review.',
      });
    }
  });

  app.post('/api/exam/grade', async (req: Request, res: Response) => {
    const caller = await verifyBearerUser(req, res);
    if (!caller) return;
    const body = (req.body || {}) as Record<string, unknown>;
    const vault = unsealExamVault(body.sealedVault);
    const answerKey = vault?.answerKey as
      | Record<string, { correctIndex: number; marks: number; section: string; skillTag: string }>
      | undefined;

    if (!vault || vault.uid !== caller.uid || !answerKey) {
      res.status(403).json({ error: 'Invalid or mismatched examination session.' });
      return;
    }
    const attemptId = sanitizeString(body.attemptId, 128);
    if (!attemptId || attemptId !== vault.attemptId) {
      res.status(400).json({ error: 'Examination attempt mismatch.' });
      return;
    }

    const tutorId = sanitizeString(body.tutorId, 128) || String(vault.tutorId || '');
    const teacherName = sanitizeString(body.teacherName, 120) || String(vault.teacherName || 'Teacher');
    const subject = sanitizeString(body.subject, 160) || String(vault.subject || 'General');
    const location = sanitizeString(body.location, 160) || 'Ethiopia';
    const selfIntro = typeof body.selfIntro === 'string' ? body.selfIntro.trim().slice(0, 8000) : '';
    const writing = typeof body.writing === 'string' ? body.writing.trim().slice(0, 8000) : '';
    const audioUnavailable = Boolean(body.audioUnavailable);
    const mcqAnswers = (body.mcqAnswers && typeof body.mcqAnswers === 'object' ? body.mcqAnswers : {}) as Record<string, unknown>;

    let grammarScore = 0;
    let readingScore = 0;
    let listeningScore = 0;
    for (const [qNumStr, meta] of Object.entries(answerKey)) {
      const selected = mcqAnswers[qNumStr];
      if (typeof selected === 'number' && Number.isInteger(selected) && selected === meta.correctIndex) {
        if (meta.section === 'B') grammarScore += meta.marks;
        else if (meta.section === 'C') readingScore += meta.marks;
        else if (meta.section === 'E') listeningScore += meta.marks;
      }
    }
    grammarScore = examClampInt(grammarScore, 0, 30);
    readingScore = examClampInt(readingScore, 0, 20);
    listeningScore = audioUnavailable ? 0 : examClampInt(listeningScore, 0, 30);
    const listeningStatus: 'graded' | 'pending_review' = audioUnavailable ? 'pending_review' : 'graded';

    let aiEvaluationStatus: 'completed' | 'pending_review' = 'completed';
    let aiErrorReason = '';
    let selfIntroRubric = { grammar: 0, vocabulary: 0, relevance: 0, clarityOrOrganization: 0, spelling: 0, total: 0, feedback: '' };
    let writingRubric = { grammar: 0, vocabulary: 0, relevance: 0, clarityOrOrganization: 0, spelling: 0, total: 0, feedback: '' };
    let grammarAssessment = 'Evaluated automatically via Section B Grammar MCQs.';
    let vocabularyAssessment = 'Pending detailed written evaluation.';
    let strengths: string[] = [];
    let weaknesses: string[] = [];
    let recommendations: string[] = [];
    let overallExplanation = '';

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      aiEvaluationStatus = 'pending_review';
      aiErrorReason = 'AI evaluation service unavailable; written sections queued for manual administrator review.';
      overallExplanation = aiErrorReason;
    } else {
      const evalPrompt = `You are a fair, consistent English proficiency examiner for Birhan Tutors.
Evaluate the teacher applicant's two written answers strictly using the rubrics below. Never award above any category maximum.
Return ONLY valid JSON with NO markdown fences:
{
  "selfIntro": {
    "grammar": 0,
    "vocabulary": 0,
    "relevance": 0,
    "clarity": 0,
    "spelling": 0,
    "feedback": "2 sentence assessment"
  },
  "writing": {
    "grammar": 0,
    "vocabulary": 0,
    "organization": 0,
    "relevance": 0,
    "spelling": 0,
    "feedback": "2 sentence assessment"
  },
  "grammarAssessment": "concise summary of grammar command",
  "vocabularyAssessment": "concise summary of vocabulary range",
  "strengths": ["up to 3 concrete strengths"],
  "weaknesses": ["up to 3 concrete areas to improve"],
  "recommendations": ["up to 3 actionable study/teaching recommendations"],
  "overallExplanation": "2-3 sentence explanation of the awarded marks"
}
Rubric limits: grammar (0-3), vocabulary (0-2), relevance (0-2), clarity/organization (0-2), spelling (0-1).
For selfIntro relevance, check: educational background, teaching experience, subject specialization, teaching methods, communication skills, professional strengths, reasons for joining Birhan Tutors.
If an answer is blank or under 10 words, score 0 for that section. Apply the same consistent standard for every applicant.

SECTION A (SELF-INTRODUCTION, target >= 7 lines / ~90 words):
"""${selfIntro || '(empty)'}"""

SECTION D (WRITING on "${String(vault.writingTopic || '')}", target >= 5 lines / ~60 words):
"""${writing || '(empty)'}"""`;

      try {
        const evalInteraction = await createGeminiInteraction(apiKey, { input: evalPrompt });
        const parsed = examExtractJson(examExtractText(evalInteraction));
        const si = parsed?.selfIntro as Record<string, unknown> | undefined;
        const wr = parsed?.writing as Record<string, unknown> | undefined;
        if (!parsed || !si || !wr) {
          throw new Error('Malformed AI evaluation JSON');
        }
        const siG = examClampHalf(si.grammar, 0, 3);
        const siV = examClampHalf(si.vocabulary, 0, 2);
        const siR = examClampHalf(si.relevance, 0, 2);
        const siC = examClampHalf(si.clarity, 0, 2);
        const siS = examClampHalf(si.spelling, 0, 1);
        selfIntroRubric = {
          grammar: siG,
          vocabulary: siV,
          relevance: siR,
          clarityOrOrganization: siC,
          spelling: siS,
          total: examClampHalf(siG + siV + siR + siC + siS, 0, 10),
          feedback: sanitizeString(si.feedback, 400),
        };

        const wG = examClampHalf(wr.grammar, 0, 3);
        const wV = examClampHalf(wr.vocabulary, 0, 2);
        const wO = examClampHalf(wr.organization, 0, 2);
        const wR = examClampHalf(wr.relevance, 0, 2);
        const wS = examClampHalf(wr.spelling, 0, 1);
        writingRubric = {
          grammar: wG,
          vocabulary: wV,
          relevance: wR,
          clarityOrOrganization: wO,
          spelling: wS,
          total: examClampHalf(wG + wV + wO + wR + wS, 0, 10),
          feedback: sanitizeString(wr.feedback, 400),
        };

        grammarAssessment = sanitizeString(parsed.grammarAssessment, 600) || grammarAssessment;
        vocabularyAssessment = sanitizeString(parsed.vocabularyAssessment, 600) || vocabularyAssessment;
        strengths = sanitizeStringList(parsed.strengths, 5, 200);
        weaknesses = sanitizeStringList(parsed.weaknesses, 5, 200);
        recommendations = sanitizeStringList(parsed.recommendations, 5, 220);
        overallExplanation = sanitizeString(parsed.overallExplanation, 800);
      } catch (err) {
        console.error('Exam AI evaluation error:', err);
        aiEvaluationStatus = 'pending_review';
        aiErrorReason = 'AI evaluation could not complete automatically. Written sections are marked pending manual review (not scored zero).';
        overallExplanation = aiErrorReason;
      }
    }

    const selfIntroScore = aiEvaluationStatus === 'completed' ? examClampHalf(selfIntroRubric.total, 0, 10) : 0;
    const writingScore = aiEvaluationStatus === 'completed' ? examClampHalf(writingRubric.total, 0, 10) : 0;
    const totalScore = examClampHalf(
      selfIntroScore + grammarScore + readingScore + writingScore + listeningScore,
      0,
      100
    );
    const pendingManual = aiEvaluationStatus === 'pending_review' || listeningStatus === 'pending_review';
    const classification = pendingManual
      ? 'Manual Review'
      : examClassifyScore(totalScore, body.thresholds as Record<string, unknown> | undefined);
    const aiRecommendation = examDefaultRecommendation(
      classification,
      aiEvaluationStatus === 'pending_review',
      listeningStatus === 'pending_review'
    );
    const examDateIso = new Date().toISOString();

    const alertSummary = {
      teacherName,
      tutorId,
      subject,
      location,
      examDateIso,
      selfIntroScore,
      grammarScore,
      readingScore,
      writingScore,
      listeningScore,
      totalScore,
      classification,
      aiRecommendation,
    };
    const [telegramSent, emailSent] = await Promise.all([
      sendExamTelegramNotification(alertSummary),
      sendExamEmailNotification(alertSummary),
    ]);

    res.json({
      ok: true,
      selfIntroScore,
      grammarScore,
      readingScore,
      writingScore,
      listeningScore,
      totalScore,
      classification,
      aiRecommendation,
      aiEvaluationStatus,
      aiErrorReason,
      listeningStatus,
      selfIntroRubric,
      writingRubric,
      grammarAssessment,
      vocabularyAssessment,
      strengths,
      weaknesses,
      recommendations,
      overallExplanation,
      channelsNotified: {
        telegram: telegramSent,
        email: emailSent,
      },
    });
  });

  app.post('/api/exam/admin-reveal', async (req: Request, res: Response) => {
    const admin = await verifyBearerSuperAdmin(req, res);
    if (!admin) return;
    const body = (req.body || {}) as Record<string, unknown>;
    const vault = unsealExamVault(body.sealedVault);
    if (!vault || !vault.answerKey) {
      res.status(400).json({ error: 'Could not decrypt examination vault.' });
      return;
    }
    res.json({
      ok: true,
      answerKey: vault.answerKey,
      listeningTranscript: typeof vault.listeningTranscript === 'string' ? vault.listeningTranscript : '',
    });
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
