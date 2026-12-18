import { GoogleGenerativeAI } from '@google/generative-ai';
import { PortfolioData } from '../types.js';
import { parseResumeTextMock, assistTextMock } from './mockAi.js';

const apiKey = process.env.GEMINI_API_KEY;
// gemini-1.5-flash was retired 2025-09-29. Override via GEMINI_MODEL env var.
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
let genAI: GoogleGenerativeAI | null = null;
export let lastGeminiError: string | null = null;

// 90s default: Render free-tier cold starts plus Gemini latency can exceed 60s.
// Override with GEMINI_TIMEOUT_MS if needed.
const GEMINI_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS) || 90_000;

// Transient Gemini errors (503 high demand, 429 rate limit) get one retry
// before falling back, to reduce silent degradation under load.
// A hard timeout prevents hung upstream calls from tying up requests.
async function generateWithRetry(model: any, prompt: string) {
  const call = () => Promise.race([
    model.generateContent(prompt),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Gemini request timed out after ${GEMINI_TIMEOUT_MS / 1000}s`)), GEMINI_TIMEOUT_MS)
    )
  ]);
  try {
    return await call();
  } catch (firstErr: any) {
    const msg = String(firstErr?.message || firstErr);
    if (/503|429|high demand|rate limit|UNAVAILABLE|RESOURCE_EXHAUSTED/i.test(msg)) {
      console.warn('[Gemini AI] Transient error, retrying once:', msg.slice(0, 200));
      await new Promise(r => setTimeout(r, 2000));
      return await call();
    }
    throw firstErr;
  }
}

if (apiKey && apiKey.trim() !== '') {
  try {
    genAI = new GoogleGenerativeAI(apiKey.trim());
    console.log('[Gemini AI] Initialized successfully with API key.');
  } catch (err) {
    console.warn('[Gemini AI] Failed to initialize GoogleGenerativeAI client:', err);
  }
} else {
  console.log('[Gemini AI] No GEMINI_API_KEY found in environment. Using intelligent Mock AI fallback.');
}

export interface AiResult<T> {
  data: T;
  aiSource: 'gemini' | 'fallback';
}

export async function parseResumeWithGemini(rawText: string): Promise<AiResult<PortfolioData>> {
  if (!genAI) {
    return { data: parseResumeTextMock(rawText), aiSource: 'fallback' };
  }

  const prompt = `
You are an expert resume analyzer and portfolio generator.
Analyze the following extracted text from a candidate's resume/document/profile.
Extract and organize it into STRICT JSON matching this exact structure.
Do NOT invent fake companies, degrees, projects, or certifications if not present.
If certain fields are missing, return empty strings or empty arrays.

The JSON MUST conform to this TypeScript interface:
{
  "personal": {
    "name": "string",
    "headline": "string",
    "email": "string",
    "phone": "string",
    "location": "string",
    "profileImage": "string (leave empty if none)"
  },
  "about": "string (a compelling 2-3 sentence professional summary based on their background)",
  "skills": [
    { "name": "string", "category": "Frontend | Backend | Database | DevOps | Cloud | AI/ML | Mobile | Tools | Other" }
  ],
  "education": [
    {
      "institution": "string",
      "degree": "string",
      "field": "string",
      "startDate": "string",
      "endDate": "string",
      "description": "string"
    }
  ],
  "experience": [
    {
      "company": "string",
      "role": "string",
      "startDate": "string",
      "endDate": "string",
      "description": "string",
      "technologies": ["string"]
    }
  ],
  "projects": [
    {
      "title": "string",
      "description": "string",
      "technologies": ["string"],
      "githubUrl": "string",
      "liveUrl": "string",
      "image": "string"
    }
  ],
  "certifications": [
    {
      "name": "string",
      "issuer": "string",
      "date": "string",
      "url": "string"
    }
  ],
  "achievements": ["string"],
  "research": ["string"],
  "social": {
    "github": "string",
    "linkedin": "string",
    "twitter": "string",
    "website": "string"
  },
  "contact": {
    "email": "string",
    "phone": "string"
  }
}

Return ONLY raw JSON. No markdown code blocks, no backticks, no explanations.

Resume Text:
${rawText}
`;

  try {
    const model = genAI.getGenerativeModel({ model: GEMINI_MODEL });
    const result = await generateWithRetry(model, prompt);
    const response = await result.response;
    let text = response.text().trim();

    // Strip markdown formatting if any
    if (text.startsWith('```json')) {
      text = text.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (text.startsWith('```')) {
      text = text.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    const parsed = JSON.parse(text) as PortfolioData;
    lastGeminiError = null;
    return { data: parsed, aiSource: 'gemini' };
  } catch (error: any) {
    lastGeminiError = error?.message || String(error);
    console.warn(`[Gemini AI] Parsing error or rate limit hit (model: ${GEMINI_MODEL}), using fallback:`, error.message || error);
    return { data: parseResumeTextMock(rawText), aiSource: 'fallback' };
  }
}

export async function assistWithGemini(action: string, text: string): Promise<AiResult<string>> {
  if (!genAI || !text.trim()) {
    return { data: assistTextMock(action, text), aiSource: 'fallback' };
  }

  const prompt = `
You are an expert copywriter and career coach for developers and tech professionals.
Perform the following action on the text: "${action}".
Options:
- "improve": Rewrite to be more polished, clear, impactful, and active.
- "professional": Rewrite using executive, industry-standard professional vocabulary.
- "shorten": Condense into a concise, punchy sentence or two while retaining key achievements.
- "engaging": Make it energetic, captivating, and outcome-oriented.

Original text:
"""${text}"""

Return ONLY the rewritten text. No greetings, quotes, or markdown explanations.
`;

  try {
    const model = genAI.getGenerativeModel({ model: GEMINI_MODEL });
    const result = await generateWithRetry(model, prompt);
    const response = await result.response;
    lastGeminiError = null;
    return { data: response.text().trim().replace(/^"|"$/g, ''), aiSource: 'gemini' };
  } catch (error: any) {
    lastGeminiError = error?.message || String(error);
    console.warn(`[Gemini AI] Assist error (model: ${GEMINI_MODEL}), using fallback:`, error.message || error);
    return { data: assistTextMock(action, text), aiSource: 'fallback' };
  }
}
