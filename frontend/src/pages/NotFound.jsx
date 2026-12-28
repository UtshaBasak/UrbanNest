import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Seo } from '../components/Seo';
import { EmptyState } from '../components/ui';
import { t } from '../i18n';

const NotFound = () => (
  <div className="wrap py-16">
    <Seo title={t('Page not found')} noIndex />
    <EmptyState
      heading="h1"
      icon={Compass}
      title={t('There is nothing at this address')}
      action={
        <Link to="/properties" className="btn btn-primary">
          {t('Browse properties')}
        </Link>
      }
    >
      {t('The page may have moved, or the link may have a typing mistake.')}
    </EmptyState>
  </div>
);

export default NotFound;
