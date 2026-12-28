import { createRoot } from 'react-dom/client';
import { loadLanguage } from './i18n';
import './index.css';
import { watchForErrors } from './utils/reportError';

watchForErrors();

// The language comes first: the modules of the app translate their text as they load. If the
// dictionary cannot be fetched, the site is still there in English.
await loadLanguage().catch(() => loadLanguage('en'));
const { Root } = await import('./Root');

createRoot(document.getElementById('root')).render(<Root />);
