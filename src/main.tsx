import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// Dev-only creature inspector: http://localhost:5199/?sculpt=emberkit
const sculptParam = import.meta.env.DEV ? new URLSearchParams(location.search).get('sculpt') : null;
const SculptViewer = import.meta.env.DEV ? lazy(() => import('./scene/sculpt/SculptViewer')) : null;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {sculptParam !== null && SculptViewer ? (
      <Suspense fallback={null}>
        <SculptViewer initial={sculptParam} />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
