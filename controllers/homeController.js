/**
 * Renders the homepage (compress screen view).
 */
export function renderHome(req, res) {
  res.render('pages/home', {
    title: 'Textpress — Compress files',
    activePage: 'compress',
  });
}

/**
 * Renders the decompress screen view.
 */
export function renderDecompress(req, res) {
  res.render('pages/decompress', {
    title: 'Textpress — Decompress files',
    activePage: 'decompress',
  });
}

/**
 * Renders the library documentation view.
 */
export function renderDocs(req, res) {
  res.render('pages/docs', {
    title: 'Textpress — Documentation',
    activePage: 'docs',
  });
}

/**
 * Renders the project info view.
 */
export function renderAbout(req, res) {
  res.render('pages/about', {
    title: 'Textpress — About',
    activePage: 'about',
  });
}
