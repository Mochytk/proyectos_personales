import '@fontsource-variable/bricolage-grotesque/wdth.css';
import '@fontsource-variable/literata/wght.css';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/schibsted-grotesk/wght.css';
import './styles/global.css';
import './styles/estante.css';
import './styles/fotograma.css';
import './styles/portada.css';
import './styles/core.css';

import { resolveStyle } from '@media-tracker/shared';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './app/App';
import { localDate } from './app/useToday';

// The weekly style from the first paint; the saved choice replaces it once the settings load.
document.documentElement.dataset.style = resolveStyle('rotate', localDate());

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element in index.html');

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
