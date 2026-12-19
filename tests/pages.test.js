import { describe, expect, it } from 'vitest';
import { render } from '../views/entry-server.jsx';

describe('Step 12: SSR page views (Home, Decompress, Docs, About)', () => {
  it('renders Compress homepage view with aria-live, decoded hero span, and idle prompt', () => {
    const html = render('home', { activePage: 'compress' });
    expect(html).toContain('Compress files');
    expect(html).toContain('aria-hidden="true">Compress files</span>');
    expect(html).toContain('Drop a text file here');
    expect(html).toContain('Choose file');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('aria-current="page"');
  });

  it('renders Decompress view accepting .huff, .lz78, and .hlz', () => {
    const html = render('decompress', { activePage: 'decompress' });
    expect(html).toContain('Decompress files');
    expect(html).toContain('Drop a compressed file here');
    expect(html).toContain('accept=".huff,.lz78,.hlz"');
  });

  it('renders Docs view with textpress-wasm sample, ZPCM header, and UTF-8 warning', () => {
    const html = render('docs', { activePage: 'docs' });
    expect(html).toContain('Documentation');
    expect(html).toContain('npm i textpress-wasm');
    expect(html).toContain('createTextPress');
    expect(html).toContain('ZPCM');
    expect(html).toContain('isUtf8');
    expect(html).toContain('https://www.npmjs.com/package/textpress-wasm');
  });

  it('renders About view with project overview and guarantees', () => {
    const html = render('about', { activePage: 'about' });
    expect(html).toContain('About Textpress');
    expect(html).toContain('Project overview');
    expect(html).toContain('How jobs are processed');
  });
});
