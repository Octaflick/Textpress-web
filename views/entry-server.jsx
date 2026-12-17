import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App.jsx';

/**
 * Renders the requested page component to an HTML string for Express SSR responses.
 */
export function render(page, pageProps) {
  return renderToString(
    <StrictMode>
      <App page={page} pageProps={pageProps} />
    </StrictMode>
  );
}
