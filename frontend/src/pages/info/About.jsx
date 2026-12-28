import { Link } from 'react-router-dom';
import { Seo } from '../../components/Seo';
import { PageHeader } from '../../components/ui';
import { REPOSITORY } from '../../utils/options';

const About = () => (
  <div className="wrap max-w-4xl py-10">
    <Seo
      title="About"
      description="UrbanNest connects tenants and owners in Bangladesh directly, with reviews on both sides."
    />
    <PageHeader title="About UrbanNest" />
    <div className="prose">
      <p>
        UrbanNest is a place to rent homes, shops, offices and land in Bangladesh straight from
        their owners. There is no agent in the middle and no fee, for either side.
      </p>
      <h2>What we care about</h2>
      <ul>
        <li>
          <strong>Reviews that mean something.</strong> Only someone whose approved stay has started
          can review a home, and only people who have had a booking together can rate each other.
        </li>
        <li>
          <strong>No double bookings.</strong> Two approved stays can never share a day.
        </li>
        <li>
          <strong>Private by default.</strong> Tenants’ contact details are not shown to the public.
        </li>
      </ul>
      <h2>What it is not</h2>
      <p>
        UrbanNest does not own or inspect the homes, handle payments, or write rental agreements.
        See a place yourself before you agree to anything.
      </p>
      <h2>Who makes it</h2>
      <p>
        UrbanNest is built and looked after by Utsha Basak. The code is public under the MIT licence
        on{' '}
        <a className="link" href={REPOSITORY}>
          GitHub
        </a>
        . Questions are welcome on the{' '}
        <Link className="link" to="/contact">
          contact page
        </Link>
        .
      </p>
    </div>
  </div>
);

export default About;
