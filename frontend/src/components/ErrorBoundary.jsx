import { Component } from 'react';
import { CloudAlert } from 'lucide-react';
import { EmptyState } from './ui';
import { t } from '../i18n';
import { reportError } from '../utils/reportError';

/** Keeps the header and footer working when a page fails, or when a new version has replaced it. */
export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    reportError(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="wrap py-16">
        <EmptyState
          heading="h1"
          icon={CloudAlert}
          title={t('This page ran into a problem')}
          action={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              {t('Reload the page')}
            </button>
          }
        >
          {t('Reloading usually fixes it. Your account and bookings are safe.')}
        </EmptyState>
      </div>
    );
  }
}
