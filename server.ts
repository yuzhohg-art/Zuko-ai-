import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { closeDb, getDb } from './server/db.ts';
import { resolveClientScope, securityHeaders, verifySameOrigin } from './server/security.ts';
import { aiRouter } from './server/routes/aiRoutes.ts';
import { dataRouter } from './server/routes/dataRoutes.ts';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

// Initialize SQLite schema on boot
getDb();

app.set('trust proxy', 1);
app.use(securityHeaders);
app.use(express.json({ limit: '28mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'zuko-ai', storage: 'sqlite' });
});

// Origin protection + anonymous client scope on all API routes (no login required)
app.use('/api', verifySameOrigin, resolveClientScope);

// Organized backend routers
app.use('/api/zuko', aiRouter);
app.use('/api', dataRouter);

// API 404 handler
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Global sanitized Express error handler (handles malformed JSON, oversized bodies, etc.)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const e = err as { type?: string; status?: number; statusCode?: number; message?: string };
  if (e?.type === 'entity.too.large' || e?.status === 413) {
    res.status(413).json({ error: 'Upload is too large. Please use fewer or smaller screenshots.' });
    return;
  }
  if (e?.type === 'entity.parse.failed' || e instanceof SyntaxError) {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  const status = Number(e?.statusCode || e?.status || 500);
  console.error('[ZUKO Server Error]', status, String(e?.message || err).slice(0, 200));
  res.status(status >= 400 && status < 600 ? status : 500).json({
    error: 'Unexpected server error. Please try again.',
  });
});

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          maxAge: '7d',
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('.html')) {
              res.setHeader('Cache-Control', 'no-cache');
            } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            }
          },
        })
      );
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZUKO AI server listening on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    server.close(() => {
      closeDb();
      process.exit(0);
    });
    setTimeout(() => {
      closeDb();
      process.exit(1);
    }, 5000).unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start ZUKO AI server:', err);
  closeDb();
  process.exit(1);
});
