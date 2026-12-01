import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { resendVerification } from '../../api/auth.js';
import { getApiErrorCode, getApiErrorMessage } from '../../api/client.js';
import { useAuth } from '../../auth/authContext.js';
import { homePathFor, safeNextPath } from '../../auth/redirects.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import PasswordField from '../../components/form/PasswordField.jsx';
import TextField from '../../components/form/TextField.jsx';
import Button from '../../components/ui/Button.jsx';
import TextLink from '../../components/ui/TextLink.jsx';
import { loginFormSchema } from '../../lib/authSchemas.js';
import AuthCard from './AuthCard.jsx';

export default function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [problem, setProblem] = useState(null);
  const [resendState, setResendState] = useState('idle');

  const registered = location.state?.registered;
  const initialEmail = location.state?.email ?? '';

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: initialEmail, password: '' },
  });

  async function attempt(values, reactivate = false) {
    setProblem(null);
    try {
      const user = await signIn({ ...values, ...(reactivate ? { reactivate: true } : {}) });
      navigate(safeNextPath(searchParams.get('next'), homePathFor(user)), { replace: true });
    } catch (error) {
      setProblem({ code: getApiErrorCode(error), message: getApiErrorMessage(error) });
    }
  }

  async function resend() {
    setResendState('sending');
    try {
      await resendVerification(getValues('email'));
      setResendState('sent');
    } catch (error) {
      setResendState('idle');
      setProblem({ code: getApiErrorCode(error), message: getApiErrorMessage(error) });
    }
  }

  const expired = searchParams.get('reason') === 'expired';

  return (
    <AuthCard
      title="Sign in"
      description="Welcome back. Sign in to manage your money."
      footer={
        <>
          New to FinScope? <TextLink to="/register">Create an account</TextLink>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit((values) => attempt(values))} className="space-y-4">
        {registered && !problem ? (
          <FormAlert tone="success">
            Account created successfully! You can now sign in with your credentials.
          </FormAlert>
        ) : null}
        {expired && !problem ? (
          <FormAlert tone="info">Your session has ended. Please sign in again.</FormAlert>
        ) : null}

        {problem?.code === 'REACTIVATION_REQUIRED' ? (
          <FormAlert
            tone="info"
            title="Reactivate your account?"
            action={
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  isLoading={isSubmitting}
                  onClick={handleSubmit((values) => attempt(values, true))}
                >
                  Reactivate and sign in
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setProblem(null)}>
                  Cancel
                </Button>
              </div>
            }
          >
            You deactivated this account. Reactivating restores access to all your data.
          </FormAlert>
        ) : null}

        {problem && problem.code !== 'REACTIVATION_REQUIRED' ? (
          <FormAlert
            action={
              problem.code === 'EMAIL_NOT_VERIFIED' ? (
                resendState === 'sent' ? (
                  <p>We sent a new verification link. Please check your inbox.</p>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={resendState === 'sending'}
                    onClick={resend}
                  >
                    Send a new verification link
                  </Button>
                )
              ) : null
            }
          >
            {problem.message}
          </FormAlert>
        ) : null}

        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="flex justify-end">
          <TextLink to="/forgot-password" className="text-sm">
            Forgot password?
          </TextLink>
        </div>
        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          Sign in
        </Button>
      </form>
    </AuthCard>
  );
}
