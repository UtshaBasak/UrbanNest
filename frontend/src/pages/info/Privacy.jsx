import { Seo } from '../../components/Seo';
import { PageHeader } from '../../components/ui';
import { CONTACT_EMAIL } from '../../utils/options';
import { rich, t } from '../../i18n';

const Privacy = () => (
  <div className="wrap max-w-4xl py-10">
    <Seo
      title={t('Privacy')}
      description={t('What UrbanNest keeps about you, who can see it, and how to remove it.')}
    />
    <PageHeader title={t('Privacy')}>{t('Last changed on 29 December 2026.')}</PageHeader>
    <div className="prose">
      <h2>{t('What we keep')}</h2>
      <ul>
        <li>{t('Your name, email, phone number, role and, if you add one, a photo.')}</li>
        <li>
          {t('Your password, only as a one-way bcrypt hash that cannot be turned back into it.')}
        </li>
        <li>
          {t(
            'What you do here: listings, bookings, viewings, messages, rent records, rental agreements, reviews, ratings, favourites, saved searches and reports.'
          )}
        </li>
        <li>
          {t(
            'How often a listing is opened. Each person counts once a day, under a code that changes daily and does not say who it was. The codes go after 90 days.'
          )}
        </li>
        <li>
          {t(
            'What people search for, without who, for 90 days, so that we can see what is missing on the site.'
          )}
        </li>
        <li>
          {t('When a page breaks in your browser: the error, the page and the kind of browser.')}
        </li>
        <li>
          {t(
            'Short-lived technical logs of requests, including the network address, to keep the site safe.'
          )}
        </li>
      </ul>
      <h2>{t('Who can see it')}</h2>
      <ul>
        <li>
          {t(
            'Everyone: your name, photo, role, the reviews you write and the ratings you receive.'
          )}
        </li>
        <li>{t('Everyone, if you are an owner: the phone and email on your listings.')}</li>
        <li>
          {t(
            'If you are a tenant, only the owner of a property you have finished renting can see your email and phone.'
          )}
        </li>
        <li>{t('The administrators, to help members and remove abuse.')}</li>
        <li>
          {t(
            'Messages: you and the person you write to. An administrator can read the end of a conversation only after one of you reports it.'
          )}
        </li>
        <li>
          {t(
            'If you ask for the verified badge, the note you write is read by administrators only.'
          )}
        </li>
      </ul>
      <p>
        {t(
          'We do not sell your data, show advertising, or pass what you do on to an analytics service.'
        )}
      </p>
      <h2>{t('In your browser')}</h2>
      <p>
        {t(
          'Three cookies are needed: one keeps you signed in for up to seven days, one protects forms against forged requests, and one remembers for a year that you signed in with this browser, so that we can tell you about a sign-in from another. Signing in with Google or with a code adds one for a few minutes. Your browser also remembers your light or dark choice, the properties you looked at recently, the ones you are comparing, and your last five searches. Those never leave your device.'
        )}
      </p>
      <h2>{t('Photos')}</h2>
      <p>
        {t(
          'Photos you add are stored by Cloudinary, a photo hosting service, and removed there when you delete them. Your browser loads photos from there, or from another site that an owner linked to, and that site can see your network address.'
        )}
      </p>
      <h2>{t('Email')}</h2>
      <p>
        {t(
          'Emails are sent through Gmail, so Google handles your address and the text of the email. You get notices only after you confirm your address, and you can switch them off in Settings.'
        )}
      </p>
      <h2>{t('Signing in with Google')}</h2>
      <p>
        {t(
          'Only if you choose it: Google learns that you use UrbanNest, and tells us your name, your address and a number that stands for your Google account. We keep these with your account, and get no access to your mail, contacts or files.'
        )}
      </p>
      <h2>{t('Your password')}</h2>
      <p>
        {t(
          'A new password is looked up in the known leaks of Have I Been Pwned. That service gets five letters of a scrambled form of it, and never the password or who you are.'
        )}
      </p>
      <h2>{t('The security check')}</h2>
      <p>
        {t(
          'The forms to sign in, join and replace a password may use Cloudflare Turnstile to tell people from bots. It looks at your browser and your network address, not at what you type, and tells us only whether you passed.'
        )}
      </p>
      <h2>{t('The assistant')}</h2>
      <p>
        {t(
          'What you ask the assistant goes to Google’s Gemini, without phone numbers and email addresses in it and without who you are. Google may read it and use it to improve its products, so write nothing private there. We do not keep your questions.'
        )}
      </p>
      <h2>{t('Automatic checks')}</h2>
      <p>
        {t(
          'New listings and reviews are checked for fraud, insults and advertising. The text may go to Google’s Gemini for that, without phone numbers and email addresses, and Google may use it to improve its products. Only an administrator decides, and nothing is hidden by itself. Private messages are never checked.'
        )}
      </p>
      <h2>{t('Searching by voice')}</h2>
      <p>
        {t(
          'Only when you press the microphone: your browser turns your words into text, and may send the sound to its maker for that, such as Google or Apple. We get only the text.'
        )}
      </p>
      <h2>{t('Invitations')}</h2>
      <p>
        {t(
          'When a member invites you, we write to you once. We keep your address only in a scrambled form, so that we do not write again.'
        )}
      </p>
      <h2>{t('Maps')}</h2>
      <p>
        {t(
          'Maps come from OpenStreetMap. When a page shows one, your browser fetches the pictures from its servers, which see your network address and that you are on UrbanNest.'
        )}
      </p>
      <h2>{t('Removing it')}</h2>
      <p>
        {rich(
          'Delete your account in Settings and your profile, listings, bookings, reviews and ratings go with it at once. For anything else, write to <mail>us</mail>.',
          {
            mail: () => (
              <a className="link" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>
            ),
          }
        )}
      </p>
    </div>
  </div>
);

export default Privacy;
