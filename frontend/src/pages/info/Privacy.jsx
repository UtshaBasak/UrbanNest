import { Seo } from '../../components/Seo';
import { PageHeader } from '../../components/ui';
import { CONTACT_EMAIL } from '../../utils/options';

const Privacy = () => (
  <div className="wrap max-w-4xl py-10">
    <Seo
      title="Privacy"
      description="What UrbanNest keeps about you, who can see it, and how to remove it."
    />
    <PageHeader title="Privacy">Last changed on 27 December 2026.</PageHeader>
    <div className="prose">
      <h2>What we keep</h2>
      <ul>
        <li>Your name, email, phone number, role and, if you add one, a photo.</li>
        <li>Your password, only as a one-way bcrypt hash that cannot be turned back into it.</li>
        <li>
          What you do here: listings, bookings, messages in requests, reviews, ratings and
          favourites.
        </li>
        <li>
          Short-lived technical logs of requests, including the network address, to keep the site
          safe.
        </li>
      </ul>
      <h2>Who can see it</h2>
      <ul>
        <li>
          Everyone: your name, photo, role, the reviews you write and the ratings you receive.
        </li>
        <li>Everyone, if you are an owner: the phone and email on your listings.</li>
        <li>
          If you are a tenant, only the owner of a home you have finished a stay in can see your
          email and phone.
        </li>
        <li>The administrators, to help members and remove abuse.</li>
      </ul>
      <p>We do not sell your data, show advertising, or use tracking or analytics services.</p>
      <h2>In your browser</h2>
      <p>
        Two cookies are needed: one keeps you signed in for up to seven days, and one protects forms
        against forged requests. Your browser also remembers your light or dark choice, the homes
        you looked at recently, and the ones you are comparing. Those never leave your device.
      </p>
      <h2>Photos</h2>
      <p>
        Photos you add are stored by Cloudinary, a photo hosting service, and removed there when you
        delete them. Your browser loads photos from there, or from another site that an owner linked
        to, and that site can see your network address.
      </p>
      <h2>Removing it</h2>
      <p>
        Delete your account in Settings and your profile, listings, bookings, reviews and ratings go
        with it at once. For anything else, write to{' '}
        <a className="link" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </div>
  </div>
);

export default Privacy;
