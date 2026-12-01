import { useEffect, useRef, useState } from 'react';
import { verifyEmail } from '../../api/auth.js';
import { getApiErrorMessage } from '../../api/client.js';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import TextLink from '../../components/ui/TextLink.jsx';
import FormAlert from '../../components/form/FormAlert.jsx';
import { useHashToken } from '../../lib/useHashToken.js';
import AuthCard from './AuthCard.jsx';

const INVALID_LINK = 'This link is invalid or has expired. Please request a new one.';

export default function VerifyEmailPage() {
  const token = useHashToken();
  const [state, setState] = useState(() =>
    token ? { status: 'verifying' } : { status: 'error', message: INVALID_LINK },
  );
  // Tokens are single-use: never send twice (React StrictMode runs effects twice).
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    verifyEmail(token)
      .then(() => setState({ status: 'verified' }))
      .catch((error) => setState({ status: 'error', message: getApiErrorMessage(error) }));
  }, [token]);

  return (
    <AuthCard title="Verify your email">
      {state.status === 'verifying' ? <LoadingState label="Verifying your email…" /> : null}
      {state.status === 'verified' ? (
        <div className="space-y-4">
          <FormAlert tone="success" title="Email verified">
            Your email is confirmed. You can now sign in.
          </FormAlert>
          <TextLink to="/login">Continue to sign in</TextLink>
        </div>
      ) : null}
      {state.status === 'error' ? (
        <div className="space-y-4">
          <ErrorState title="We could not verify your email" message={state.message} />
          <p className="text-center text-sm text-text-muted">
            Sign in with your email and password to get a new link.{' '}
            <TextLink to="/login">Go to sign in</TextLink>
          </p>
        </div>
      ) : null}
    </AuthCard>
  );
}
