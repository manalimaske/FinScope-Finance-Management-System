import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ACCOUNT_TYPES,
  COMMON_TIMEZONES,
  REPORTING_PERIODS,
  SUPPORTED_CURRENCIES,
} from '@finscope/shared/preferences';
import { toPaise } from '@finscope/shared/money';
import { completeSetup, skipSetup } from '../../api/setup.js';
import { getApiErrorMessage } from '../../api/client.js';
import { useAuth } from '../../auth/authContext.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import SelectField from '../../components/form/SelectField.jsx';
import TextField from '../../components/form/TextField.jsx';
import Button from '../../components/ui/Button.jsx';

export default function SetupWizardPage() {
  const { user, reload } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [currency, setCurrency] = useState(user?.preferences?.currency ?? 'INR');
  const [timezone, setTimezone] = useState(user?.preferences?.timezone ?? 'Asia/Kolkata');
  const [monthlyIncomeInput, setMonthlyIncomeInput] = useState('0');
  const [budgetStartDay, setBudgetStartDay] = useState('1');
  const [reportingPeriod, setReportingPeriod] = useState('calendar_month');
  const [notifications, setNotifications] = useState({
    budgetAlerts: true,
    weeklySummary: false,
    accountActivity: true,
  });

  const [accountName, setAccountName] = useState('Primary Bank');
  const [accountType, setAccountType] = useState('Bank');
  const [openingBalanceInput, setOpeningBalanceInput] = useState('0');

  async function handleSkip() {
    setError(null);
    setSubmitting(true);
    try {
      await skipSetup();
      reload();
      navigate('/app', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err));
      setSubmitting(false);
    }
  }

  async function handleFinish(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const incomePaise = toPaise(monthlyIncomeInput || '0', { allowNegative: false });
      const balancePaise = toPaise(openingBalanceInput || '0', {
        allowNegative: accountType === 'Credit Card',
      });

      await completeSetup({
        preferences: {
          currency,
          timezone,
          monthlyIncome: incomePaise,
          budgetStartDay: Number.parseInt(budgetStartDay, 10),
          reportingPeriod,
          theme: user?.preferences?.theme ?? 'system',
          notifications,
        },
        account: {
          name: accountName.trim(),
          type: accountType,
          openingBalance: balancePaise,
        },
      });

      reload();
      navigate('/app', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-8 sm:py-12">
      <div className="rounded-xl border border-text-muted/30 bg-surface p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center justify-between border-b border-text-muted/20 pb-4">
          <div>
            <span className="text-xs font-semibold tracking-wider text-primary uppercase">
              Step {step} of 3
            </span>
            <h1 className="text-xl font-bold text-text sm:text-2xl">
              {step === 1 && 'Welcome! Set Your Region'}
              {step === 2 && 'Financial Habits'}
              {step === 3 && 'Your First Account'}
            </h1>
          </div>
          <Button variant="secondary" size="sm" onClick={handleSkip} disabled={submitting}>
            Skip for now
          </Button>
        </div>

        {error ? <FormAlert className="mb-6">{error}</FormAlert> : null}

        {step === 1 && (
          <div className="space-y-5">
            <p className="text-sm text-text-muted">
              Choose your primary currency and local timezone for budgeting and period calculations.
            </p>
            <SelectField
              label="Primary Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              options={SUPPORTED_CURRENCIES.map((c) => ({
                value: c.code,
                label: `${c.code} (${c.symbol}) – ${c.name}`,
              }))}
            />
            <SelectField
              label="Timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              options={COMMON_TIMEZONES}
            />
            <div className="flex justify-end pt-4">
              <Button type="button" onClick={() => setStep(2)}>
                Continue
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <p className="text-sm text-text-muted">
              Specify your expected monthly income and how you prefer your monthly budget cycle to
              track.
            </p>
            <TextField
              label="Estimated Monthly Income"
              type="text"
              inputMode="decimal"
              value={monthlyIncomeInput}
              onChange={(e) => setMonthlyIncomeInput(e.target.value)}
              hint={`Enter amount in ${currency} (e.g. 50,000.00)`}
            />
            <TextField
              label="Budget Start Day of Month (1–28)"
              type="number"
              min="1"
              max="28"
              value={budgetStartDay}
              onChange={(e) => setBudgetStartDay(e.target.value)}
              hint="Day of each month your budget begins (typically salary day)"
            />
            <SelectField
              label="Reporting Cycle"
              value={reportingPeriod}
              onChange={(e) => setReportingPeriod(e.target.value)}
              options={REPORTING_PERIODS.map((p) => ({
                value: p,
                label:
                  p === 'calendar_month'
                    ? 'Calendar Month (1st to end)'
                    : 'Custom Period (From budget start day)',
              }))}
            />
            <div className="space-y-2 pt-2">
              <span className="block text-sm font-medium text-text">Notification Preferences</span>
              <label className="flex items-center gap-2 text-sm text-text">
                <input
                  type="checkbox"
                  checked={notifications.budgetAlerts}
                  onChange={(e) =>
                    setNotifications({ ...notifications, budgetAlerts: e.target.checked })
                  }
                  className="rounded border-text-muted"
                />
                Receive budget warnings when spending exceeds limits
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
                Receive weekly summary updates
              </label>
            </div>
            <div className="flex justify-between pt-4">
              <Button variant="secondary" type="button" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button type="button" onClick={() => setStep(3)}>
                Continue
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <form onSubmit={handleFinish} className="space-y-5">
            <p className="text-sm text-text-muted">
              Create your initial financial account to start recording transactions and balances.
            </p>
            <TextField
              label="Account Name"
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="e.g. HDFC Salary Account, Cash Wallet"
              required
            />
            <SelectField
              label="Account Type"
              value={accountType}
              onChange={(e) => setAccountType(e.target.value)}
              options={ACCOUNT_TYPES.map((t) => ({ value: t, label: t }))}
            />
            <TextField
              label="Opening Balance"
              type="text"
              inputMode="decimal"
              value={openingBalanceInput}
              onChange={(e) => setOpeningBalanceInput(e.target.value)}
              hint={`Current balance in ${currency}. ${
                accountType === 'Credit Card'
                  ? 'Credit cards allow negative amounts.'
                  : 'Must be zero or greater.'
              }`}
            />
            <div className="flex justify-between pt-4">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setStep(2)}
                disabled={submitting}
              >
                Back
              </Button>
              <Button type="submit" isLoading={submitting}>
                Finish Setup
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
