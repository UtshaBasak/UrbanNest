import { Seo } from '../../components/Seo';
import { PageHeader } from '../../components/ui';
import { CONTACT_EMAIL } from '../../utils/options';

const Terms = () => (
  <div className="wrap max-w-4xl py-10">
    <Seo title="Terms" description="The rules for using UrbanNest as a tenant or an owner." />
    <PageHeader title="Terms of use">Last changed on 27 December 2026.</PageHeader>
    <div className="prose">
      <h2>What UrbanNest does</h2>
      <p>
        UrbanNest lets owners list places and tenants ask to book them. Any rental agreement is
        between the two of you. UrbanNest is not part of it, takes no payment, and does not check
        the homes or the people.
      </p>
      <h2>Your account</h2>
      <ul>
        <li>Give your real name and a phone number that reaches you.</li>
        <li>
          Keep your password to yourself. You are responsible for what happens under your account.
        </li>
        <li>You must be 18 or older.</li>
      </ul>
      <h2>If you are an owner</h2>
      <ul>
        <li>List only places you own or have permission to let.</li>
        <li>Describe them truthfully, with your own photos, and keep the status up to date.</li>
        <li>Choose tenants fairly, and follow the law that applies to your letting.</li>
      </ul>
      <h2>If you are a tenant</h2>
      <ul>
        <li>Ask to book only when you mean it, and cancel early if your plans change.</li>
        <li>See the place and agree on terms in writing before you pay anything.</li>
      </ul>
      <h2>Reviews and messages</h2>
      <p>
        Write about what you experienced yourself. No insults, threats, private details of others,
        or advertising. We may remove content that breaks these rules, and close accounts that keep
        breaking them.
      </p>
      <h2>No guarantee</h2>
      <p>
        The site is offered as it is, free of charge. It may be unavailable at times, and we cannot
        promise that every listing or review is correct.
      </p>
      <h2>Questions</h2>
      <p>
        Write to{' '}
        <a className="link" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        . If these terms change, the date at the top changes too.
      </p>
    </div>
  </div>
);

export default Terms;
