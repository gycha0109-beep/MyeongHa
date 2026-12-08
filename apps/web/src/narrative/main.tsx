import { createRoot } from 'react-dom/client';
import { NarrativeSurface } from './NarrativeSurface.js';
const node=document.getElementById('narrative-react-root');
if(!node)throw Error('Missing narrative root');
createRoot(node).render(<NarrativeSurface/>);
