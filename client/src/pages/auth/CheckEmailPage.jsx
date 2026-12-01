import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { resendVerification } from '../../api/auth.js';
import { getApiErrorMessage } from '../../api/client.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import Button from '../../components/ui/Button.jsx';
import TextLink from '../../components/ui/TextLink.jsx';
import AuthCard from './AuthCard.jsx';

export default function CheckEmailPage() {
  const email = useLocation().state?.email ?? null;
  const [status, setStatus] = useState({ state: 'idle', message: null });

  async function resend() {
    setStatus({ state: 'sending', message: null });
    try {
      await resendVerification(email);
      setStatus({ state: 'sent', message: null });
    } catch (error) {
      setStatus({ state: 'error', message: getApiErrorMessage(error) });
    }
  }

  return (
    <AuthCard
      title="Check your email"
      description={
        email
          ? `If ${email} can be used for FinScope, we have sent it a link to continue.`
          : 'If the details were valid, we have sent you an email with a link to continue.'
      }
      footer={<TextLink to="/login">Back to sign in</TextLink>}
    >
      <div className="space-y-4 text-sm text-text">
        <p>The link expires in 24 hours. Remember to check your spam folder.</p>
        {status.state === 'sent' ? (
          <FormAlert tone="success">We sent a new link. Please check your inbox.</FormAlert>
        ) : null}
        {status.state === 'error' ? <FormAlert>{status.message}</FormAlert> : null}
        {email ? (
          <Button
            variant="secondary"
            className="w-full"
            isLoading={status.state === 'sending'}
            disabled={status.state === 'sent'}
            onClick={resend}
          >
            Resend the link
          </Button>
        ) : null}
      </div>
    </AuthCard>
  );
}
