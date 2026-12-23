// Netlify Serverless Function for the AI-Powered English Teacher Entrance Examination (/api/exam/*)
// Zero-Trust AES-256-GCM Sealed Answer & Transcript Vault:
// - Teacher never receives correctIndex or listeningTranscript from /generate, /audio, or /grade.
// - Only verified Admin callers can decrypt via /admin-reveal.
// - Secrets (GEMINI_API_KEY, EXAM_SIGNING_SECRET, TELEGRAM_*, RESEND_API_KEY) remain strictly server-side.

import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';

const ADMIN_EMAIL = 'nbrete2013@gmail.com';
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);

const GRAMMAR_SKILLS = [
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

const READING_TOPICS = [
  'Education and digital literacy in modern classrooms',
  'Technology-enhanced formative assessment for students',
  'Active and differentiated teaching methods',
  'Effective school management and teacher collaboration',
  'Parent-teacher communication for student success',
  'Environmental protection education in Ethiopian schools',
  'Continuous professional development for educators',
];

const WRITING_TOPICS = [
  'The importance of technology in education.',
  'The responsibilities of a good teacher.',
  'How to improve student performance.',
  'The importance of online learning.',
  'How to support students with different learning needs.',
  'Why effective classroom communication builds student confidence.',
  'The value of daily reading habits for young learners.',
];

const LISTENING_TOPICS = [
  'A head teacher explaining strategies to motivate struggling learners',
  'An educational workshop on balancing textbooks and interactive learning',
  'A school coordinator describing a successful reading club initiative',
  'A discussion on helping students prepare calmly for national exams',
  'A mentor giving advice on classroom management and positive feedback',
  'A brief talk on how environmental projects teach teamwork at school',
];

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  };
}

function cleanStr(val, maxLen) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function cleanLongStr(val, maxLen) {
  if (typeof val !== 'string') return '';
  return val.replace(/\u0000/g, '').trim().slice(0, maxLen);
}

function escapeHtml(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function clampNum(val, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n * 10) / 10));
}

function clampInt(val, min, max) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function getVaultKey() {
  const explicit = (process.env.EXAM_SIGNING_SECRET || '').trim();
  if (explicit.length >= 16) {
    return crypto.createHash('sha256').update(explicit).digest();
  }
  const gemKey = (process.env.GEMINI_API_KEY || '').trim();
  if (gemKey.length >= 16) {
    return crypto.createHash('sha256').update(`birhan-exam-vault::${gemKey}`).digest();
  }
  return EPHEMERAL_FALLBACK_KEY;
}

