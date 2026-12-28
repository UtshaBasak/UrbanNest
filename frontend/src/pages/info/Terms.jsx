import { Seo } from '../../components/Seo';
import { PageHeader } from '../../components/ui';
import { CONTACT_EMAIL } from '../../utils/options';
import { rich, t } from '../../i18n';

const Terms = () => (
  <div className="wrap max-w-4xl py-10">
    <Seo
      title={t('Terms')}
      description={t('The rules for using UrbanNest as a tenant or an owner.')}
    />
    <PageHeader title={t('Terms of use')}>{t('Last changed on 27 December 2026.')}</PageHeader>
    <div className="prose">
      <h2>{t('What UrbanNest does')}</h2>
      <p>
        {t(
          'UrbanNest lets owners list places and tenants ask to book them. Any rental agreement is between the two of you. UrbanNest is not part of it, takes no payment, and does not check the properties. A verified badge means that an administrator checked who the owner is, and nothing more.'
        )}
      </p>
      <h2>{t('Your account')}</h2>
      <ul>
        <li>{t('Give your real name and a phone number that reaches you.')}</li>
        <li>
          {t(
            'Keep your password to yourself. You are responsible for what happens under your account.'
          )}
        </li>
        <li>{t('You must be 18 or older.')}</li>
      </ul>
      <h2>{t('If you are an owner')}</h2>
      <ul>
        <li>{t('List only places you own or have permission to let.')}</li>
        <li>
          {t('Describe them truthfully, with your own photos, and keep the status up to date.')}
        </li>
        <li>{t('Choose tenants fairly, and follow the law that applies to your letting.')}</li>
      </ul>
      <h2>{t('If you are a tenant')}</h2>
      <ul>
        <li>{t('Ask to book only when you mean it, and cancel early if your plans change.')}</li>
        <li>{t('See the place and agree on terms in writing before you pay anything.')}</li>
      </ul>
      <h2>{t('Reviews and messages')}</h2>
      <p>
        {t(
          'Write about what you experienced yourself. No insults, threats, private details of others, or advertising. We may remove content that breaks these rules, and close accounts that keep breaking them.'
        )}
      </p>
      <h2>{t('No guarantee')}</h2>
      <p>
        {t(
          'The site is offered as it is, free of charge. It may be unavailable at times, and we cannot promise that every listing or review is correct.'
        )}
      </p>
      <h2>{t('Questions')}</h2>
      <p>
        {rich('Write to <mail>us</mail>. If these terms change, the date at the top changes too.', {
          mail: () => (
            <a className="link" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
          ),
        })}
      </p>
    </div>
  </div>
);

export default Terms;
