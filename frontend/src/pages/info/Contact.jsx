import { Bug, Lightbulb, Mail, ShieldAlert } from 'lucide-react';
import { Seo } from '../../components/Seo';
import { PageHeader } from '../../components/ui';
import { CONTACT_EMAIL, REPOSITORY } from '../../utils/options';

const WAYS = [
  [
    Mail,
    'Write to us',
    'Questions about your account, a listing or another member.',
    `mailto:${CONTACT_EMAIL}`,
    CONTACT_EMAIL,
  ],
  [
    Bug,
    'Report a problem',
    'Something on the site does not work as it should.',
    `${REPOSITORY}/issues/new/choose`,
    'Open an issue on GitHub',
  ],
  [
    Lightbulb,
    'Share an idea',
    'Tell us what would make renting easier.',
    `${REPOSITORY}/discussions/categories/ideas`,
    'Join the discussion',
  ],
  [
    ShieldAlert,
    'Report a security problem',
    'Please tell us privately, so it can be fixed first.',
    `${REPOSITORY}/security/advisories/new`,
    'Send a private report',
  ],
];

const Contact = () => (
  <div className="wrap max-w-4xl py-10">
    <Seo
      title="Contact"
      description="How to reach UrbanNest with a question, a problem or an idea."
    />
    <PageHeader title="Contact">
      One person looks after UrbanNest, so an answer can take a few days.
    </PageHeader>
    <ul className="grid gap-5 sm:grid-cols-2">
      {WAYS.map(([Icon, title, text, href, label]) => (
        <li key={title} className="card p-6">
          <Icon className="size-7 text-brand" aria-hidden="true" />
          <h2 className="mt-3 text-xl">{title}</h2>
          <p className="mt-1 mb-3 text-ink-muted">{text}</p>
          <a className="link break-words" href={href}>
            {label}
          </a>
        </li>
      ))}
    </ul>
  </div>
);

export default Contact;
