import { useEffect, useState } from 'react';
import { fromPaise, toPaise } from '@finscope/shared/money';
import { MAX_TRANSACTION_ATTACHMENTS } from '@finscope/shared/transactions';
import { listAccounts } from '../../api/accounts.js';
import { listCategories } from '../../api/categories.js';
import {
  createTransaction,
  deleteAttachment,
  updateTransaction,
  uploadAttachment,
} from '../../api/transactions.js';
import FormAlert from '../form/FormAlert.jsx';
import SelectField from '../form/SelectField.jsx';
import TextField from '../form/TextField.jsx';
import Button from '../ui/Button.jsx';

export default function TransactionModal({
  isOpen,
  onClose,
  onSuccess,
  transaction = null, // null for create, transaction object for edit
  defaultType = 'expense',
}) {
  const isEditing = Boolean(transaction);

  const [type, setType] = useState(transaction?.type || defaultType);
  const [amount, setAmount] = useState(
    transaction?.amount ? String(fromPaise(transaction.amount)) : '',
  );
  const [accountId, setAccountId] = useState(
    transaction?.account?.id || transaction?.accountId || '',
  );
  const [toAccountId, setToAccountId] = useState(
    transaction?.toAccount?.id || transaction?.toAccountId || '',
  );
  const [categoryId, setCategoryId] = useState(
    transaction?.category?.id || transaction?.categoryId || '',
  );
  const [date, setDate] = useState(() => {
    if (transaction?.date) {
      return new Date(transaction.date).toISOString().slice(0, 10);
    }
    return new Date().toISOString().slice(0, 10);
  });
  const [description, setDescription] = useState(transaction?.description || '');
  const [notes, setNotes] = useState(transaction?.notes || '');
  const [attachments, setAttachments] = useState(transaction?.attachments || []);

  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Load active accounts and categories
  useEffect(() => {
    let active = true;
    Promise.all([listAccounts({ archived: 'false' }), listCategories({ archived: 'false' })])
      .then(([accData, catData]) => {
        if (active) {
          const accs = accData.accounts || [];
          const cats = catData.categories || [];
          setAccounts(accs);
          setCategories(cats);

          if (!isEditing) {
            setAccountId((prev) => (prev ? prev : accs[0]?._id || accs[0]?.id || ''));
            setCategoryId((prev) => {
              if (prev) return prev;
              const matching = cats.find((c) =>
                type === 'income' ? c.type === 'income' : c.type === 'expense',
              );
              return matching ? matching.id || matching._id : '';
            });
          }
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isEditing, type]);

  function handleTypeChange(newType) {
    setType(newType);
    if (newType === 'transfer') {
      setCategoryId('');
    } else {
      const allowedCategories = categories.filter((c) =>
        newType === 'income' ? c.type === 'income' : c.type === 'expense',
      );
      if (
        allowedCategories.length > 0 &&
        (!categoryId || !allowedCategories.some((c) => c.id === categoryId))
      ) {
        setCategoryId(allowedCategories[0].id);
      }
    }
  }

  if (!isOpen) return null;

  const relevantCategories = categories.filter((c) =>
    type === 'income' ? c.type === 'income' : c.type === 'expense',
  );

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (attachments.length >= MAX_TRANSACTION_ATTACHMENTS) {
      setError(`Cannot attach more than ${MAX_TRANSACTION_ATTACHMENTS} receipts.`);
      return;
    }

    setIsUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await uploadAttachment(formData);
      setAttachments((prev) => [...prev, res.attachment]);
      e.target.value = ''; // Reset input
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to upload receipt.');
    } finally {
      setIsUploading(false);
    }
  }

  async function handleRemoveAttachment(attId) {
    try {
      await deleteAttachment(attId);
    } catch {
      // Ignore delete failure if it wasn't yet persisted
    }
    setAttachments((prev) => prev.filter((a) => (a.id || a) !== attId));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    const parsedAmount = parseFloat(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid amount greater than 0.');
      return;
    }

    if (!description.trim()) {
      setError('Description is required.');
      return;
    }

    if (!accountId) {
      setError('Account is required.');
      return;
    }

    if (type === 'transfer') {
      if (!toAccountId) {
        setError('Destination account is required for transfers.');
        return;
      }
      if (accountId === toAccountId) {
        setError('Source and destination accounts must be different.');
        return;
      }
    } else {
      if (!categoryId) {
        setError('Category is required.');
        return;
      }
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    if (date > todayStr) {
      setError('Future-dated transactions are not allowed.');
      return;
    }

    setIsSubmitting(true);

    const payload = {
      type,
      amount: toPaise(parsedAmount),
      accountId,
      date: new Date(date).toISOString(),
      description: description.trim(),
      notes: notes.trim() || null,
      attachments: attachments.map((a) => a.id || a),
    };

    if (type === 'transfer') {
      payload.toAccountId = toAccountId;
    } else {
      payload.categoryId = categoryId;
    }

    try {
      if (isEditing) {
        await updateTransaction(transaction.id, payload);
      } else {
        await createTransaction(payload);
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to save transaction.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-text">
            {isEditing ? 'Edit Transaction' : 'New Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-text-muted hover:bg-surface-muted hover:text-text"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error ? <FormAlert message={error} /> : null}

          {/* Type Selector Tabs */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
              Type
            </span>
            <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-surface-muted p-1">
              {[
                { id: 'expense', label: 'Expense', color: 'text-red-600' },
                { id: 'income', label: 'Income', color: 'text-emerald-600' },
                { id: 'transfer', label: 'Transfer', color: 'text-indigo-600' },
                { id: 'refund', label: 'Refund', color: 'text-amber-600' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleTypeChange(t.id)}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    type === t.id
                      ? `bg-surface ${t.color} shadow-sm font-semibold`
                      : 'text-text-muted hover:text-text'
                  }`}
                  data-testid={`tx-type-${t.id}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Amount & Date */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label="Amount"
              id="tx-amount-input"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              data-testid="tx-amount-input"
            />

            <TextField
              label="Date"
              id="tx-date-input"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              data-testid="tx-date-input"
            />
          </div>

          {/* Accounts */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label={type === 'transfer' ? 'From Account' : 'Account'}
              id="tx-account-select"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              required
              data-testid="tx-account-select"
            >
              <option value="">Select account</option>
              {accounts.map((acc) => (
                <option key={acc._id || acc.id} value={acc._id || acc.id}>
                  {acc.name} ({acc.type})
                </option>
              ))}
            </SelectField>

            {type === 'transfer' ? (
              <SelectField
                label="To Account"
                id="tx-to-account-select"
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
                required
                data-testid="tx-to-account-select"
              >
                <option value="">Select destination</option>
                {accounts
                  .filter((a) => (a._id || a.id) !== accountId)
                  .map((acc) => (
                    <option key={acc._id || acc.id} value={acc._id || acc.id}>
                      {acc.name} ({acc.type})
                    </option>
                  ))}
              </SelectField>
            ) : (
              <SelectField
                label="Category"
                id="tx-category-select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
                data-testid="tx-category-select"
              >
                <option value="">Select category</option>
                {relevantCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </SelectField>
            )}
          </div>

          {/* Description */}
          <TextField
            label="Description"
            id="tx-desc-input"
            placeholder="e.g. Weekly Groceries"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            maxLength={200}
            data-testid="tx-desc-input"
          />

          {/* Notes */}
          <div>
            <label htmlFor="tx-notes-input" className="block text-sm font-medium text-text">
              Notes (Optional)
            </label>
            <textarea
              id="tx-notes-input"
              rows={2}
              placeholder="Additional details or tags..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              className="mt-1 block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Attachments / Receipts */}
          <div>
            <span className="block text-sm font-medium text-text">
              Receipt Attachments ({attachments.length}/{MAX_TRANSACTION_ATTACHMENTS})
            </span>
            <div className="mt-2 space-y-2">
              {attachments.map((att) => {
                const attId = att.id || att;
                const name = att.originalName || 'Receipt';
                return (
                  <div
                    key={attId}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-muted/30 px-3 py-2 text-xs text-text"
                  >
                    <span className="truncate max-w-[80%]">{name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(attId)}
                      className="text-red-500 hover:text-red-700 font-semibold ml-2"
                      title="Remove receipt"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}

              {attachments.length < MAX_TRANSACTION_ATTACHMENTS ? (
                <label className="flex cursor-pointer items-center justify-center rounded-lg border border-dashed border-border bg-surface px-4 py-3 text-xs font-medium text-text-muted hover:border-primary hover:text-text">
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={handleFileUpload}
                    disabled={isUploading}
                    className="hidden"
                    data-testid="tx-receipt-input"
                  />
                  {isUploading ? 'Uploading receipt...' : '+ Attach Receipt (JPG, PNG, PDF ≤ 5MB)'}
                </label>
              ) : null}
            </div>
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || isUploading}
              data-testid="save-transaction-btn"
            >
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Transaction'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
