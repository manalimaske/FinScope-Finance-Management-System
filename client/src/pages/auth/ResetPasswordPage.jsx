import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { resetPassword } from '../../api/auth.js';
import { getApiErrorMessage } from '../../api/client.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import PasswordField from '../../components/form/PasswordField.jsx';
import Button from '../../components/ui/Button.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import TextLink from '../../components/ui/TextLink.jsx';
import { resetPasswordFormSchema } from '../../lib/authSchemas.js';
import { useHashToken } from '../../lib/useHashToken.js';
import AuthCard from './AuthCard.jsx';

export default function ResetPasswordPage() {
  const token = useHashToken();
  const [result, setResult] = useState(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  async function onSubmit({ password }) {
    setResult(null);
    try {
      await resetPassword({ token, password });
      setResult({ tone: 'success' });
    } catch (error) {
      setResult({ tone: 'error', message: getApiErrorMessage(error) });
    }
  }

  if (!token) {
    return (
      <AuthCard title="Choose a new password">
        <ErrorState
          title="This link is not valid"
          message="Reset links can be used once and expire after 1 hour."
        />
        <p className="mt-4 text-center text-sm">
          <TextLink to="/forgot-password">Request a new link</TextLink>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Choose a new password"
      description="You will be signed out on all devices after the change."
    >
      {result?.tone === 'success' ? (
        <div className="space-y-4">
          <FormAlert tone="success" title="Password updated">
            You can now sign in with your new password.
          </FormAlert>
          <TextLink to="/login">Continue to sign in</TextLink>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {result?.tone === 'error' ? (
            <FormAlert action={<TextLink to="/forgot-password">Request a new link</TextLink>}>
              {result.message}
            </FormAlert>
          ) : null}
          <PasswordField
            label="New password"
            autoComplete="new-password"
            hint="At least 8 characters, with a letter and a number."
            error={errors.password?.message}
            {...register('password')}
          />
          <PasswordField
            label="Confirm new password"
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <Button type="submit" className="w-full" isLoading={isSubmitting}>
            Update password
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
