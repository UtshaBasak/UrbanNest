import { Link } from 'react-router-dom';
import { Seo } from '../../components/Seo';
import { PageHeader } from '../../components/ui';

const TENANT = [
  [
    'Find a place',
    'Search by area, rent, size and type. Save the ones you like, and compare two side by side.',
  ],
  [
    'Ask to book',
    'Choose your dates and write to the owner. The page shows the total and any dates that are taken.',
  ],
  [
    'Get an answer',
    'The owner approves or declines, and you are told either way. You can cancel at any time.',
  ],
  [
    'Live there',
    'Need to go sooner? Send a leave request, and the owner chooses the day your stay ends.',
  ],
  ['Say how it was', 'Review the home once your stay has started, and rate the owner.'],
];
const OWNER = [
  [
    'Add your listing',
    'Photos, a title, a rent and what the place offers. It is live as soon as you publish.',
  ],
  [
    'Read the requests',
    'Each one shows the dates, the total, the message, and how other owners rated the tenant.',
  ],
  [
    'Approve or decline',
    'Two approved stays can never overlap. A home shows as booked while someone lives there.',
  ],
  [
    'Handle early leaves',
    'End the stay at once, at the end of this month or the next, or keep the agreed date.',
  ],
  [
    'Rate your tenant',
    'Your rating helps the next owner. After a finished stay you can see the tenant’s phone number.',
  ],
];
const QUESTIONS = [
  [
    'Does UrbanNest take payments?',
    'No. You and the other person arrange the rent and any deposit between you. Never send money before you have seen the place and signed an agreement.',
  ],
  [
    'Who can see my phone number?',
    'An owner’s phone and email are on their listings. A tenant’s are private: only the tenant, the administrators, and an owner they have finished a stay with can see them.',
  ],
  [
    'How is the total worked out?',
    'The rent is for 30 days. A stay of 45 days at ৳30,000 a month comes to ৳45,000.',
  ],
  [
    'Can I be a tenant and an owner?',
    'One account has one role at a time. You can switch in Settings once you have no live listings.',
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
      title="How it works"
      description="How renting and letting work on UrbanNest, step by step, for tenants and owners."
    />
    <PageHeader title="How it works">From the first search to handing back the keys.</PageHeader>
    <div className="grid gap-12 md:grid-cols-2">
      <Steps title="If you are renting" steps={TENANT} />
      <Steps title="If you are letting" steps={OWNER} />
    </div>
    <section className="mt-16">
      <h2 className="text-2xl">Common questions</h2>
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
        Find a home
      </Link>
      <Link to="/register?role=owner" className="btn btn-outline">
        List your place
      </Link>
    </div>
  </div>
);

export default HowItWorks;
