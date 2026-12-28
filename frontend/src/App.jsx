import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Assistant } from './components/assistant/Assistant';
import { BackToTop } from './components/BackToTop';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { RequireRole } from './components/RequireRole';
import { Spinner } from './components/ui';
import { useAuth } from './context/AuthContext';
import { useLive } from './hooks/useLive';
import { useTheme } from './hooks/useTheme';
import { t } from './i18n';
import Home from './pages/Home';

// Home is in the first download; every other page is fetched when it is opened
const Properties = lazy(() => import('./pages/Properties'));
const PropertyDetails = lazy(() => import('./pages/PropertyDetails'));
const PropertyEditor = lazy(() => import('./pages/PropertyEditor'));
const PropertyReviews = lazy(() => import('./pages/PropertyReviews'));
const PropertyReviewNew = lazy(() => import('./pages/PropertyReviewNew'));
const Compare = lazy(() => import('./pages/Compare'));
const People = lazy(() => import('./pages/People'));
const OwnerProperties = lazy(() => import('./pages/OwnerProperties'));
const UserProfile = lazy(() => import('./pages/UserProfile'));
const UserRatings = lazy(() => import('./pages/UserRatings'));
const Login = lazy(() => import('./pages/account/Login'));
const Register = lazy(() => import('./pages/account/Register'));
const GoogleJoin = lazy(() => import('./pages/account/GoogleJoin'));
const ForgotPassword = lazy(() => import('./pages/account/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/account/ResetPassword'));
const ConfirmEmail = lazy(() => import('./pages/account/ConfirmEmail'));
const Settings = lazy(() => import('./pages/account/Settings'));
const Dashboard = lazy(() => import('./pages/account/Dashboard'));
const Favourites = lazy(() => import('./pages/account/Favourites'));
const SavedSearches = lazy(() => import('./pages/account/SavedSearches'));
const Messages = lazy(() => import('./pages/account/Messages'));
const Conversation = lazy(() => import('./pages/account/Conversation'));
const Agreement = lazy(() => import('./pages/account/Agreement'));
const Rent = lazy(() => import('./pages/account/Rent'));
const Viewings = lazy(() => import('./pages/account/Viewings'));
const Notifications = lazy(() => import('./pages/account/Notifications'));
const LeaveRequests = lazy(() => import('./pages/account/LeaveRequests'));
const LeaveRequestNew = lazy(() => import('./pages/account/LeaveRequestNew'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const HowItWorks = lazy(() => import('./pages/info/HowItWorks'));
const About = lazy(() => import('./pages/info/About'));
const Contact = lazy(() => import('./pages/info/Contact'));
const Privacy = lazy(() => import('./pages/info/Privacy'));
const Terms = lazy(() => import('./pages/info/Terms'));
const NotFound = lazy(() => import('./pages/NotFound'));

const MyProfile = () => {
  const { user } = useAuth();
  return <Navigate to={`/users/${user.id}`} replace />;
};
const MyDashboard = () => {
  const { user } = useAuth();
  return user.role === 'admin' ? <AdminDashboard /> : <Dashboard />;
};

const only = (page, ...roles) => <RequireRole roles={roles}>{page}</RequireRole>;

const App = () => {
  const { pathname } = useLocation();
  const { theme } = useTheme();
  const { user } = useAuth();
  useLive(user?.id);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="btn btn-primary fixed top-3 left-3 z-50 -translate-y-20 focus:translate-y-0"
      >
        {t('Skip to content')}
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<Spinner />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/properties" element={<Properties />} />
              <Route
                path="/properties/new"
                element={only(<PropertyEditor key="new" />, 'owner', 'admin')}
              />
              <Route path="/properties/:id" element={<PropertyDetails key={pathname} />} />
              <Route path="/property/:id" element={<PropertyDetails key={pathname} />} />
              <Route
                path="/properties/:id/edit"
                element={only(<PropertyEditor />, 'owner', 'admin')}
              />
              <Route path="/properties/:id/reviews" element={<PropertyReviews />} />
              <Route path="/property/:id/reviews" element={<PropertyReviews />} />
              <Route
                path="/properties/:id/reviews/new"
                element={only(<PropertyReviewNew />, 'tenant')}
              />
              <Route path="/compare" element={<Compare />} />
              <Route path="/owners" element={<People key="owners" role="owner" />} />
              <Route path="/tenants" element={<People key="tenants" role="tenant" />} />
              <Route path="/owners/:id/properties" element={<OwnerProperties />} />
              <Route path="/users/:id" element={<UserProfile key={pathname} />} />
              <Route path="/users/:id/ratings" element={<UserRatings />} />

              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/register/google" element={<GoogleJoin />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/confirm-email" element={<ConfirmEmail />} />
              <Route path="/dashboard" element={only(<MyDashboard />)} />
              <Route path="/profile-status" element={only(<MyProfile />)} />
              <Route path="/profile-settings" element={only(<Settings />)} />
              <Route path="/favourites" element={only(<Favourites />, 'tenant')} />
              <Route path="/saved-searches" element={only(<SavedSearches />, 'tenant')} />
              <Route path="/messages" element={only(<Messages />, 'tenant', 'owner')} />
              <Route
                path="/messages/:bookingId"
                element={only(<Conversation key={pathname} />, 'tenant', 'owner')}
              />
              <Route
                path="/bookings/:bookingId/agreement"
                element={only(<Agreement key={pathname} />, 'tenant', 'owner')}
              />
              <Route
                path="/bookings/:bookingId/rent"
                element={only(<Rent key={pathname} />, 'tenant', 'owner')}
              />
              <Route path="/viewings" element={only(<Viewings />, 'tenant', 'owner')} />
              <Route path="/notifications" element={only(<Notifications />)} />
              <Route path="/leave-requests" element={only(<LeaveRequests />)} />
              <Route path="/leave-requests/new" element={only(<LeaveRequestNew />, 'tenant')} />

              <Route path="/how-it-works" element={<HowItWorks />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
      <BackToTop />
      <Assistant />
      <Footer />
      <Toaster theme={theme} richColors closeButton position="top-center" />
    </div>
  );
};

export default App;
