import { useState, useRef } from 'react';
import {
  COMMON_TIMEZONES,
  REPORTING_PERIODS,
  SUPPORTED_CURRENCIES,
} from '@finscope/shared/preferences';
import { toPaise, fromPaise } from '@finscope/shared/money';
import {
  updateProfile,
  uploadAvatar,
  deleteAvatar,
  changeEmail,
  exportUserData,
} from '../../api/profile.js';
import { getApiErrorMessage } from '../../api/client.js';
import { useAuth } from '../../auth/authContext.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import SelectField from '../../components/form/SelectField.jsx';
import TextField from '../../components/form/TextField.jsx';
import PasswordField from '../../components/form/PasswordField.jsx';
import Button from '../../components/ui/Button.jsx';

export default function ProfileSettingsPage() {
  const { user, reload } = useAuth();
  const fileInputRef = useRef(null);

  // Profile info state
  const [name, setName] = useState(user?.name ?? '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileAlert, setProfileAlert] = useState(null);

  // Avatar state
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarAlert, setAvatarAlert] = useState(null);

  // Preferences state
  const [currency, setCurrency] = useState(user?.preferences?.currency ?? 'INR');
  const [timezone, setTimezone] = useState(user?.preferences?.timezone ?? 'Asia/Kolkata');
  const [monthlyIncomeInput, setMonthlyIncomeInput] = useState(
    user?.preferences?.monthlyIncome ? fromPaise(user.preferences.monthlyIncome) : '0',
  );
  const [budgetStartDay, setBudgetStartDay] = useState(
    String(user?.preferences?.budgetStartDay ?? 1),
  );
  const [reportingPeriod, setReportingPeriod] = useState(
    user?.preferences?.reportingPeriod ?? 'calendar_month',
  );
  const [notifications, setNotifications] = useState({
    budgetAlerts: user?.preferences?.notifications?.budgetAlerts ?? true,
    weeklySummary: user?.preferences?.notifications?.weeklySummary ?? false,
    accountActivity: user?.preferences?.notifications?.accountActivity ?? true,
  });
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefAlert, setPrefAlert] = useState(null);

  // Change email state
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailAlert, setEmailAlert] = useState(null);

  // Data export state
  const [exporting, setExporting] = useState(false);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setProfileAlert(null);
    setProfileSaving(true);
    try {
      await updateProfile({ name });
      reload();
      setProfileAlert({ tone: 'success', message: 'Profile name updated successfully.' });
    } catch (err) {
      setProfileAlert({ tone: 'error', message: getApiErrorMessage(err) });
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarAlert(null);
    setAvatarLoading(true);

    const formData = new FormData();
    formData.append('avatar', file);

    try {
      await uploadAvatar(formData);
      reload();
      setAvatarAlert({ tone: 'success', message: 'Avatar updated successfully.' });
    } catch (err) {
      setAvatarAlert({ tone: 'error', message: getApiErrorMessage(err) });
    } finally {
      setAvatarLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleDeleteAvatar() {
    setAvatarAlert(null);
    setAvatarLoading(true);
    try {
      await deleteAvatar();
      reload();
      setAvatarAlert({ tone: 'success', message: 'Avatar removed.' });
    } catch (err) {
      setAvatarAlert({ tone: 'error', message: getApiErrorMessage(err) });
    } finally {
      setAvatarLoading(false);
    }
  }

  async function handleSavePreferences(e) {
    e.preventDefault();
    setPrefAlert(null);
    setPrefSaving(true);

    try {
      const incomePaise = toPaise(monthlyIncomeInput || '0', { allowNegative: false });
      await updateProfile({
        preferences: {
          currency,
          timezone,
          monthlyIncome: incomePaise,
          budgetStartDay: Number.parseInt(budgetStartDay, 10),
          reportingPeriod,
          notifications,
        },
      });
      reload();
      setPrefAlert({ tone: 'success', message: 'Financial preferences saved.' });
    } catch (err) {
      setPrefAlert({ tone: 'error', message: getApiErrorMessage(err) });
    } finally {
      setPrefSaving(false);
    }
  }

  async function handleChangeEmail(e) {
    e.preventDefault();
    setEmailAlert(null);
    setEmailSaving(true);

    try {
      const res = await changeEmail({ newEmail, password });
      setEmailAlert({
        tone: 'success',
        message: res?.message ?? 'Confirmation link sent to your new email.',
      });
      setNewEmail('');
      setPassword('');
    } catch (err) {
      setEmailAlert({ tone: 'error', message: getApiErrorMessage(err) });
    } finally {
      setEmailSaving(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      await exportUserData();
    } catch (err) {
      alert(`Export failed: ${getApiErrorMessage(err)}`);
    } finally {
      setExporting(false);
    }
  }

  const createdDateStr = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '–';

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-text">Profile & Preferences</h1>
        <p className="mt-1 text-sm text-text-muted">
          Manage your personal information, currency, budgeting cycles, and account data.
        </p>
      </div>

      {/* 1. Profile & Avatar Card */}
      <section className="rounded-xl border border-text-muted/30 bg-surface p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-text">Personal Details</h2>
        {avatarAlert ? (
          <FormAlert tone={avatarAlert.tone} className="mt-4">
            {avatarAlert.message}
          </FormAlert>
        ) : null}

        <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-primary/30 bg-surface-muted text-xl font-bold text-text">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} className="h-full w-full object-cover" />
            ) : (
              <span>{user?.name?.[0]?.toUpperCase() ?? 'U'}</span>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                onChange={handleAvatarUpload}
                className="hidden"
                id="avatar-upload-input"
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                isLoading={avatarLoading}
              >
                Upload new picture
              </Button>
              {user?.avatar ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleDeleteAvatar}
                  disabled={avatarLoading}
                  className="text-expense"
                >
                  Remove picture
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-text-muted">PNG or JPG up to 5 MB.</p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
          {profileAlert ? (
            <FormAlert tone={profileAlert.tone}>{profileAlert.message}</FormAlert>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <TextField
              label="Current Email"
              value={user?.email ?? ''}
              disabled
              hint="Verified email address"
            />
          </div>
          <p className="text-xs text-text-muted">Member since {createdDateStr}.</p>
          <div className="flex justify-end pt-2">
            <Button type="submit" isLoading={profileSaving}>
              Save Name
            </Button>
          </div>
        </form>
      </section>

      {/* 2. Financial Preferences Card */}
      <section className="rounded-xl border border-text-muted/30 bg-surface p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-text">Financial & Regional Preferences</h2>
        <p className="mt-1 text-sm text-text-muted">
          Currency, timezone, and budget parameters used across your reports.
        </p>

        {prefAlert ? (
          <FormAlert tone={prefAlert.tone} className="mt-4">
            {prefAlert.message}
          </FormAlert>
        ) : null}

        <form onSubmit={handleSavePreferences} className="mt-6 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField
              label="Primary Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              options={SUPPORTED_CURRENCIES.map((c) => ({
                value: c.code,
                label: `${c.code} (${c.symbol}) – ${c.name}`,
              }))}
              hint="Note: Once you have recorded transactions, currency cannot be changed."
            />
            <SelectField
              label="Local Timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              options={COMMON_TIMEZONES}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Monthly Income"
              type="text"
              inputMode="decimal"
              value={monthlyIncomeInput}
              onChange={(e) => setMonthlyIncomeInput(e.target.value)}
              hint="Base income for monthly budget planning."
            />
            <TextField
              label="Budget Cycle Start Day"
              type="number"
              min="1"
              max="28"
              value={budgetStartDay}
              onChange={(e) => setBudgetStartDay(e.target.value)}
              hint="Day of month your budget renews (1 to 28)."
            />
          </div>

          <SelectField
            label="Default Reporting Period"
            value={reportingPeriod}
            onChange={(e) => setReportingPeriod(e.target.value)}
            options={REPORTING_PERIODS.map((p) => ({
              value: p,
              label: p === 'calendar_month' ? 'Calendar Month' : 'Custom Period (From start day)',
            }))}
          />

          <div className="space-y-2 pt-2">
            <span className="block text-sm font-medium text-text">Email Notifications</span>
            <label className="flex items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                checked={notifications.budgetAlerts}
                onChange={(e) =>
                  setNotifications({ ...notifications, budgetAlerts: e.target.checked })
                }
                className="rounded border-text-muted"
              />
              Budget threshold alerts (e.g. 80% & 100% warnings)
            </label>
            <label className="flex items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                checked={notifications.weeklySummary}
                onChange={(e) =>
                  setNotifications({ ...notifications, weeklySummary: e.target.checked })
                }
                className="rounded border-text-muted"
              />
              Weekly financial activity digest
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" isLoading={prefSaving}>
              Save Preferences
            </Button>
          </div>
        </form>
      </section>

      {/* 3. Change Email Card */}
      <section className="rounded-xl border border-text-muted/30 bg-surface p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-text">Change Email Address</h2>
        <p className="mt-1 text-sm text-text-muted">
          A confirmation link will be sent to the new email address. Your email will not switch
          until you confirm it.
        </p>

        {emailAlert ? (
          <FormAlert tone={emailAlert.tone} className="mt-4">
            {emailAlert.message}
          </FormAlert>
        ) : null}

        <form onSubmit={handleChangeEmail} className="mt-6 space-y-4 max-w-lg">
          <TextField
            label="New Email Address"
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
          <PasswordField
            label="Current Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint="Required to verify this is you."
            required
          />
          <div className="pt-2">
            <Button type="submit" isLoading={emailSaving}>
              Send Confirmation Link
            </Button>
          </div>
        </form>
      </section>

      {/* 4. Data Export Card */}
      <section className="rounded-xl border border-text-muted/30 bg-surface p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-text">Export Your Data</h2>
            <p className="mt-1 text-sm text-text-muted">
              Download a complete JSON export of all your FinScope data, including profile,
              accounts, categories, and audit logs.
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={handleExport}
            isLoading={exporting}
            className="shrink-0"
          >
            Export All Data (JSON)
          </Button>
        </div>
      </section>
    </div>
  );
}
