import { createContext, use, useCallback, useRef, useState } from 'react';
import { Dialog } from './Dialog';
import { t } from '../../i18n';

const ConfirmContext = createContext(null);

/** `await confirm({ title, message, action })` resolves to true when the person agrees. */
export const ConfirmProvider = ({ children }) => {
  const [question, setQuestion] = useState(null);
  const answerRef = useRef(null);

  const confirm = useCallback((details) => {
    setQuestion(details);
    return new Promise((resolve) => {
      answerRef.current = resolve;
    });
  }, []);
  const answer = (value) => {
    answerRef.current?.(value);
    answerRef.current = null;
    setQuestion(null);
  };

  return (
    <ConfirmContext value={confirm}>
      {children}
      <Dialog open={Boolean(question)} onClose={() => answer(false)} title={question?.title}>
        <p className="text-ink-soft">{question?.message}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" className="btn btn-outline" onClick={() => answer(false)}>
            {t('Keep it')}
          </button>
          <button type="button" className="btn btn-danger" onClick={() => answer(true)}>
            {question?.action || t('Delete')}
          </button>
        </div>
      </Dialog>
    </ConfirmContext>
  );
};

// eslint-disable-next-line react-refresh/only-export-components -- the hook belongs with its provider
export const useConfirm = () => use(ConfirmContext);
