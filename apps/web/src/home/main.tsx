import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { NarrativeSurface } from '../narrative/NarrativeSurface.js';

const homeRoot = document.getElementById('home-react-root');

if (!(homeRoot instanceof HTMLElement)) {
  throw new Error('Missing Home page element: home-react-root');
}

createRoot(homeRoot).render(
  <StrictMode>
    <NarrativeSurface home />
  </StrictMode>,
);
