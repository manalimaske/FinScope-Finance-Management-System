import { Navigate, Outlet, useLocation } from 'react-router-dom';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import { useAuth } from './authContext.js';
import { homePathFor, loginPathFor } from './redirects.js';

function AuthPending() {
  const { status, reload } = useAuth();
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      {status === 'error' ? (
        <ErrorState
          title="Could not check your session"
          message="FinScope is not responding right now. Please try again."
          onRetry={reload}
        />
      ) : (
        <LoadingState label="Checking your session…" />
      )}
    </div>
  );
}

/** Renders child routes only for signed-in users with one of `roles`. */
export function RequireAuth({ roles }) {
  const { status, user, sessionExpired } = useAuth();
  const location = useLocation();

  if (status === 'loading' || status === 'error') return <AuthPending />;
  if (status === 'anonymous') {
    return <Navigate to={loginPathFor(location, { expired: sessionExpired })} replace />;
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={homePathFor(user)} replace />;
  }
  return <Outlet />;
}

/** Sign-in/up pages: signed-in users are sent to their home instead. */
export function GuestOnly() {
  const { status, user } = useAuth();
  if (status === 'loading') return <AuthPending />;
  if (status === 'authenticated') return <Navigate to={homePathFor(user)} replace />;
  return <Outlet />;
}
