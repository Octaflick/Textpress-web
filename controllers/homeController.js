import { renderView } from '../views/renderView.js';

/**
 * Renders the homepage (compress screen view).
 */
export function renderHome(req, res) {
  return renderView(req, res, 'home', {
    title: 'Textpress — Compress files',
    activePage: 'compress',
  });
}

/**
 * Renders the decompress screen view.
 */
export function renderDecompress(req, res) {
  return renderView(req, res, 'decompress', {
    title: 'Textpress — Decompress files',
    activePage: 'decompress',
  });
}

/**
 * Renders the library documentation view.
 */
export function renderDocs(req, res) {
  return renderView(req, res, 'docs', {
    title: 'Textpress — Documentation',
    activePage: 'docs',
  });
}

/**
 * Renders the project info view.
 */
export function renderAbout(req, res) {
  return renderView(req, res, 'about', {
    title: 'Textpress — About',
    activePage: 'about',
  });
}
