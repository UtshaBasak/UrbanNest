import { createRoot } from 'react-dom/client';
import { loadLanguage } from './i18n';
import './index.css';

// The language comes first: the modules of the app translate their text as they load
loadLanguage()
  .then(() => import('./Root'))
  .then(({ Root }) => createRoot(document.getElementById('root')).render(<Root />));
