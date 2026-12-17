import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const CLIENT_ENTRY = 'views/entry-client.jsx';

let prodAssetsCache = null;

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Escape characters that can prematurely terminate an inline <script> tag.
function serializeInitialState(state) {
  return JSON.stringify(state)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

async function loadProdAssets() {
  if (prodAssetsCache) {
    return prodAssetsCache;
  }

  const manifestPath = path.join(ROOT_DIR, 'dist/client/.vite/manifest.json');
  const serverEntryPath = path.join(ROOT_DIR, 'dist/server/entry-server.js');

  let manifestRaw;
  try {
    manifestRaw = await fs.readFile(manifestPath, 'utf8');
  } catch {
    throw new Error(
      'Production client build not found. Run "npm run build" first, or use "npm run dev" for development.'
    );
  }

  const manifest = JSON.parse(manifestRaw);
  const clientChunk = manifest[CLIENT_ENTRY];
  if (!clientChunk) {
    throw new Error(`Client entry "${CLIENT_ENTRY}" missing from Vite manifest.`);
  }

  const { render } = await import(pathToFileURL(serverEntryPath).href);
  prodAssetsCache = {
    render,
    cssFiles: clientChunk.css ?? [],
    jsFile: clientChunk.file,
  };
  return prodAssetsCache;
}

function buildHtmlDocument({ title, headLinks, appHtml, initialState, scriptSrc }) {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    ${headLinks}
  </head>
  <body>
    <div id="root">${appHtml}</div>
    <script>window.__INITIAL_STATE__ = ${serializeInitialState(initialState)};</script>
    <script type="module" src="${scriptSrc}"></script>
  </body>
</html>`;
}

/**
 * Renders a React page component on the server and sends the hydrated HTML response.
 * Called by Express MVC controllers with the page key and initial props.
 */
export async function renderView(req, res, page, pageProps = {}) {
  const { vite, isProduction } = req.app.locals;
  const title = pageProps.title ?? 'Textpress';
  const initialState = { page, pageProps };

  if (isProduction) {
    const { render, cssFiles, jsFile } = await loadProdAssets();
    const appHtml = render(page, pageProps);
    const headLinks = cssFiles
      .map((file) => `<link rel="stylesheet" href="/${file}" />`)
      .join('\n    ');
    const html = buildHtmlDocument({
      title,
      headLinks,
      appHtml,
      initialState,
      scriptSrc: `/${jsFile}`,
    });

    res.status(200).type('html').send(html);
    return;
  }

  if (!vite) {
    throw new Error('Vite dev server is not attached to app.locals.vite.');
  }

  try {
    const { render } = await vite.ssrLoadModule('/views/entry-server.jsx');
    const appHtml = render(page, pageProps);
    const rawHtml = buildHtmlDocument({
      title,
      headLinks: '<link rel="stylesheet" href="/views/styles/app.css" />',
      appHtml,
      initialState,
      scriptSrc: '/views/entry-client.jsx',
    });

    const html = await vite.transformIndexHtml(req.originalUrl, rawHtml);
    res.status(200).type('html').send(html);
  } catch (err) {
    vite.ssrFixStacktrace(err);
    throw err;
  }
}
