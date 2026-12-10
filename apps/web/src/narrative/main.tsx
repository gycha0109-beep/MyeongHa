import { createRoot } from 'react-dom/client';
import { NarrativeSurface } from './NarrativeSurface.js';
import { DoyoonEditorialReview } from './DoyoonEditorialReview.js';
const node=document.getElementById('narrative-react-root');
if(!node)throw Error('Missing narrative root');
const review=new URLSearchParams(window.location.search).get('view')==='editorial-review';
createRoot(node).render(review?<DoyoonEditorialReview/>:<NarrativeSurface/>);
