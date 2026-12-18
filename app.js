import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createStatsRecorder } from './models/statsModel.js';
import apiRoutes from './routes/apiRoutes.js';
import homeRoutes from './routes/homeRoutes.js';
import { createWorkerRunner, parseWorkerCount } from './workers/workerRunner.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Creates and configures the Express MVC application.
 * In development, attaches Vite in middleware mode for SSR and HMR.
 * In production, serves the prebuilt client bundle from dist/client.
 */
export async function createApp({
  isProduction = process.env.NODE_ENV === 'production' || process.argv.includes('--prod'),
  httpServer = null,
  workerCount,
  workerTimeoutMs,
  workerScriptPath,
  statsRecorder,
} = {}) {
  const maxWorkers =
    workerCount !== undefined
      ? parseWorkerCount(String(workerCount))
      : parseWorkerCount(process.env.WORKER_COUNT);
  const workerRunner = createWorkerRunner({
    maxWorkers,
    timeoutMs: workerTimeoutMs,
    workerScriptPath,
  });

  const app = express();
  let vite = null;

  app.locals.workerRunner = workerRunner;
  app.locals.statsRecorder = statsRecorder ?? createStatsRecorder();
  app.use('/api', apiRoutes);

  if (isProduction) {
    app.use(express.static(path.join(__dirname, 'dist/client'), { index: false }));
  } else {
    const { createServer: createViteServer } = await import('vite');
    vite = await createViteServer({
      configLoader: 'native',
      server: {
        middlewareMode: true,
        hmr: httpServer ? { server: httpServer } : false,
      },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  }

  app.locals.vite = vite;
  app.locals.isProduction = isProduction;

  app.use('/', homeRoutes);

  return app;
}
