import { Link } from 'react-router-dom';
import { useDeleteProperty, useRestoreProperty, useSetListingStatus } from '../../api/queries';
import { Badge, Photo } from '../../components/ui';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { t } from '../../i18n';
import { formatTaka } from '../../utils/format';
import { AVAILABILITY } from '../../utils/options';
import { AdminList, DeleteButton, RowButton, Table } from './parts';
import { useDeleteWithConfirm } from './useDeleteWithConfirm';

const SHOW = {
  name: 'show',
  label: t('Show'),
  initial: 'live',
  options: [
    { value: 'live', label: t('On the site') },
    { value: 'hidden', label: t('Hidden') },
    { value: 'all', label: t('All') },
  ],
};

const Row = ({ property }) => {
  const confirm = useConfirm();
  const erase = useDeleteWithConfirm();
  const hide = useDeleteProperty();
  const restore = useRestoreProperty();
  const setStatus = useSetListingStatus();
  const { _id, title, isActive } = property;
  const onHide = async () => {
    const agreed = await confirm({
      title: t('Hide “{title}”?', { title }),
      message: t(
        'It leaves the site, and requests still waiting are declined. You can bring it back later.'
      ),
      action: t('Hide'),
    });
    if (agreed) hide.mutate(_id);
  };
  const heading = (
    <>
      <Photo src={property.images[0]} className="size-12 rounded-lg" />
      <span>
        {title}
        <span className="block font-normal text-ink-muted">
          {property.location} · {property.propertyId}
        </span>
      </span>
    </>
  );
  return (
    <tr>
      <td className="px-4 py-3">
        {isActive ? (
          <Link
            to={`/properties/${_id}`}
            className="flex items-center gap-3 font-semibold hover:text-brand"
          >
            {heading}
          </Link>
        ) : (
          <span className="flex items-center gap-3 font-semibold">{heading}</span>
        )}
      </td>
      <td className="px-4 py-3">{property.owner?.name || '–'}</td>
      <td className="px-4 py-3">{t(property.type || 'Property')}</td>
      <td className="px-4 py-3 tabular-nums">{formatTaka(property.price)}</td>
      <td className="px-4 py-3">
        {isActive ? (
          <select
            className="field min-h-9 w-auto py-1 text-sm"
            aria-label={t('Status of {title}', { title })}
            value={property.availabilityStatus}
            disabled={setStatus.isPending}
            onChange={(event) =>
              setStatus.mutate({ id: _id, availabilityStatus: event.target.value })
            }
          >
            {AVAILABILITY.map((status) => (
              <option key={status} value={status}>
                {t(status)}
              </option>
            ))}
          </select>
        ) : (
          <Badge>{t('Hidden')}</Badge>
        )}
      </td>
      <td className="px-2 py-3">
        <div className="flex items-center">
          {isActive ? (
            <>
              <Link to={`/properties/${_id}/edit`} className="btn btn-quiet btn-sm px-2.5">
                {t('Edit')}
              </Link>
              <RowButton disabled={hide.isPending} onClick={onHide}>
                {t('Hide')}
              </RowButton>
            </>
          ) : (
            <RowButton disabled={restore.isPending} onClick={() => restore.mutate(_id)}>
              {t('Bring back')}
            </RowButton>
          )}
          <DeleteButton
            label={t('Delete {title}', { title })}
            onClick={() =>
              erase(
                `properties/${_id}`,
                t('Delete “{title}”?', { title }),
                t('Its bookings and reviews go too. This cannot be undone.')
              )
            }
          />
        </div>
      </td>
    </tr>
  );
};

export const Listings = () => (
  <AdminList name="properties" placeholder={t('Title, location, type, status or ID')} filter={SHOW}>
    {(properties) => (
      <Table
        caption={t('Listings')}
        columns={[t('Listing'), t('Owner'), t('Type'), t('Rent'), t('Status'), t('Actions')]}
      >
        {properties.map((property) => (
          <Row key={property._id} property={property} />
        ))}
      </Table>
    )}
  </AdminList>
);
