import { useState } from 'react';
import { SearchX, Trash2 } from 'lucide-react';
import { useAdminList } from '../../api/queries';
import { EmptyState, ErrorState, ListSkeleton, Pager } from '../../components/ui';
import { Field, SelectField } from '../../components/ui/Field';
import { useDebounced } from '../../hooks/useDebounced';
import { t } from '../../i18n';

export const Table = ({ caption, columns, children }) => (
  <div className="card overflow-x-auto">
    <table className="w-full min-w-3xl text-left text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead className="bg-surface-alt">
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col" className="px-4 py-3 font-semibold text-ink-muted">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y">{children}</tbody>
    </table>
  </div>
);

/**
 * One searchable, paged list. `children` draws the rows it is given. `filter` adds a choice beside
 * the search: { name, label, options, initial }.
 */
export const AdminList = ({ name, placeholder, filter, children }) => {
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const [chosen, setChosen] = useState(filter?.initial ?? '');
  const search = useDebounced(text.trim());
  const { data, isPending, error, refetch } = useAdminList(name, {
    search,
    page,
    limit: 20,
    ...(filter ? { [filter.name]: chosen } : {}),
  });
  const rows = data?.[name] || [];
  return (
    <>
      <div className="mb-5 grid max-w-2xl gap-4 sm:grid-cols-[2fr_1fr]">
        <Field
          label={t('Search')}
          type="search"
          placeholder={placeholder}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setPage(1);
          }}
        />
        {filter && (
          <SelectField
            label={filter.label}
            options={filter.options}
            value={chosen}
            onChange={(event) => {
              setChosen(event.target.value);
              setPage(1);
            }}
          />
        )}
      </div>
      {isPending && <ListSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data && !rows.length && <EmptyState icon={SearchX} title={t('Nothing found')} />}
      {rows.length > 0 && children(rows)}
      <Pager pagination={data?.pagination} onChange={setPage} />
    </>
  );
};

export const DeleteButton = ({ label, onClick }) => (
  <button
    type="button"
    className="icon-btn text-bad hover:bg-bad-tint hover:text-bad"
    aria-label={label}
    onClick={onClick}
  >
    <Trash2 className="size-4" />
  </button>
);

/** A small button in a table row. */
export const RowButton = (props) => (
  <button type="button" className="btn btn-quiet btn-sm px-2.5" {...props} />
);
