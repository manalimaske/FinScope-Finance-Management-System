import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { changePassword, deactivateAccount, deleteAccount } from '../../api/auth.js';
import { getApiErrorMessage } from '../../api/client.js';
import { useAuth } from '../../auth/authContext.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import PasswordField from '../../components/form/PasswordField.jsx';
import TextField from '../../components/form/TextField.jsx';
import Button from '../../components/ui/Button.jsx';
import {
  changePasswordFormSchema,
  confirmPasswordFormSchema,
  deleteAccountFormSchema,
} from '../../lib/authSchemas.js';

function Section({ title, description, children, danger = false }) {
  const headingId = `section-${title.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <section
      aria-labelledby={headingId}
      className={`rounded-xl border bg-surface p-5 sm:p-6 ${danger ? 'border-expense/50' : 'border-border'}`}
    >
      <h2 id={headingId} className="text-lg font-semibold">
        {title}
      </h2>
      {description ? <p className="mt-1 text-sm text-text-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function ChangePasswordForm() {
  const [result, setResult] = useState(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  async function onSubmit({ currentPassword, newPassword }) {
    setResult(null);
    try {
      await changePassword({ currentPassword, newPassword });
      reset();
      setResult({ tone: 'success' });
    } catch (error) {
      setResult({ tone: 'error', message: getApiErrorMessage(error) });
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="max-w-md space-y-4">
      {result?.tone === 'success' ? (
        <FormAlert tone="success">
          Password changed. You have been signed out on your other devices.
        </FormAlert>
      ) : null}
      {result?.tone === 'error' ? <FormAlert>{result.message}</FormAlert> : null}
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        {...register('currentPassword')}
      />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        hint="At least 8 characters, with a letter and a number."
        error={errors.newPassword?.message}
        {...register('newPassword')}
      />
      <PasswordField
        label="Confirm new password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
      <Button type="submit" isLoading={isSubmitting}>
        Change password
      </Button>
    </form>
  );
}

function SignOutEverywhere() {
  const { signOutEverywhere } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({ busy: false, message: null });

  async function onClick() {
    setState({ busy: true, message: null });
    try {
      await signOutEverywhere();
      navigate('/login', { replace: true });
    } catch (error) {
      setState({ busy: false, message: getApiErrorMessage(error) });
    }
  }

  return (
    <div className="space-y-3">
      {state.message ? <FormAlert>{state.message}</FormAlert> : null}
      <Button variant="secondary" isLoading={state.busy} onClick={onClick}>
        Sign out of all devices
      </Button>
    </div>
  );
}

function DeactivateAccount() {
  const { endSession } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(confirmPasswordFormSchema),
    defaultValues: { password: '' },
  });

  async function onSubmit({ password }) {
    setServerError(null);
    try {
      await deactivateAccount(password);
      endSession();
      navigate('/login', { replace: true });
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  }

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Deactivate account
      </Button>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="max-w-md space-y-4">
      {serverError ? <FormAlert>{serverError}</FormAlert> : null}
      <PasswordField
        label="Confirm with your password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" isLoading={isSubmitting}>
          Deactivate my account
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function DeleteAccount() {
  const { endSession } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(deleteAccountFormSchema),
    defaultValues: { password: '', confirmation: '' },
  });

  async function onSubmit({ password }) {
    setServerError(null);
    try {
      await deleteAccount(password);
      endSession();
      navigate('/', { replace: true });
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  }

  if (!open) {
    return (
      <Button variant="secondary" className="text-expense" onClick={() => setOpen(true)}>
        Delete account permanently
      </Button>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="max-w-md space-y-4">
      <FormAlert title="This cannot be undone">
        All your accounts, transactions, budgets, goals and settings will be erased.
      </FormAlert>
      {serverError ? <FormAlert>{serverError}</FormAlert> : null}
      <PasswordField
        label="Your password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <TextField
        label="Type DELETE to confirm"
        autoComplete="off"
        autoCapitalize="characters"
        error={errors.confirmation?.message}
        {...register('confirmation')}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" isLoading={isSubmitting}>
          Delete everything
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export default function SecuritySettingsPage() {
  useEffect(() => {
    document.title = 'Security · FinScope';
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Security</h1>
        <p className="mt-1 text-sm text-text-muted">
          Manage your password, signed-in devices and account.
        </p>
      </div>
      <Section
        title="Change password"
        description="Other devices will be signed out after the change."
      >
        <ChangePasswordForm />
      </Section>
      <Section
        title="Signed-in devices"
        description="Sign out everywhere, including this device, if you think someone else has access."
      >
        <SignOutEverywhere />
      </Section>
      <Section
        title="Deactivate account"
        description="Hide your account and sign out everywhere. Sign in again any time to reactivate it."
      >
        <DeactivateAccount />
      </Section>
      <Section
        danger
        title="Delete account"
        description="Permanently erase your account and all of your data."
      >
        <DeleteAccount />
      </Section>
    </div>
  );
}
