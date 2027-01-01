import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { analyticsOn, watchCsp } from './services/analytics';
import { noIndexOffProduction } from './lib/siteUrl';
import './styles/global.css';

watchCsp();
noIndexOffProduction();
if (analyticsOn) void import('./services/webVitals').then((m) => m.watchVitals(), () => undefined);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
