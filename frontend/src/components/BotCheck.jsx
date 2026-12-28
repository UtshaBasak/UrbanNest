import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../hooks/useTheme';
import { getLanguage, t } from '../i18n';
import { loadTurnstile } from '../utils/turnstile';
import { Alert } from './ui';

/** Cloudflare's widget. hooks/useBotCheck.jsx puts it in a form. */
export const BotCheck = ({ siteKey, onToken }) => {
  const box = useRef(null);
  const { theme } = useTheme();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let api;
    let id;
    let gone = false;
    const settle = (token) => {
      setFailed(false);
      onToken(token);
    };
    loadTurnstile()
      .then((turnstile) => {
        if (gone) return;
        api = turnstile;
        id = api.render(box.current, {
          sitekey: siteKey,
          theme,
          // It does not speak Bangla, and then follows the browser
          language: getLanguage() === 'bn' ? 'auto' : 'en',
          size: 'flexible',
          'response-field': false,
          callback: settle,
          'expired-callback': () => onToken(''),
          'error-callback': () => {
            onToken('');
            setFailed(true);
            // Handled here. The widget tries again by itself.
            return true;
          },
        });
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      if (id) api.remove(id);
      onToken('');
    };
  }, [siteKey, theme, onToken]);

  return (
    <div>
      {/* It is 65 pixels high and at least 300 wide, which the smallest phones have only with a
          little of the margin */}
      <div ref={box} className="min-h-[65px] max-[340px]:-mx-2" />
      {failed && (
        <Alert>
          {t(
            'The security check could not load. Check your connection, or allow challenges.cloudflare.com in your ad blocker, then reload the page.'
          )}
        </Alert>
      )}
    </div>
  );
};
