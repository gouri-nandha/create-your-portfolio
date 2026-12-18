import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { rateLimit } from 'express-rate-limit';
import { parseResumeWithGemini, assistWithGemini, lastGeminiError } from './services/gemini.js';
import { analyzeQualityMock } from './services/mockAi.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Restrictive CORS: only allow the production frontend and local dev origins.
// Override/extend via CORS_ORIGINS env var (comma-separated list).
const DEFAULT_ALLOWED_ORIGINS = [
  'https://create-your-ai-portfolio.netlify.app',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:4173',
];
const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);
const corsAllowlist = allowedOrigins.length > 0 ? allowedOrigins : DEFAULT_ALLOWED_ORIGINS;

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no Origin header (curl, server-to-server, same-origin)
    if (!origin || corsAllowlist.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    }
  },
}));
app.use(express.json({ limit: '1mb' }));

// Rate limit AI endpoints: 30 requests per 15 minutes per IP.
// Generous for real usage, blocks scripted quota abuse.
const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: 'Too many AI requests. Please wait a few minutes and try again.' }
});
app.use('/api/ai/parse-resume', aiLimiter);
app.use('/api/ai/assist', aiLimiter);
app.use('/api/ai/improve-projects', aiLimiter);

// Return a clean 403 for CORS rejections instead of Express's default 500
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err && err.message && err.message.includes('not allowed by CORS')) {
    return res.status(403).json({ error: 'Origin not allowed' });
  }
  console.error('Unhandled API error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'PortfolioAI Backend',
    geminiConfigured: !!process.env.GEMINI_API_KEY,
    timestamp: new Date().toISOString()
  });
});

// AI diagnostics — reports configuration state and last Gemini error.
// Never exposes the API key itself.
app.get('/api/ai/status', (req, res) => {
  res.json({
    geminiConfigured: !!process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
    lastError: lastGeminiError
  });
});

// Resume Parsing Endpoint
app.post('/api/ai/parse-resume', async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text content is required' });
    }
    if (text.length > 100_000) {
      return res.status(413).json({ error: 'Resume text too large (max 100,000 characters)' });
    }

    const result = await parseResumeWithGemini(text);
    res.json({
      success: true,
      data: result.data,
      meta: { aiSource: result.aiSource }
    });
  } catch (err: any) {
    console.error('Error in /api/ai/parse-resume:', err);
    res.status(500).json({
      success: false,
      error: 'Failed to process resume with AI. Fallback applied.',
      details: err.message
    });
  }
});

// In-place AI Assistant Endpoint
app.post('/api/ai/assist', async (req, res) => {
  try {
    const { action, text } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text content is required' });
    }
    if (text.length > 20_000) {
      return res.status(413).json({ error: 'Text too large (max 20,000 characters)' });
    }

    const result = await assistWithGemini(action || 'improve', text);
    res.json({
      success: true,
      improved: result.data,
      meta: { aiSource: result.aiSource }
    });
  } catch (err: any) {
    console.error('Error in /api/ai/assist:', err);
    res.status(500).json({
      success: false,
      error: 'AI assist failed',
      details: err.message
    });
  }
});

// Quality Check Endpoint
app.post('/api/ai/quality-check', (req, res) => {
  try {
    const { portfolioData } = req.body;
    if (!portfolioData) {
      return res.status(400).json({ error: 'portfolioData is required' });
    }

    const result = analyzeQualityMock(portfolioData);
    res.json({
      success: true,
      ...result
    });
  } catch (err: any) {
    console.error('Error in /api/ai/quality-check:', err);
    res.status(500).json({ error: 'Failed to evaluate portfolio quality' });
  }
});

// AI Project Description Improver (e.g. from GitHub import)
app.post('/api/ai/improve-projects', async (req, res) => {
  try {
    const { projects } = req.body;
    if (!Array.isArray(projects)) {
      return res.status(400).json({ error: 'projects must be an array' });
    }

    const enhanced = await Promise.all(
      projects.map(async (p) => {
        const desc = p.description || `${p.title} open source project.`;
        const result = await assistWithGemini('engaging', desc);
        return {
          ...p,
          description: result.data
        };
      })
    );

    res.json({
      success: true,
      projects: enhanced
    });
  } catch (err: any) {
    console.error('Error in /api/ai/improve-projects:', err);
    res.json({ success: true, projects: req.body.projects });
  }
});

app.listen(PORT, () => {
  console.log(`[PortfolioAI Backend] Server running on http://localhost:${PORT}`);
});
