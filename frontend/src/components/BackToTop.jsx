import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { t } from '../i18n';

const FAR = 1200;

/** Appears on a long page, once someone is far down it. */
export const BackToTop = () => {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const look = () => setShown(window.scrollY > FAR);
    window.addEventListener('scroll', look, { passive: true });
    return () => window.removeEventListener('scroll', look);
  }, []);
  if (!shown) return null;
  return (
    <button
      type="button"
      className="icon-btn fixed bottom-5 left-5 z-30 border bg-surface shadow-lift"
      aria-label={t('Back to the top')}
      onClick={() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        document.getElementById('main')?.focus({ preventScroll: true });
      }}
    >
      <ArrowUp className="size-5" />
    </button>
  );
};