function sealVault(payload) {
  const key = getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function unsealVault(sealed) {
  if (typeof sealed !== 'string' || sealed.length < 20 || sealed.length > 40000) return null;
  const parts = sealed.split('.');
  if (parts.length !== 3) return null;
  try {
    const key = getVaultKey();
    const iv = Buffer.from(parts[0], 'base64url');
    const tag = Buffer.from(parts[1], 'base64url');
    const ciphertext = Buffer.from(parts[2], 'base64url');
    if (iv.length !== 12 || tag.length !== 16) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decoded = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

function shuffleWithCorrect(options, correctIndex) {
  const safeOpts = options.slice(0, 4).map((o) => cleanStr(o, 240));
  const targetText = safeOpts[clampInt(correctIndex, 0, 3)] || safeOpts[0];
  const indices = [0, 1, 2, 3];
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  const shuffled = indices.map((i) => safeOpts[i]);
  let newCorrectIndex = 0;
  for (let i = 0; i < indices.length; i += 1) {
    if (indices[i] === clampInt(correctIndex, 0, 3)) {
      newCorrectIndex = i;
      break;
    }
  }
  if (shuffled[newCorrectIndex] !== targetText) {
    const found = shuffled.indexOf(targetText);
    if (found >= 0) newCorrectIndex = found;
  }
  return { options: shuffled, correctIndex: newCorrectIndex };
}

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function extractJsonObject(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return null;
  }
}

function extractInteractionText(interaction) {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text;
  }
  if (Array.isArray(interaction.outputs)) {
    for (let i = interaction.outputs.length - 1; i >= 0; i -= 1) {
      const out = interaction.outputs[i];
      if (typeof out?.text === 'string' && out.text.trim()) return out.text;
    }
  }
  return '';
}

async function verifyFirebaseToken(authHeader) {
  const header = typeof authHeader === 'string' ? authHeader.trim() : '';
  const idToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!idToken || idToken.length < 20) return null;

  const webApiKey = (process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY || '').trim();
  if (!webApiKey) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const user = Array.isArray(data.users) ? data.users[0] : null;
    if (!user?.localId) return null;
    return {
      uid: String(user.localId),
      email: String(user.email || '').toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

async function runGeminiText(apiKey, promptText) {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  const models = [
    { model: 'gemini-helium', thinkingLevel: 'low' },
    { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' },
  ];
  let lastErr = null;
  for (let i = 0; i < models.length; i += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: models[i].model,
        input: promptText,
        generation_config: { thinking_level: models[i].thinkingLevel },
        stream: false,
        store: false,
      });
      return extractInteractionText(interaction);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Gemini generation failed.');
}

function classifyScore(total, thresholds) {
  const s = clampInt(total, 0, 100);
  const exc = clampInt(thresholds?.excellentMin ?? 90, 0, 100);
  const vg = clampInt(thresholds?.veryGoodMin ?? 80, 0, 100);
  const qual = clampInt(thresholds?.qualifiedMin ?? 70, 0, 100);
  const man = clampInt(thresholds?.manualReviewMin ?? 60, 0, 100);
  if (s >= exc) return 'Excellent';
  if (s >= vg) return 'Very Good';
  if (s >= qual) return 'Qualified';
  if (s >= man) return 'Manual Review';
  return 'Not Qualified';
}

function defaultRecommendation(classification, pendingAi, pendingAudio) {
  if (pendingAi || pendingAudio) {
    return 'Hold for manual administrator review (automated check partially unavailable).';
  }
  if (classification === 'Excellent') return 'Strongly recommend approving for teaching placement.';
  if (classification === 'Very Good') return 'Recommend approving; strong English proficiency demonstrated.';
  if (classification === 'Qualified') return 'Meets qualification standard; recommend approval after document verification.';
  if (classification === 'Manual Review') return 'Borderline score; administrator should inspect written responses before deciding.';
  return 'Below minimum threshold; consider rejection or authorizing a targeted retake.';
}

async function sendExamTelegramAlert(summary) {
  const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_ADMIN_CHAT_ID || '').trim();
  if (botToken.length <= 10 || (!/^-?\d{5,20}$/.test(chatId) && !/^@[a-zA-Z0-9_]{5,64}$/.test(chatId))) {
    return false;
  }
  const lines = [
    '<b>Birhan Tutors – New Examination Result</b>',
    `Teacher: ${escapeHtml(summary.teacherName)}`,
    `Teacher ID: ${escapeHtml(summary.tutorId)}`,
    `Subject: ${escapeHtml(summary.subject)}`,
    `Location: ${escapeHtml(summary.location)}`,
    `Date: ${escapeHtml(summary.examDateIso.slice(0, 16).replace('T', ' '))} UTC`,
    `Self-Introduction: ${summary.selfIntroScore}/10`,
    `Grammar: ${summary.grammarScore}/30`,
    `Reading: ${summary.readingScore}/20`,
    `Writing: ${summary.writingScore}/10`,
    `Listening: ${summary.listeningScore}/30`,
    `<b>Total Score: ${summary.totalScore}/100</b>`,
    `Performance: ${escapeHtml(summary.classification)}`,
    `AI recommendation: ${escapeHtml(summary.aiRecommendation)}`,
    '',
    'Open Admin → English Entrance Examination to inspect full answers and approve.',
  ];
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join('\n'),
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(7000),
    });
    const data = await res.json().catch(() => ({}));
    return Boolean(res.ok && data.ok);
  } catch {
    return false;
  }
}

