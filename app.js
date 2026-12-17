import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import homeRoutes from './routes/homeRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Configure EJS as the server-side View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Serve static stylesheets and self-hosted fonts
app.use(express.static(path.join(__dirname, 'public')));
app.use(
  '/fonts/bricolage-grotesque',
  express.static(path.join(__dirname, 'node_modules/@fontsource-variable/bricolage-grotesque'))
);
app.use(
  '/fonts/instrument-sans',
  express.static(path.join(__dirname, 'node_modules/@fontsource-variable/instrument-sans'))
);

app.use('/', homeRoutes);

export default app;
