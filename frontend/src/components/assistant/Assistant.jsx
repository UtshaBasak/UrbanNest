import { Suspense, lazy, useState } from 'react';
import { MessageCircleQuestion } from 'lucide-react';
import { useSignInOptions } from '../../hooks/useSignInOptions';
import { t } from '../../i18n';

const AssistantPanel = lazy(() => import('./AssistantPanel'));

/** The button in the corner, on sites that have an assistant. The chat is loaded when it is opened. */
export const Assistant = () => {
  const { assistant } = useSignInOptions();
  const [open, setOpen] = useState(false);
  // Kept while the site is open, and gone with the tab
  const [turns, setTurns] = useState([]);
  if (!assistant) return null;
  return (
    <>
      {!open && (
        <button
          type="button"
          className="btn btn-primary fixed right-5 bottom-5 z-30 shadow-lift"
          onClick={() => setOpen(true)}
        >
          <MessageCircleQuestion className="size-5" aria-hidden="true" />
          <span className="max-sm:sr-only">{t('Ask UrbanNest')}</span>
        </button>
      )}
      {open && (
        <Suspense fallback={null}>
          <AssistantPanel turns={turns} setTurns={setTurns} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
};
