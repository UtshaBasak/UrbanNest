import { useState } from 'react';
import { compressAvatar } from '../utils/image';
import { Avatar } from './ui';
import { t } from '../i18n';

export const AvatarPicker = ({ name, value, onChange }) => {
  const [problem, setProblem] = useState('');
  const choose = async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      onChange(await compressAvatar(file));
      setProblem('');
    } catch (error) {
      setProblem(error.message);
    }
  };
  return (
    <div className="flex items-center gap-4">
      <Avatar
        person={{ name: name.trim() || t('New member'), profileImage: value }}
        className="size-16 text-xl"
      />
      <div>
        <div className="flex gap-2">
          <label className="btn btn-outline btn-sm cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-brand">
            {value ? t('Change photo') : t('Add a photo')}
            <input type="file" accept="image/*" className="sr-only" onChange={choose} />
          </label>
          {value && (
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => onChange('')}>
              {t('Remove')}
            </button>
          )}
        </div>
        <p
          className={`mt-1.5 text-sm ${problem ? 'text-bad' : 'text-ink-muted'}`}
          role={problem ? 'alert' : undefined}
        >
          {problem || t('Optional. Everyone can see it.')}
        </p>
      </div>
    </div>
  );
};
