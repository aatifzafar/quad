import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { isGeminiConfigured } from './geminiClient.js';
import { runOrchestratedInvestigation } from './orchestrator.js';
import { validateInvestigateInput } from './validation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '..', 'dist');

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );

  app.use(express.json({ limit: '6mb' }));

  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', process.env.CORS_ORIGIN || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded. Please wait a minute and retry.' },
  });
  app.use('/api', limiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      gemini: Boolean(process.env.GEMINI_API_KEY),
      ok: true,
      service: 'operation-zero',
      geminiConfigured: isGeminiConfigured(),
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/investigate', async (req, res) => {
    const validation = validateInvestigateInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const report = await runOrchestratedInvestigation(req.body);
      return res.json(report);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Investigation failed.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/investigate/stream', async (req, res) => {
    const validation = validateInvestigateInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const report = await runOrchestratedInvestigation(req.body, (timeline) => {
        sendEvent('timeline', timeline);
      });
      sendEvent('report', report);
      res.end();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Investigation failed.';
      sendEvent('error', { error: message });
      res.end();
    }
  });

  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Uploaded evidence exceeds 4 MB size limit.' });
    }
    return res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
