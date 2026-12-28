import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import '@fontsource-variable/inter/index.css';
import '@fontsource-variable/fraunces/opsz.css';
import App from './App.jsx';
import { PhotosProvider } from './context/PhotosContext';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HelmetProvider>
      {/* Transitions off so lib/morph.js can apply a page change at the exact moment it needs. */}
      <BrowserRouter useTransitions={false}>
        <PhotosProvider>
          <App />
        </PhotosProvider>
      </BrowserRouter>
    </HelmetProvider>
  </StrictMode>,
);
