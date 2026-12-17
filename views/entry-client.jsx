import { StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import './styles/app.css';
import App from './App.jsx';

const { page, pageProps } = window.__INITIAL_STATE__ ?? {};

hydrateRoot(
  document.getElementById('root'),
  <StrictMode>
    <App page={page} pageProps={pageProps} />
  </StrictMode>
);
