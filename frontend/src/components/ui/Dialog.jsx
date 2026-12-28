import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { t } from '../../i18n';

/** A native modal dialog: the browser keeps focus inside, and Escape closes it. */
export const Dialog = ({ open, onClose, title, children }) => {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      // A click on the dialog element itself is a click on the backdrop around its content
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="w-[min(32rem,calc(100vw-2rem))] rounded-card border bg-surface p-0 text-ink shadow-lift backdrop:bg-deep/60 backdrop:backdrop-blur-xs"
    >
      {open && (
        <div className="p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-xl">
              {title}
            </h2>
            <button
              type="button"
              className="icon-btn -mt-2 -mr-2"
              onClick={onClose}
              aria-label={t('Close')}
            >
              <X className="size-5" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
};
