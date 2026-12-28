import { useState } from 'react';
import { Flag } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useReportContent } from '../api/queries';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n';
import { ReportDialog } from './ReportDialog';

const TITLES = { listing: t('Report this listing'), review: t('Report this review') };

/** Asks an administrator to look at a listing or a review. Its author does not see it. */
export const ReportButton = ({ kind, target, author, className = '' }) => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const report = useReportContent();
  if (user && (user.role === 'admin' || user.id === author)) return null;
  const look = `inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-bad ${className}`;
  const label = (
    <>
      <Flag className="size-3.5" aria-hidden="true" />{' '}
      {kind === 'review' ? t('Report') : TITLES[kind]}
    </>
  );
  if (!user) {
    return (
      <Link to="/login" state={{ from: pathname }} className={look}>
        {label}
      </Link>
    );
  }
  return (
    <>
      <button type="button" className={look} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && (
        <ReportDialog
          title={TITLES[kind]}
          hint={t('An administrator will look at it. Whoever wrote it is not told who you are.')}
          report={report}
          extra={{ kind, target }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
};