async function sendExamEmailAlert(summary) {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const toEmail = (process.env.ADMIN_ALERT_EMAIL || '').trim();
  if (!resendKey || !toEmail || !toEmail.includes('@')) return false;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#1e3a8a;margin-top:0;">Birhan Tutors – New Examination Result</h2>
      <p><strong>Teacher name:</strong> ${escapeHtml(summary.teacherName)}<br/>
      <strong>Teacher ID:</strong> ${escapeHtml(summary.tutorId)}<br/>
      <strong>Subject:</strong> ${escapeHtml(summary.subject)}<br/>
      <strong>Location:</strong> ${escapeHtml(summary.location)}<br/>
      <strong>Examination date:</strong> ${escapeHtml(summary.examDateIso.slice(0, 16).replace('T', ' '))} UTC</p>
      <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:14px;">
        <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Self-Introduction</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">${summary.selfIntroScore}/10</td></tr>
        <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Grammar</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">${summary.grammarScore}/30</td></tr>
        <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Reading</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">${summary.readingScore}/20</td></tr>
        <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Writing</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">${summary.writingScore}/10</td></tr>
        <tr><td style="padding:6px;border-bottom:1px solid #e2e8f0;">Listening</td><td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">${summary.listeningScore}/30</td></tr>
        <tr><td style="padding:8px;font-weight:bold;">Total Score</td><td style="padding:8px;font-weight:bold;text-align:right;">${summary.totalScore}/100</td></tr>
      </table>
      <p><strong>Performance:</strong> ${escapeHtml(summary.classification)}<br/>
      <strong>AI recommendation:</strong> ${escapeHtml(summary.aiRecommendation)}</p>
      <p style="font-size:12px;color:#64748b;">Sign in to the Admin Portal → English Entrance Examination to review answers and issue final approval.</p>
    </div>
  `;
  try {
    const res = await fetch('https://api.resend.com/emails', {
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
    return res.ok;
  } catch {
    return false;
  }
}

export async function handler(event) {
  const method = (event.httpMethod || 'GET').toUpperCase();
  if (method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' });
  }
  const rawBody = event.body || '';
  if (rawBody.length > MAX_BODY_BYTES) {
    return jsonResponse(413, { error: 'Request payload is too large.' });
  }

  const rawPath = (event.path || '')
    .replace(/^\/\.netlify\/functions\/exam-api/, '')
    .replace(/^\/api\/exam/, '')
    .replace(/\/+$/, '') || '/';

  const authHeader = event.headers?.authorization || event.headers?.Authorization || '';
  const caller = await verifyFirebaseToken(authHeader);
  if (!caller) {
    return jsonResponse(401, { error: 'Please sign in with Google first.' });
  }

  let body = {};
  try {
    body = JSON.parse(rawBody || '{}');
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON request body.' });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();

  // ===== 1. GENERATE UNIQUE 30-QUESTION EXAM =====
  if (rawPath === '/generate') {
    if (!apiKey) {
      return jsonResponse(503, { error: 'Gemini API key is not configured on the server.' });
    }
    const attemptId = cleanStr(body.attemptId, 128);
    const tutorId = cleanStr(body.tutorId, 128);
    const teacherName = cleanStr(body.teacherName, 120) || 'Teacher Applicant';
    const subject = cleanStr(body.subject, 120) || 'General';
    const durationMinutes = clampInt(body.durationMinutes ?? 60, 15, 180);
    const maxAudioPlays = clampInt(body.maxAudioPlays ?? 2, 1, 5);
    if (!attemptId || !tutorId) {
      return jsonResponse(400, { error: 'Missing attemptId or tutorId.' });
    }

    const readingTopic = READING_TOPICS[crypto.randomInt(0, READING_TOPICS.length)];
    const listeningTopic = LISTENING_TOPICS[crypto.randomInt(0, LISTENING_TOPICS.length)];
    const writingTopic = WRITING_TOPICS[crypto.randomInt(0, WRITING_TOPICS.length)];
    const seedHint = crypto.randomBytes(3).toString('hex');

    const prompt = `You are a senior English proficiency examination author for Birhan Tutors (an Ethiopian tutoring agency).
Generate a completely NEW, ORIGINAL, high-accuracy entrance exam (uniqueness seed: ${seedHint}).
Return ONLY valid JSON with NO markdown fences and NO extra text matching this exact structure:
{
  "grammarQuestions": [
    // EXACTLY 10 unique MCQs covering these skills in order: ${GRAMMAR_SKILLS.join(', ')}.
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
      const rawText = await runGeminiText(apiKey, prompt);
      const parsed = extractJsonObject(rawText);
      if (
        !parsed ||
        !Array.isArray(parsed.grammarQuestions) || parsed.grammarQuestions.length < 10 ||
        !Array.isArray(parsed.readingQuestions) || parsed.readingQuestions.length < 10 ||
        !Array.isArray(parsed.listeningQuestions) || parsed.listeningQuestions.length < 8 ||
        typeof parsed.readingPassage !== 'string' || parsed.readingPassage.trim().length < 100 ||
        typeof parsed.listeningTranscript !== 'string' || parsed.listeningTranscript.trim().length < 100
      ) {
        return jsonResponse(502, { error: 'Generated examination did not pass quality validation. Please try again.' });
      }

      const answerKey = {};
      const sectionB = shuffleArray(parsed.grammarQuestions.slice(0, 10)).map((q, idx) => {
        const qNum = 2 + idx;
        const { options, correctIndex } = shuffleWithCorrect(q.options, q.correctIndex);
        const skillTag = cleanStr(q.skillTag, 60) || GRAMMAR_SKILLS[idx];
        answerKey[String(qNum)] = { correctIndex, marks: 3, section: 'B', skillTag };
        return {
          questionNumber: qNum,
          section: 'B',
          marks: 3,
          skillTag,
          prompt: cleanStr(q.prompt, 480),
          options,
        };
      });

      const readingQuestions = shuffleArray(parsed.readingQuestions.slice(0, 10)).map((q, idx) => {
        const qNum = 12 + idx;
        const { options, correctIndex } = shuffleWithCorrect(q.options, q.correctIndex);
        const skillTag = cleanStr(q.skillTag, 60) || 'Comprehension';
        answerKey[String(qNum)] = { correctIndex, marks: 2, section: 'C', skillTag };
        return {
          questionNumber: qNum,
          section: 'C',
          marks: 2,
          skillTag,
          prompt: cleanStr(q.prompt, 480),
          options,
        };
      });

      const listeningQuestions = shuffleArray(parsed.listeningQuestions.slice(0, 8)).map((q, idx) => {
        const qNum = 23 + idx;
        const marks = idx < 6 ? 4 : 3; // Q23-28: 4 marks each (24), Q29-30: 3 marks each (6) => 30 total
        const { options, correctIndex } = shuffleWithCorrect(q.options, q.correctIndex);
        const skillTag = cleanStr(q.skillTag, 60) || 'Listening';
        answerKey[String(qNum)] = { correctIndex, marks, section: 'E', skillTag };
        return {
          questionNumber: qNum,
          section: 'E',
          marks,
          skillTag,
          prompt: cleanStr(q.prompt, 480),
          options,
        };
      });

      const listeningTranscript = cleanLongStr(parsed.listeningTranscript, 3500);
      const finalWritingTopic = cleanStr(parsed.writingTopic, 200) || writingTopic;

      const publicExam = {
        attemptId,
        tutorId,
        durationMinutes,
        totalQuestions: 30,
        totalMarks: 100,
        sectionA: {
          questionNumber: 1,
          marks: 10,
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
          topic: cleanStr(parsed.readingTopic, 160) || readingTopic,
          passage: cleanLongStr(parsed.readingPassage, 3200),
          questions: readingQuestions,
        },
        sectionD: {
          questionNumber: 22,
          marks: 10,
          topic: finalWritingTopic,
          prompt: cleanStr(parsed.writingPrompt, 420) || `Write a clear five-line paragraph (approximately 60+ words) on: "${finalWritingTopic}"`,
          minLines: 5,
          minWords: 60,
        },
        sectionE: {
          topic: cleanStr(parsed.listeningTopic, 160) || listeningTopic,
          maxPlays: maxAudioPlays,
          audioAvailable: true,
          questions: listeningQuestions,
        },
      };

      const sealedVault = sealVault({
        attemptId,
        uid: caller.uid,
        tutorId,
        teacherName,
        subject,
        issuedAtIso: new Date().toISOString(),
        durationMinutes,
        writingTopic: finalWritingTopic,
        answerKey,
        listeningTranscript,
      });

      return jsonResponse(200, { ok: true, publicExam, sealedVault });
    } catch (err) {
      console.error('Exam generation failed:', err);
      return jsonResponse(502, { error: 'Could not generate examination right now. Please try again in a moment.' });
    }
  }

  // ===== 2. GENERATE LISTENING AUDIO (WAV, NEVER RETURNS TRANSCRIPT) =====
  if (rawPath === '/audio') {
    const vault = unsealVault(body.sealedVault);
    if (!vault || vault.uid !== caller.uid || !vault.listeningTranscript) {
      return jsonResponse(403, { ok: false, audioUnavailable: true, error: 'Invalid examination session.' });
    }
    if (!apiKey) {
      return jsonResponse(200, {
        ok: false,
        audioUnavailable: true,
        error: 'Audio synthesis is temporarily unavailable. You will not be penalized; Section E will be reviewed by an administrator.',
      });
    }
    try {
      const audioAi = new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: vault.listeningTranscript,
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ language: 'en-US', voice: 'Kore' }] },
        store: false,
      });
      const audioBase64 = interaction?.output_audio?.data;
      if (typeof audioBase64 !== 'string' || audioBase64.length < 100) {
        return jsonResponse(200, {
          ok: false,
          audioUnavailable: true,
          error: 'Audio passage could not be generated. You will not be penalized; Section E will be marked pending admin review.',
        });
      }
      return jsonResponse(200, {
        ok: true,
        audioBase64,
        mimeType: 'audio/wav',
      });
    } catch (err) {
      console.error('Exam TTS generation failed:', err);
      return jsonResponse(200, {
        ok: false,
        audioUnavailable: true,
        error: 'Audio service is temporarily unavailable. You will not be penalized; Section E will be marked pending admin review.',
      });
    }
  }

  // ===== 3. GRADE EXAM (DETERMINISTIC MCQS + AI WRITTEN RUBRICS + ALERTS) =====
  if (rawPath === '/grade') {
    const vault = unsealVault(body.sealedVault);
    if (!vault || vault.uid !== caller.uid || !vault.answerKey) {
      return jsonResponse(403, { error: 'Invalid or mismatched examination session.' });
    }
    const attemptId = cleanStr(body.attemptId, 128);
    if (!attemptId || attemptId !== vault.attemptId) {
      return jsonResponse(400, { error: 'Examination attempt mismatch.' });
    }
    const tutorId = cleanStr(body.tutorId, 128) || vault.tutorId;
    const teacherName = cleanStr(body.teacherName, 120) || vault.teacherName;
    const subject = cleanStr(body.subject, 160) || vault.subject;
    const location = cleanStr(body.location, 160) || 'Ethiopia';
    const selfIntro = cleanLongStr(body.selfIntro, 8000);
    const writing = cleanLongStr(body.writing, 8000);
    const audioUnavailable = Boolean(body.audioUnavailable);
    const mcqAnswers = body.mcqAnswers && typeof body.mcqAnswers === 'object' ? body.mcqAnswers : {};

    let grammarScore = 0;
    let readingScore = 0;
    let listeningScore = 0;

    for (const [qNumStr, meta] of Object.entries(vault.answerKey)) {
      const selected = mcqAnswers[qNumStr];
      if (typeof selected === 'number' && Number.isInteger(selected) && selected === meta.correctIndex) {
        if (meta.section === 'B') grammarScore += meta.marks;
        else if (meta.section === 'C') readingScore += meta.marks;
        else if (meta.section === 'E') listeningScore += meta.marks;
      }
    }
    grammarScore = clampInt(grammarScore, 0, 30);
    readingScore = clampInt(readingScore, 0, 20);
    listeningScore = audioUnavailable ? 0 : clampInt(listeningScore, 0, 30);
    const listeningStatus = audioUnavailable ? 'pending_review' : 'graded';

    let aiEvaluationStatus = 'completed';
    let aiErrorReason = '';
    let selfIntroRubric = { grammar: 0, vocabulary: 0, relevance: 0, clarityOrOrganization: 0, spelling: 0, total: 0, feedback: '' };
    let writingRubric = { grammar: 0, vocabulary: 0, relevance: 0, clarityOrOrganization: 0, spelling: 0, total: 0, feedback: '' };
    let grammarAssessment = 'Evaluated automatically via Section B Grammar MCQs.';
    let vocabularyAssessment = 'Pending detailed written evaluation.';
    let strengths = [];
    let weaknesses = [];
    let recommendations = [];
    let overallExplanation = '';

    if (!apiKey) {
      aiEvaluationStatus = 'pending_review';
      aiErrorReason = 'AI evaluation service unavailable; written sections queued for manual administrator review.';
    } else {
      const evalPrompt = `You are a fair, consistent English proficiency examiner for Birhan Tutors.
Evaluate the teacher applicant's two written answers strictly using the rubrics below. Never award above any category maximum.
Return ONLY valid JSON with NO markdown fences:
{
  "selfIntro": {
    "grammar": 0, // 0 to 3 (allow 0.5 increments)
    "vocabulary": 0, // 0 to 2
    "relevance": 0, // 0 to 2 (covers educational background, teaching experience, subject specialization, methods, communication, strengths, reasons for joining Birhan Tutors)
    "clarity": 0, // 0 to 2
    "spelling": 0, // 0 to 1
    "feedback": "2 sentence assessment"
  },
  "writing": {
    "grammar": 0, // 0 to 3
    "vocabulary": 0, // 0 to 2
    "organization": 0, // 0 to 2
    "relevance": 0, // 0 to 2
    "spelling": 0, // 0 to 1
    "feedback": "2 sentence assessment"
  },
  "grammarAssessment": "concise summary of grammar command",
  "vocabularyAssessment": "concise summary of vocabulary range",
  "strengths": ["up to 3 concrete strengths"],
  "weaknesses": ["up to 3 concrete areas to improve"],
  "recommendations": ["up to 3 actionable study/teaching recommendations"],
  "overallExplanation": "2-3 sentence explanation of the awarded marks"
}
If an answer is blank or trivially short (under 10 words), score 0 for that section. Apply the same consistent standard for every applicant.

SECTION A (SELF-INTRODUCTION, target >= 7 lines / ~90 words):
"""${selfIntro || '(empty)'}"""

SECTION D (WRITING on "${vault.writingTopic}", target >= 5 lines / ~60 words):
"""${writing || '(empty)'}"""`;

      try {
        const rawEval = await runGeminiText(apiKey, evalPrompt);
        const parsed = extractJsonObject(rawEval);
        if (!parsed || !parsed.selfIntro || !parsed.writing) {
          throw new Error('Malformed AI evaluation JSON');
        }
        const siG = clampNum(parsed.selfIntro.grammar, 0, 3);
        const siV = clampNum(parsed.selfIntro.vocabulary, 0, 2);
        const siR = clampNum(parsed.selfIntro.relevance, 0, 2);
        const siC = clampNum(parsed.selfIntro.clarity, 0, 2);
        const siS = clampNum(parsed.selfIntro.spelling, 0, 1);
        selfIntroRubric = {
          grammar: siG,
          vocabulary: siV,
          relevance: siR,
          clarityOrOrganization: siC,
          spelling: siS,
          total: clampNum(siG + siV + siR + siC + siS, 0, 10),
          feedback: cleanStr(parsed.selfIntro.feedback, 400),
        };

        const wG = clampNum(parsed.writing.grammar, 0, 3);
        const wV = clampNum(parsed.writing.vocabulary, 0, 2);
        const wO = clampNum(parsed.writing.organization, 0, 2);
        const wR = clampNum(parsed.writing.relevance, 0, 2);
        const wS = clampNum(parsed.writing.spelling, 0, 1);
        writingRubric = {
          grammar: wG,
          vocabulary: wV,
          relevance: wR,
          clarityOrOrganization: wO,
          spelling: wS,
          total: clampNum(wG + wV + wO + wR + wS, 0, 10),
          feedback: cleanStr(parsed.writing.feedback, 400),
        };

        grammarAssessment = cleanStr(parsed.grammarAssessment, 600) || grammarAssessment;
        vocabularyAssessment = cleanStr(parsed.vocabularyAssessment, 600) || vocabularyAssessment;
        strengths = Array.isArray(parsed.strengths) ? parsed.strengths.map((s) => cleanStr(s, 200)).filter(Boolean).slice(0, 5) : [];
        weaknesses = Array.isArray(parsed.weaknesses) ? parsed.weaknesses.map((s) => cleanStr(s, 200)).filter(Boolean).slice(0, 5) : [];
        recommendations = Array.isArray(parsed.recommendations) ? parsed.recommendations.map((s) => cleanStr(s, 220)).filter(Boolean).slice(0, 5) : [];
        overallExplanation = cleanStr(parsed.overallExplanation, 800);
      } catch (err) {
        console.error('Exam AI evaluation failed:', err);
        aiEvaluationStatus = 'pending_review';
        aiErrorReason = 'AI evaluation could not complete automatically. Written sections are marked pending manual review (not scored zero).';
        overallExplanation = aiErrorReason;
      }
    }

    const selfIntroScore = aiEvaluationStatus === 'completed' ? clampNum(selfIntroRubric.total, 0, 10) : 0;
    const writingScore = aiEvaluationStatus === 'completed' ? clampNum(writingRubric.total, 0, 10) : 0;
    const totalScore = clampNum(
      selfIntroScore + grammarScore + readingScore + writingScore + listeningScore,
      0,
      100
    );
    const pendingManual = aiEvaluationStatus === 'pending_review' || listeningStatus === 'pending_review';
    const classification = pendingManual ? 'Manual Review' : classifyScore(totalScore, body.thresholds);
    const aiRecommendation = defaultRecommendation(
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
      sendExamTelegramAlert(alertSummary),
      sendExamEmailAlert(alertSummary),
    ]);

    return jsonResponse(200, {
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
  }

  // ===== 4. ADMIN-ONLY REVEAL (ANSWER KEY + LISTENING TRANSCRIPT) =====
  if (rawPath === '/admin-reveal') {
    const isSuperAdmin = caller.email === ADMIN_EMAIL && caller.emailVerified;
    if (!isSuperAdmin) {
      return jsonResponse(403, { error: 'Only verified administrators can reveal answer keys and listening transcripts.' });
    }
    const vault = unsealVault(body.sealedVault);
    if (!vault || !vault.answerKey) {
      return jsonResponse(400, { error: 'Could not decrypt examination vault.' });
    }
    return jsonResponse(200, {
      ok: true,
      answerKey: vault.answerKey,
      listeningTranscript: vault.listeningTranscript || '',
    });
  }

  return jsonResponse(404, { error: 'Unknown exam endpoint.' });
}
