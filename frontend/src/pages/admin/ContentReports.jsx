import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminList, useDecideContentReport } from '../../api/queries';
import { Alert, Badge, ErrorState, ListSkeleton, Pager } from '../../components/ui';
import { Dialog } from '../../components/ui/Dialog';
import { Field } from '../../components/ui/Field';
import { t } from '../../i18n';
import { formatDate } from '../../utils/format';

// What the site itself noticed. It may well be wrong.
const FINDINGS = {
  abuse: t('Strong or insulting words'),
  burst: t('Many reviews within an hour'),
  contact: t('A phone number or an email address'),
  copied: t('Almost the same text as somebody else’s'),
  link: t('A link to another website'),
  payment: t('Asks for money before a visit'),
  price: t('A rent far from others of this type'),
  promotion: t('Reads like advertising'),
  model_spam: t('Gemini: advertising or nonsense'),
  model_abuse: t('Gemini: insults or threats'),
  model_scam: t('Gemini: could be a fraud'),
  model_unrelated: t('Gemini: not about a place to rent'),
};

const RemoveDialog = ({ item, onClose }) => {
  const [reason, setReason] = useState('');
  const decide = useDecideContentReport();
  return (
    <Dialog
      open
      onClose={onClose}
      title={item.kind === 'listing' ? t('Take this listing down?') : t('Remove this review?')}
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          decide.mutate(
            { id: item.target, decision: 'remove', reason: reason.trim() },
            { onSuccess: onClose }
          );
        }}
      >
        <Field
          as="textarea"
          label={t('Reason')}
          hint={t('Whoever wrote it reads this.')}
          required
          minLength={3}
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {decide.error && <Alert>{decide.error.message}</Alert>}
        <button type="submit" className="btn btn-danger w-full" disabled={decide.isPending}>
          {item.kind === 'listing' ? t('Take it down') : t('Remove review')}
        </button>
      </form>
    </Dialog>
  );
};

const Item = ({ item, onRemove }) => {
  const { kind, target, count, content, reports } = item;
  const keep = useDecideContentReport();
  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <Badge tone="info">{kind === 'listing' ? t('Listing') : t('Review')}</Badge>
        <Badge tone="warn">{t('Reports: {n}', { n: count })}</Badge>
      </div>
      {content ? (
        <>
          <h3 className="mt-3 text-lg">
            <Link className="hover:text-brand" to={content.link}>
              {content.title}
            </Link>
          </h3>
          <p className="text-sm text-ink-muted">
            {t('By {name}', { name: content.author?.name || t('Former member') })}
          </p>
          <p className="mt-2 line-clamp-4 break-words whitespace-pre-line text-ink-soft">
            {content.text}
          </p>
        </>
      ) : (
        <p className="mt-3 text-ink-muted">{t('It is gone already.')}</p>
      )}
      <ul className="mt-4 space-y-2 rounded-xl bg-surface-alt p-4 text-sm">
        {reports.map(({ _id, source, findings = [], reporter, reason, createdAt }) => (
          <li key={_id} className="break-words whitespace-pre-line">
            <strong>
              {source === 'system'
                ? t('Noticed by the site')
                : reporter?.name || t('Former member')}
            </strong>{' '}
            <span className="text-ink-muted">{formatDate(createdAt)}</span>
            <br />
            {source === 'system'
              ? findings.map((finding) => FINDINGS[finding] || finding).join(' · ')
              : reason}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={keep.isPending}
          onClick={() => keep.mutate({ id: target, decision: 'keep' })}
        >
          {t('Nothing is wrong')}
        </button>
        {content?.isLive && (
          <button type="button" className="btn btn-danger btn-sm" onClick={() => onRemove(item)}>
            {kind === 'listing' ? t('Take it down') : t('Remove review')}
          </button>
        )}
      </div>
    </li>
  );
};

/** Listings and reviews to look at, the most often reported first. */
export const ContentReports = () => {
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState(null);
  const { data, isPending, error, refetch } = useAdminList('content-reports', { page, limit: 10 });
  if (isPending) return <ListSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!data.items.length) {
    return <p className="text-ink-muted">{t('No listing or review needs a look.')}</p>;
  }
  return (
    <>
      <ul className="space-y-5">
        {data.items.map((item) => (
          <Item key={item.target} item={item} onRemove={setRemoving} />
        ))}
      </ul>
      <Pager pagination={data.pagination} onChange={setPage} />
      {removing && <RemoveDialog item={removing} onClose={() => setRemoving(null)} />}
    </>
  );
};
