import http from 'node:http';
import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3000;
const httpServer = http.createServer();
const app = await createApp({ httpServer });

httpServer.on('request', app);

httpServer.listen(port, () => {
  const mode = app.locals.isProduction ? 'production' : 'development';
  console.log(`Textpress server running in ${mode} mode at http://localhost:${port}`);
});

async function shutdown() {
  await app.locals.statsRecorder?.disconnect();
  await app.locals.vite?.close();
  httpServer.close(() => process.exit(0));
  httpServer.closeAllConnections?.();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
