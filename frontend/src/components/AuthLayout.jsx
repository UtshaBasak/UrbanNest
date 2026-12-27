import { Seo } from './Seo';

/** The sign-in and sign-up pages: the form, with a picture beside it on wide screens. */
export const AuthLayout = ({ title, intro, children }) => (
  <div className="wrap grid items-center gap-12 py-12 lg:grid-cols-2 lg:py-16">
    <Seo title={title} />
    <div className="mx-auto w-full max-w-md">
      <h1 className="text-3xl sm:text-4xl">{title}</h1>
      <p className="mt-2 mb-8 text-ink-muted">{intro}</p>
      {children}
    </div>
    <img
      src="/demo/house-1.svg"
      alt=""
      className="hidden aspect-[4/3] w-full rounded-3xl object-cover lg:block"
    />
  </div>
);
