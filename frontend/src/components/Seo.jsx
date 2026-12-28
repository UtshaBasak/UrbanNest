import { useEffect } from 'react';
import { t } from '../i18n';

/** The tab title and description. React 19 moves these tags into <head> by itself. */
export const Seo = ({ title, description, noIndex = false }) => {
  const full = title ? `${title} | UrbanNest` : t('UrbanNest: property to rent across Bangladesh');
  // index.html has a description for the first paint; replace it rather than adding a second
  useEffect(() => {
    if (!description) return undefined;
    const tag = document.querySelector('meta[name="description"]');
    const before = tag?.content;
    if (tag) tag.content = description;
    return () => {
      if (tag) tag.content = before;
    };
  }, [description]);
  return (
    <>
      <title>{full}</title>
      {noIndex && <meta name="robots" content="noindex" />}
    </>
  );
};
