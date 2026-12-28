import { Link } from 'react-router-dom';
import { Seo } from '../../components/Seo';
import { PageHeader } from '../../components/ui';
import { t } from '../../i18n';

const TENANT = [
  [
    t('Find a place'),
    t('Search by area, rent, size and type. Save the ones you like, and compare two side by side.'),
  ],
  [
    t('Ask to book'),
    t(
      'Choose your dates and write to the owner. The page shows the total and any dates that are taken.'
    ),
  ],
  [
    t('Get an answer'),
    t('The owner approves or declines, and you are told either way. You can cancel at any time.'),
  ],
  [
    t('Use it'),
    t('Need to end sooner? Send a leave request, and the owner chooses the day your rental ends.'),
  ],
  [
    t('Say how it was'),
    t('Review the property once your booking has started, and rate the owner.'),
  ],
];
const OWNER = [
  [
    t('Add your listing'),
    t('Photos, a title, a rent and what the place offers. It is live as soon as you publish.'),
  ],
  [
    t('Read the requests'),
    t('Each one shows the dates, the total, the message, and how other owners rated the tenant.'),
  ],
  [
    t('Approve or decline'),
    t(
      'Two approved bookings can never overlap. A property shows as booked while someone rents it.'
    ),
  ],
  [
    t('Handle early leaves'),
    t('End the rental at once, at the end of this month or the next, or keep the agreed date.'),
  ],
  [
    t('Rate your tenant'),
    t(
      'Your rating helps the next owner. After a finished rental you can see the tenant’s phone number.'
    ),
  ],
];
const QUESTIONS = [
  [
    t('Does UrbanNest take payments?'),
    t(
      'No. You and the other person arrange the rent and any deposit between you. Never send money before you have seen the place and signed an agreement.'
    ),
  ],
  [
    t('Who can see my phone number?'),
    t(
      'An owner’s phone and email are on their listings. A tenant’s are private: only the tenant, the administrators, and an owner they have finished a rental with can see them.'
    ),
  ],
  [
    t('How is the total worked out?'),
    t('The rent is for 30 days. A rental of 45 days at ৳30,000 a month comes to ৳45,000.'),
  ],
  [
    t('Is there a rental agreement?'),
    t(
      'Yes, if the two of you want one. For an approved booking the owner adds the deposit and the house rules, you both agree on the site, and each can download it. It is a starting point and not legal advice.'
    ),
  ],
  [
    t('Can I be a tenant and an owner?'),
    t(
      'One account has one role at a time. You can switch in Settings once you have no live listings.'
    ),
  ],
];

const Steps = ({ title, steps }) => (
  <section>
    <h2 className="text-2xl">{title}</h2>
    <ol className="mt-5 space-y-6">
      {steps.map(([name, text], index) => (
        <li key={name} className="flex gap-4">
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-tint font-bold text-brand"
            aria-hidden="true"
          >
            {index + 1}
          </span>
          <div>
            <h3 className="font-sans text-lg font-semibold tracking-normal">{name}</h3>
            <p className="text-ink-muted">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  </section>
);

const HowItWorks = () => (
  <div className="wrap max-w-5xl py-10">
    <Seo
      title={t('How it works')}
      description={t(
        'How renting and letting work on UrbanNest, step by step, for tenants and owners.'
      )}
    />
    <PageHeader title={t('How it works')}>
      {t('From the first search to handing back the keys.')}
    </PageHeader>
    <div className="grid gap-12 md:grid-cols-2">
      <Steps title={t('If you are renting')} steps={TENANT} />
      <Steps title={t('If you are letting')} steps={OWNER} />
    </div>
    <section className="mt-16">
      <h2 className="text-2xl">{t('Common questions')}</h2>
      <div className="mt-4 divide-y border-y">
        {QUESTIONS.map(([question, answer]) => (
          <details key={question} className="py-4">
            <summary className="font-semibold">{question}</summary>
            <p className="mt-2 max-w-prose text-ink-soft">{answer}</p>
          </details>
        ))}
      </div>
    </section>
    <div className="mt-10 flex flex-wrap gap-3">
      <Link to="/properties" className="btn btn-primary">
        {t('Find a property')}
      </Link>
      <Link to="/register?role=owner" className="btn btn-outline">
        {t('List your place')}
      </Link>
    </div>
  </div>
);

export default HowItWorks;
