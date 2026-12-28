import { Link } from 'react-router-dom';
import { Seo } from '../../components/Seo';
import { PageHeader } from '../../components/ui';
import { REPOSITORY } from '../../utils/options';
import { rich, t } from '../../i18n';

const STRONG = { strong: (text) => <strong>{text}</strong> };

const About = () => (
  <div className="wrap max-w-4xl py-10">
    <Seo
      title={t('About')}
      description={t(
        'UrbanNest connects tenants and owners in Bangladesh directly, with reviews on both sides.'
      )}
    />
    <PageHeader title={t('About UrbanNest')} />
    <div className="prose">
      <p>
        {t(
          'UrbanNest is a place to rent or lease homes, shops, commercial space and land in Bangladesh straight from their owners. There is no agent in the middle and no fee, for either side.'
        )}
      </p>
      <h2>{t('What we care about')}</h2>
      <ul>
        <li>
          {rich(
            '<strong>Reviews that mean something.</strong> Only someone whose approved booking has started can review a property, and only people who have had a booking together can rate each other.',
            STRONG
          )}
        </li>
        <li>
          {rich(
            '<strong>No double bookings.</strong> Two approved bookings can never share a day.',
            STRONG
          )}
        </li>
        <li>
          {rich(
            '<strong>Private by default.</strong> Tenants’ contact details are not shown to the public.',
            STRONG
          )}
        </li>
      </ul>
      <h2>{t('What it is not')}</h2>
      <p>
        {t(
          'UrbanNest does not own or inspect the properties, handle payments, or give legal advice. See a place yourself before you agree to anything.'
        )}
      </p>
      <h2>{t('Who makes it')}</h2>
      <p>
        {rich(
          'UrbanNest is built and looked after by Utsha Basak. The code is public under the MIT licence on <github>GitHub</github>. Questions are welcome on the <contact>contact page</contact>.',
          {
            github: (text) => (
              <a className="link" href={REPOSITORY}>
                {text}
              </a>
            ),
            contact: (text) => (
              <Link className="link" to="/contact">
                {text}
              </Link>
            ),
          }
        )}
      </p>
    </div>
  </div>
);

export default About;
