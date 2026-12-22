// Netlify Serverless Function mirror for /api/learning/* endpoints
// Configure OPENAI_API_KEY, GEMINI_API_KEY, and YOUTUBE_API_KEY in Netlify Site Settings -> Environment Variables.
// Never expose API keys in frontend VITE_* variables.

const ALLOWED_GEMINI = new Set(['gemini-helium', 'gemini-3.5-flash-lite']);
const ALLOWED_OPENAI = new Set(['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1-nano']);

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  };
}

function cleanStr(val, maxLen) {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function extractYouTubeId(raw) {
  const trimmed = cleanStr(raw, 300);
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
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
  } catch {
    return null;
  }
  return null;
}

export async function handler(event) {
  const rawPath = (event.path || '').replace(/^\/\.netlify\/functions\/learning-api/, '').replace(/^\/api\/learning/, '');
  const method = (event.httpMethod || 'GET').toUpperCase();

  if (method === 'GET' && (rawPath === '/providers' || rawPath === '/providers/')) {
    return jsonResponse(200, {
      gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
      openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
      youtube: Boolean(process.env.YOUTUBE_API_KEY?.trim()),
      defaultGeminiModel: 'gemini-helium',
      defaultOpenAiModel: 'gpt-4o-mini',
    });
  }

  let body = {};
  if (event.body) {
    try {
      body = JSON.parse(event.body);
    } catch {
      return jsonResponse(400, { error: 'Invalid JSON request body.' });
    }
  }

  // Require Bearer token on protected POST endpoints
  const authHeader = event.headers?.authorization || event.headers?.Authorization || '';
  if (!authHeader.startsWith('Bearer ') || authHeader.slice(7).trim().length < 20) {
    return jsonResponse(401, { error: 'Please sign in with Google to use this feature.' });
  }

  if (method === 'POST' && rawPath.startsWith('/ai-tutor')) {
    const provider = cleanStr(body.provider, 16) === 'openai' ? 'openai' : 'gemini';
    const mode = ['question', 'explain', 'practice', 'feedback'].includes(body.mode) ? body.mode : 'question';
    const language = ['en', 'am', 'om', 'ti'].includes(body.language) ? body.language : 'en';
    const gradeLevel = cleanStr(body.gradeLevel, 24) || 'Grade 8';
    const subject = cleanStr(body.subject, 60) || 'Mathematics';
    const topic = cleanStr(body.topic, 120);
    const message = cleanStr(body.message, 2500);
    const studentAnswer = cleanStr(body.studentAnswer, 2000);
    const reqModel = cleanStr(body.model, 64);

    const langNames = {
      en: 'English',
      am: 'Amharic (አማርኛ)',
      om: 'Afaan Oromo (Oromiffa)',
      ti: 'Tigrigna (ትግርኛ)',
    };
    const systemInstruction = `You are Birhan AI Tutor for Ethiopian students (${gradeLevel}, ${subject}${topic ? `, Topic: ${topic}` : ''}). Respond entirely in ${langNames[language]}. Mode: ${mode}.`;
    const userPrompt =
      mode === 'feedback'
        ? `Question:\n${message}\n\nStudent Answer:\n${studentAnswer}\n\nGive constructive step-by-step feedback.`
        : message || `Generate 5 practice questions for ${gradeLevel} ${subject}${topic ? ` on ${topic}` : ''}.`;

    const startTime = Date.now();
    if (provider === 'openai') {
      const key = process.env.OPENAI_API_KEY?.trim();
      if (!key) return jsonResponse(503, { error: 'Missing OPENAI_API_KEY on Netlify server.' });
      const model = ALLOWED_OPENAI.has(reqModel) ? reqModel : 'gpt-4o-mini';
      const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          messages: [{ role: 'system', content: systemInstruction }, { role: 'user', content: userPrompt }],
          temperature: 0.45,
          max_tokens: 1400,
        }),
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) return jsonResponse(upstream.status, { error: data.error?.message || 'OpenAI error.' });
      return jsonResponse(200, {
        reply: data.choices?.[0]?.message?.content?.trim() || '',
        provider: 'openai',
        model,
        durationMs: Date.now() - startTime,
      });
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (!geminiKey) return jsonResponse(503, { error: 'Missing GEMINI_API_KEY on Netlify server.' });
    const model = ALLOWED_GEMINI.has(reqModel) ? reqModel : 'gemini-helium';
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/interactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
      body: JSON.stringify({
        model,
        input: userPrompt,
        system_instruction: systemInstruction,
        store: false,
      }),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return jsonResponse(upstream.status, { error: data.error?.message || 'Gemini error.' });
    return jsonResponse(200, {
      reply: data.output_text || '',
      provider: 'gemini',
      model,
      durationMs: Date.now() - startTime,
    });
  }

  if (method === 'POST' && rawPath.startsWith('/youtube-meta')) {
    const id = extractYouTubeId(body.url);
    if (!id) return jsonResponse(400, { error: 'Invalid YouTube URL.' });
    const canonicalUrl = `https://www.youtube.com/watch?v=${id}`;
    const ytKey = process.env.YOUTUBE_API_KEY?.trim();
    if (ytKey) {
      const apiRes = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${encodeURIComponent(id)}&key=${encodeURIComponent(ytKey)}`
      );
      if (apiRes.ok) {
        const json = await apiRes.json();
        const item = json.items?.[0];
        if (item?.snippet) {
          return jsonResponse(200, {
            youtubeId: id,
            youtubeUrl: canonicalUrl,
            title: cleanStr(item.snippet.title, 160),
            description: cleanStr(item.snippet.description, 550),
            channelName: cleanStr(item.snippet.channelTitle, 120),
            thumbnailUrl: item.snippet.thumbnails?.high?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
            durationLabel: cleanStr(item.contentDetails?.duration, 30),
            source: 'youtube_data_api',
          });
        }
      }
    }
    const oRes = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`);
    if (!oRes.ok) return jsonResponse(404, { error: 'Could not fetch video metadata.' });
    const oData = await oRes.json();
    return jsonResponse(200, {
      youtubeId: id,
      youtubeUrl: canonicalUrl,
      title: cleanStr(oData.title, 160),
      description: '',
      channelName: cleanStr(oData.author_name, 120),
      thumbnailUrl: oData.thumbnail_url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      durationLabel: '',
      source: 'youtube_oembed',
    });
  }

  if (method === 'POST' && rawPath.startsWith('/generate-assessment')) {
    const language = ['en', 'am', 'om', 'ti'].includes(body.language) ? body.language : 'en';
    const gradeLevel = cleanStr(body.gradeLevel, 24) || 'Grade 8';
    const subject = cleanStr(body.subject, 60) || 'Mathematics';
    const topic = cleanStr(body.topic, 120) || subject;
    const rawCount = Number(body.count);
    const count = Number.isFinite(rawCount) ? Math.max(5, Math.min(10, Math.round(rawCount))) : 5;
    const preferred = cleanStr(body.provider, 16) === 'openai' ? 'openai' : 'gemini';
    const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
    const hasOpenAi = Boolean(process.env.OPENAI_API_KEY?.trim());
    if (!hasGemini && !hasOpenAi) {
      return jsonResponse(503, { error: 'No AI provider key is configured on Netlify.' });
    }
    const provider = preferred === 'openai' ? (hasOpenAi ? 'openai' : 'gemini') : hasGemini ? 'gemini' : 'openai';
    const langNames = {
      en: 'English',
      am: 'Amharic (አማርኛ)',
      om: 'Afaan Oromo (Oromiffa)',
      ti: 'Tigrigna (ትግርኛ)',
    };
    const systemInstruction = `You are an Ethiopian curriculum assessment author (KG 1–Grade 12). Write everything in ${langNames[language]}. Return ONLY a valid JSON array with no markdown fences. Each item must have keys: question (string), options (exactly 4 distinct strings), correctIndex (0..3 integer), explanation (short 1-sentence reason), skillTag (2-4 words).`;
    const prompt = `Create ${count} multiple-choice questions to evaluate understanding for Grade: ${gradeLevel}, Subject: ${subject}, Topic: ${topic}.`;
    const startTime = Date.now();
    let rawText = '';
    let usedModel = '';

    if (provider === 'openai') {
      const key = process.env.OPENAI_API_KEY.trim();
      usedModel = ALLOWED_OPENAI.has(cleanStr(body.model, 64)) ? cleanStr(body.model, 64) : 'gpt-4o-mini';
      const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: usedModel,
          messages: [{ role: 'system', content: systemInstruction }, { role: 'user', content: prompt }],
          temperature: 0.4,
          max_tokens: 2200,
        }),
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) return jsonResponse(upstream.status, { error: data.error?.message || 'OpenAI error.' });
      rawText = data.choices?.[0]?.message?.content?.trim() || '';
    } else {
      const key = process.env.GEMINI_API_KEY.trim();
      usedModel = ALLOWED_GEMINI.has(cleanStr(body.model, 64)) ? cleanStr(body.model, 64) : 'gemini-helium';
      const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          model: usedModel,
          input: prompt,
          system_instruction: systemInstruction,
          store: false,
        }),
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) return jsonResponse(upstream.status, { error: data.error?.message || 'Gemini error.' });
      rawText = data.output_text || '';
    }

    const stripped = rawText.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    const sIdx = stripped.indexOf('[');
    const eIdx = stripped.lastIndexOf(']');
    let parsed = [];
    if (sIdx !== -1 && eIdx > sIdx) {
      try {
        parsed = JSON.parse(stripped.slice(sIdx, eIdx + 1));
      } catch {
        parsed = [];
      }
    }
    const questions = Array.isArray(parsed)
      ? parsed
          .slice(0, count)
          .filter((item) => item && typeof item.question === 'string' && Array.isArray(item.options) && item.options.length === 4)
          .map((item) => ({
            question: cleanStr(item.question, 380),
            options: item.options.map((o) => cleanStr(o, 190)),
            correctIndex: Number.isInteger(Number(item.correctIndex)) && Number(item.correctIndex) >= 0 && Number(item.correctIndex) <= 3 ? Number(item.correctIndex) : 0,
            explanation: cleanStr(item.explanation, 380),
            skillTag: cleanStr(item.skillTag, 55) || 'Core Concept',
          }))
      : [];

    if (questions.length < 3) {
      return jsonResponse(502, { error: 'Could not parse valid assessment questions.' });
    }
    return jsonResponse(200, {
      questions,
      provider,
      model: usedModel,
      durationMs: Date.now() - startTime,
    });
  }

  return jsonResponse(404, { error: 'Unknown learning API endpoint.' });
}
