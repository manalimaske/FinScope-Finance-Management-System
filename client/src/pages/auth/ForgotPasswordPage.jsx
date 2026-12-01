import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { forgotPassword } from '../../api/auth.js';
import { getApiErrorMessage } from '../../api/client.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import TextField from '../../components/form/TextField.jsx';
import Button from '../../components/ui/Button.jsx';
import TextLink from '../../components/ui/TextLink.jsx';
import { emailFormSchema } from '../../lib/authSchemas.js';
import AuthCard from './AuthCard.jsx';

export default function ForgotPasswordPage() {
  const [result, setResult] = useState(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(emailFormSchema), defaultValues: { email: '' } });

  async function onSubmit({ email }) {
    setResult(null);
    try {
      await forgotPassword(email);
      setResult({ tone: 'success' });
    } catch (error) {
      setResult({ tone: 'error', message: getApiErrorMessage(error) });
    }
  }

  return (
    <AuthCard
      title="Reset your password"
      description="Enter your email and we will send you a link to choose a new password."
      footer={<TextLink to="/login">Back to sign in</TextLink>}
    >
      {result?.tone === 'success' ? (
        <FormAlert tone="success" title="Check your email">
          If an account exists for that email, we have sent a reset link. It expires in 1 hour.
        </FormAlert>
      ) : (
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {result?.tone === 'error' ? <FormAlert>{result.message}</FormAlert> : null}
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <Button type="submit" className="w-full" isLoading={isSubmitting}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
