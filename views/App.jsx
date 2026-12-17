import AboutPage from './pages/AboutPage.jsx';
import DecompressPage from './pages/DecompressPage.jsx';
import DocsPage from './pages/DocsPage.jsx';
import HomePage from './pages/HomePage.jsx';

const PAGES = {
  home: HomePage,
  decompress: DecompressPage,
  docs: DocsPage,
  about: AboutPage,
};

/**
 * Root React component shared between server-side rendering and client hydration.
 * Express controllers select which page component to render and supply its props.
 */
export default function App({ page, pageProps = {} }) {
  const PageComponent = PAGES[page];
  if (!PageComponent) {
    throw new Error(`Unknown React view page: "${page}"`);
  }

  return <PageComponent {...pageProps} />;
}
