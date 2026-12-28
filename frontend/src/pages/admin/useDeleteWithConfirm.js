import { useAdminDelete } from '../../api/queries';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { t } from '../../i18n';

/** Asks first, then deletes the address it is given. */
export const useDeleteWithConfirm = () => {
  const confirm = useConfirm();
  const remove = useAdminDelete();
  return async (path, title, message, action = t('Delete')) => {
    if (await confirm({ title, message, action })) remove.mutate(path);
  };
};
