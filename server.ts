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
