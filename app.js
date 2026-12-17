import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import apiRoutes from './routes/apiRoutes.js';
import homeRoutes from './routes/homeRoutes.js';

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
} = {}) {
  const app = express();
  let vite = null;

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
