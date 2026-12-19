import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/figtree';
import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/geist-mono';
import './styles/tokens.css';
import './styles/base.css';
import './styles/landing.css';
import './styles/auth.css';
import App from './App';
import { AuthProvider } from './auth/AuthProvider';
import { ThemeProvider } from './theme/ThemeProvider';
import { ToastProvider } from './ui/ToastProvider';
import './styles/motion.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// Offline support: the service worker caches the app so it opens without a connection.
// Only in production builds, so development always runs the latest code.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => {
        // Fetch the workspace once in the background so it is cached for offline use, even before the first visit.
        const warm = () => import('./workspace/Workspace').catch(() => {});
        if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 5000 });
        else window.setTimeout(warm, 3000);
      })
      .catch(() => {});
  });
}
