// Netlify Serverless Function for server-side Telegram admin alerts (/api/notify/telegram*)
// Configure TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_CHAT_ID in Netlify Site Settings -> Environment Variables.
// Never expose Telegram secrets in frontend VITE_* variables.

const ADMIN_EMAIL = 'nbrete2013@gmail.com';
const ALLOWED_EVENTS = new Set([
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

const DEDUPE_CACHE = new Map();
function isDuplicateEvent(key) {
  if (!key) return false;
  const now = Date.now();
  if (DEDUPE_CACHE.size > 400) {
    for (const [k, exp] of DEDUPE_CACHE.entries()) {
      if (exp <= now) DEDUPE_CACHE.delete(k);
    }
  }
  const existing = DEDUPE_CACHE.get(key);
  if (existing && existing > now) return true;
  DEDUPE_CACHE.set(key, now + 5 * 60 * 1000);
  return false;
}

async function isEventEnabled(eventType, bearerToken) {
  if (eventType === 'test' || !bearerToken) return true;
  const projectId = (process.env.VITE_FIREBASE_PROJECT_ID || 'analytical-alcove-3bpf3').trim();
  const dbId = (process.env.VITE_FIREBASE_DATABASE_ID || 'ai-studio-90259f8e-e54f-42a3-a4b8-2cb34a5e3b52').trim();
  try {
    const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/agencySettings/config`;
    const cfgRes = await fetch(restUrl, {
      headers: { Authorization: `Bearer ${bearerToken}` },
      signal: AbortSignal.timeout(3000),
    });
    if (!cfgRes.ok) return true;
    const cfgJson = await cfgRes.json();
    const enabled = cfgJson?.fields?.telegramAlertsEnabled?.booleanValue;
    if (enabled === false) return false;
    const eventVal = cfgJson?.fields?.telegramNotificationPrefs?.mapValue?.fields?.[eventType]?.booleanValue;
    if (eventVal === false) return false;
    return true;
  } catch {
    return true;
  }
}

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

function escapeHtml(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatPositiveNum(val) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return '0';
  return String(Math.round(Math.min(n, 1_000_000)));
}

function buildAlertMessage(eventType, payload, actorEmail) {
  const d = payload && typeof payload === 'object' ? payload : {};
  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const lines = [];

  if (eventType === 'parent_request') {
    lines.push('<b>New Parent Tutor Request</b>');
    lines.push(`Grade: ${escapeHtml(cleanStr(d.gradeLevel, 24) || 'Not specified')}`);
    lines.push(`Subjects: ${escapeHtml(cleanStr(d.subjects, 140) || 'Not specified')}`);
    lines.push(`Location: ${escapeHtml(cleanStr(d.city, 60) || 'Ethiopia')}${d.subCity ? ` — ${escapeHtml(cleanStr(d.subCity, 60))}` : ''}`);
    lines.push(`Mode: ${d.tutoringMethod === 'online' ? 'Online 1-to-1 (0% fee)' : 'Home-to-Home'}`);
    const min = formatPositiveNum(d.budgetMin);
    const max = formatPositiveNum(d.budgetMax);
    if (Number(max) > 0) lines.push(`Budget: ${min}–${max} ETB/hr`);
  } else if (eventType === 'tutor_application') {
    lines.push('<b>New Tutor Application</b>');
    lines.push(`Subjects: ${escapeHtml(cleanStr(d.subjects, 140) || 'Not specified')}`);
    lines.push(`City: ${escapeHtml(cleanStr(d.city, 60) || 'Ethiopia')}`);
    lines.push(`Mode: ${escapeHtml(cleanStr(d.tutoringMode, 20) || 'both')}`);
    lines.push(`Experience: ${formatPositiveNum(d.experienceYears)} yrs`);
    lines.push(`Grades covered: ${formatPositiveNum(d.gradesCount)}`);
  } else if (eventType === 'receipt_uploaded') {
    lines.push('<b>Telebirr Receipt Uploaded (Manual Review)</b>');
    lines.push(`Role: ${d.payerRole === 'tutor' ? 'Tutor' : 'Parent'}`);
    lines.push(`Amount: ${formatPositiveNum(d.amountPaidEtb)} ETB (expected ${formatPositiveNum(d.expectedAmountEtb)} ETB)`);
    if (d.assignmentRef) lines.push(`Assignment: ${escapeHtml(cleanStr(d.assignmentRef, 40))}`);
    if (d.refHint) lines.push(`Ref hint: ${escapeHtml(cleanStr(d.refHint, 16))}`);
    lines.push('Open Admin → Receipt Verification to review the screenshot.');
  } else if (eventType === 'match_proposed') {
    lines.push(d.isTrial ? '<b>New Trial Lesson Proposal</b>' : '<b>New Match Proposal</b>');
    lines.push(`Grade: ${escapeHtml(cleanStr(d.gradeLevel, 24) || 'Not specified')}`);
    lines.push(`Rate: ${formatPositiveNum(d.agreedHourlyRate)} ETB/hr`);
    lines.push(`Proposed by: ${escapeHtml(cleanStr(d.proposedByRole, 20) || 'member')}`);
  } else if (eventType === 'complaint_submitted') {
    lines.push('<b>New Complaint / Replacement Request</b>');
    lines.push(`Role: ${escapeHtml(cleanStr(d.reporterRole, 20) || 'member')}`);
    lines.push(`Category: ${escapeHtml(cleanStr(d.category, 40) || 'general')}`);
    lines.push(`Subject: ${escapeHtml(cleanStr(d.subject, 120) || 'Request submitted')}`);
  } else if (eventType === 'same_location_match') {
    lines.push('<b>Same-Location (Village) Match Found!</b>');
    lines.push(`Trigger: ${escapeHtml(cleanStr(d.trigger, 60) || 'New registration')}`);
    const loc = cleanStr(d.village, 80);
    lines.push(`Location: ${escapeHtml(cleanStr(d.city, 60) || 'Ethiopia')}${loc ? ` — ${escapeHtml(loc)}` : ''}`);
    lines.push(`Matching ${d.trigger === 'New Tutor Application' ? 'parent request(s)' : 'tutor(s)'}: ${formatPositiveNum(d.matchCount)}`);
    const shared = cleanStr(d.sharedSubjects, 140);
    if (shared) lines.push(`Shared subjects: ${escapeHtml(shared)}`);
    const grade = cleanStr(d.gradeLevel, 24);
    if (grade) lines.push(`Grade: ${escapeHtml(grade)}`);
    lines.push('Open Admin → Applications / Assign Tutor to review and connect them.');
  } else if (eventType === 'exam_submitted') {
    lines.push('<b>Birhan Tutors – New Examination Result</b>');
    lines.push(`Teacher: ${escapeHtml(cleanStr(d.teacherName, 100) || 'Applicant')}`);
    lines.push(`Teacher ID: ${escapeHtml(cleanStr(d.tutorId, 60) || '-')}`);
    lines.push(`Subject: ${escapeHtml(cleanStr(d.subject, 120) || '-')}`);
    lines.push(`Location: ${escapeHtml(cleanStr(d.location, 100) || '-')}`);
    lines.push(`Self-Introduction: ${formatPositiveNum(d.selfIntroScore)}/10`);
    lines.push(`Grammar: ${formatPositiveNum(d.grammarScore)}/30`);
    lines.push(`Reading: ${formatPositiveNum(d.readingScore)}/20`);
    lines.push(`Writing: ${formatPositiveNum(d.writingScore)}/10`);
    lines.push(`Listening: ${formatPositiveNum(d.listeningScore)}/30`);
    lines.push(`<b>Total Score: ${formatPositiveNum(d.totalScore)}/100</b>`);
    lines.push(`Performance: ${escapeHtml(cleanStr(d.classification, 32) || 'Manual Review')}`);
    lines.push(`Recommendation: ${escapeHtml(cleanStr(d.aiRecommendation, 160) || 'Admin review required')}`);
    lines.push('Open Admin → English Entrance Examination to review answers and decide.');
  } else if (eventType === 'learner_feedback') {
    lines.push('<b>New Learner Feedback Submitted</b>');
    lines.push(`Category: ${escapeHtml(cleanStr(d.category, 40) || 'suggestion')}`);
    if (d.gradeLevel) lines.push(`Grade: ${escapeHtml(cleanStr(d.gradeLevel, 24))}`);
    lines.push(`Rating: ${formatPositiveNum(d.rating)}/5`);
    lines.push('Open Admin → Feedback to read and respond.');
  } else if (eventType === 'subscription_payment') {
    lines.push('<b>Online Subscription Receipt Uploaded (Manual Review)</b>');
    lines.push(`Amount: ${formatPositiveNum(d.amountPaidEtb)} ETB (expected ${formatPositiveNum(d.expectedAmountEtb)} ETB)`);
    if (d.refHint) lines.push(`Ref hint: ${escapeHtml(cleanStr(d.refHint, 16))}`);
    if (d.duplicateRefWarning) lines.push('<b>Warning:</b> Possible duplicate transaction reference.');
    lines.push('Open Admin → Pending Payments to verify the Telebirr screenshot.');
  } else if (eventType === 'trial_completed') {
    lines.push('<b>Online Tutoring 3-Day Free Trial Ended</b>');
    lines.push(`Role: ${escapeHtml(cleanStr(d.role, 20) || 'learner')}`);
    lines.push('User prompted to submit 50 ETB manual Telebirr payment to continue.');
  } else if (eventType === 'online_tutoring_request') {
    lines.push('<b>New Online Tutoring Request</b>');
    lines.push(`Grade: ${escapeHtml(cleanStr(d.gradeLevel, 24) || 'Not specified')}`);
    lines.push(`Subject: ${escapeHtml(cleanStr(d.subject, 80) || 'General')}`);
  } else if (eventType === 'referral_registered') {
    lines.push('<b>New Referral Registration</b>');
    lines.push(`Code: ${escapeHtml(cleanStr(d.referralCode, 24) || 'REF')}`);
    lines.push('Open Admin → Referrals to monitor activity.');
  } else if (eventType === 'request_decision') {
    lines.push(`<b>Home Tutoring Request ${d.approved ? 'Approved' : 'Closed / Rejected'}</b>`);
    lines.push(`Grade: ${escapeHtml(cleanStr(d.gradeLevel, 24) || 'Not specified')}`);
    lines.push(`Subjects: ${escapeHtml(cleanStr(d.subjects, 140) || 'Not specified')}`);
    lines.push(`City: ${escapeHtml(cleanStr(d.city, 60) || 'Ethiopia')}`);
    lines.push(`Updated by: ${escapeHtml(cleanStr(d.actorRole, 40) || 'admin')}`);
  } else if (eventType === 'tutor_assigned') {
    lines.push('<b>Tutor Assigned to Family</b>');
    lines.push(`Assignment Ref: ${escapeHtml(cleanStr(d.assignmentRef, 40) || 'Pending')}`);
    lines.push(`Grade: ${escapeHtml(cleanStr(d.gradeLevel, 24) || 'Not specified')}`);
    lines.push(`City: ${escapeHtml(cleanStr(d.city, 60) || 'Ethiopia')}`);
    lines.push(`Rate: ${formatPositiveNum(d.agreedHourlyRate)} ETB/hr`);
  } else if (eventType === 'tutor_assignment_response') {
    lines.push(`<b>Tutor ${d.accepted ? 'Accepted' : 'Declined'} Assignment</b>`);
    lines.push(`Assignment Ref: ${escapeHtml(cleanStr(d.assignmentRef, 40) || 'Pending')}`);
    lines.push(`Grade: ${escapeHtml(cleanStr(d.gradeLevel, 24) || 'Not specified')}`);
    lines.push(`Mode: ${d.tutoringMethod === 'online' ? 'Online 1-to-1' : 'Home-to-Home'}`);
  } else if (eventType === 'attendance_updated') {
    lines.push('<b>Lesson Attendance Updated</b>');
    lines.push(`Status: ${escapeHtml(cleanStr(d.attendanceStatus, 24) || 'present')}`);
    lines.push(`Grade: ${escapeHtml(cleanStr(d.gradeLevel, 24) || 'Not specified')}`);
    lines.push(`Hours: ${escapeHtml(String(Number(d.hours) || 0))}`);
    lines.push(`Confirmed by parent: ${d.parentConfirmed ? 'Yes' : 'Pending'}`);
  } else if (eventType === 'progress_report') {
    lines.push('<b>New Student Progress Report Submitted</b>');
    lines.push(`Grade: ${escapeHtml(cleanStr(d.gradeLevel, 24) || 'Not specified')}`);
    lines.push(`Homework status: ${escapeHtml(cleanStr(d.homeworkStatus, 24) || 'none')}`);
    if (d.subjectCount) lines.push(`Subjects recorded: ${formatPositiveNum(d.subjectCount)}`);
    if (d.averageScore !== undefined) lines.push(`Average score: ${formatPositiveNum(d.averageScore)}/100`);
  } else if (eventType === 'feedback_submitted') {
    lines.push('<b>New Home Tutoring Feedback / Review</b>');
    lines.push(`Role: ${escapeHtml(cleanStr(d.reporterRole, 20) || 'parent')}`);
    if (d.rating) lines.push(`Rating: ${formatPositiveNum(d.rating)}/5`);
    if (d.gradeLevel) lines.push(`Grade: ${escapeHtml(cleanStr(d.gradeLevel, 24))}`);
  } else if (eventType === 'admin_created') {
    lines.push('<b>New Administrator Account Created</b>');
    lines.push(`Role: ${escapeHtml(cleanStr(d.role, 40) || 'admin')}`);
    lines.push(`Permissions enabled: ${formatPositiveNum(d.permissionsCount)}`);
    lines.push(`Created by: ${escapeHtml(cleanStr(actorEmail, 100) || 'Super Admin')}`);
  } else if (eventType === 'admin_activity') {
    lines.push('<b>Important Administrative Activity</b>');
    lines.push(`Action: ${escapeHtml(cleanStr(d.action, 60) || 'settings_updated')}`);
    lines.push(`Area: ${escapeHtml(cleanStr(d.area, 60) || 'governance')}`);
    lines.push(`By: ${escapeHtml(cleanStr(actorEmail, 100) || 'admin')}`);
  } else if (eventType === 'test') {
    lines.push('<b>Birhan Tutors — Telegram Test Alert</b>');
    lines.push(`Server-side alerts are connected and verified.`);
    lines.push(`Triggered by: ${escapeHtml(cleanStr(actorEmail, 100) || 'Super Admin')}`);
  } else {
    return null;
  }

  lines.push('');
  lines.push(`<i>Privacy note: Children names, exact residential addresses, Fayda IDs, CVs, phone numbers, and receipt images are never sent to Telegram.</i>`);
  lines.push(`<i>${escapeHtml(timestamp)}</i>`);
  return lines.join('\n');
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

export async function handler(event) {
  const rawPath = (event.path || '')
    .replace(/^\/\.netlify\/functions\/telegram-notify/, '')
    .replace(/^\/api\/notify\/telegram/, '')
    .replace(/^\/api\/notify/, '');
  const method = (event.httpMethod || 'GET').toUpperCase();

  const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_ADMIN_CHAT_ID || '').trim();
  const hasToken = botToken.length > 10;
  const hasChatId = /^-?\d{5,20}$/.test(chatId) || /^@[a-zA-Z0-9_]{5,64}$/.test(chatId);

  const authHeader = event.headers?.authorization || event.headers?.Authorization || '';
  const caller = await verifyFirebaseToken(authHeader);
  if (!caller) {
    return jsonResponse(401, { error: 'Please sign in with Google first.' });
  }

  const isSuperAdmin = caller.email === ADMIN_EMAIL && caller.emailVerified;

  if (method === 'GET' && (rawPath === '/status' || rawPath === '/status/')) {
    if (!isSuperAdmin) {
      return jsonResponse(403, { error: 'Only the verified Super Admin can view alert status.' });
    }
    return jsonResponse(200, {
      configured: hasToken && hasChatId,
      hasToken,
      hasChatId,
    });
  }

  if (method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' });
  }

  let body = {};
  if (event.body) {
    try {
      body = JSON.parse(event.body);
    } catch {
      return jsonResponse(400, { error: 'Invalid JSON body.' });
    }
  }

  const eventType = cleanStr(body.eventType, 32);
  if (!ALLOWED_EVENTS.has(eventType)) {
    return jsonResponse(400, { error: 'Unsupported Telegram alert event type.' });
  }

  if (eventType === 'test' && !isSuperAdmin) {
    return jsonResponse(403, { error: 'Only the verified Super Admin can send a test alert.' });
  }

  const dedupeKey = cleanStr(body.dedupeKey, 120);
  if (eventType !== 'test' && dedupeKey && isDuplicateEvent(`${eventType}:${caller.uid}:${dedupeKey}`)) {
    return jsonResponse(200, { ok: true, skipped: true, duplicate: true });
  }

  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const enabled = await isEventEnabled(eventType, idToken);
  if (!enabled) {
    return jsonResponse(200, { ok: true, skipped: true, disabledBySetting: true });
  }

  if (!hasToken || !hasChatId) {
    return jsonResponse(503, {
      ok: false,
      configured: false,
      error: 'Telegram alerts are not configured yet (set TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_CHAT_ID on server).',
    });
  }

  const messageHtml = buildAlertMessage(eventType, body.summary, caller.email);
  if (!messageHtml) {
    return jsonResponse(400, { error: 'Could not format alert message.' });
  }

  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: messageHtml,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(7000),
    });
    const tgData = await tgRes.json().catch(() => ({}));
    if (!tgRes.ok || !tgData.ok) {
      return jsonResponse(502, {
        ok: false,
        configured: true,
        error: 'Telegram rejected the alert. Verify bot token, chat ID, and that the bot was started or added as channel admin.',
      });
    }
    return jsonResponse(200, { ok: true, configured: true });
  } catch {
    return jsonResponse(502, {
      ok: false,
      configured: true,
      error: 'Could not reach Telegram right now.',
    });
  }
}
