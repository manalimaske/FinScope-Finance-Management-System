const TONES = {
  error: 'border-expense/40 bg-expense/10',
  success: 'border-income/40 bg-income/10',
  info: 'border-border bg-surface-muted',
};

/** Form-level message (server errors, confirmations). Errors are announced immediately. */
export default function FormAlert({ tone = 'error', title, children, action, message }) {
  const content = children ?? message;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border px-4 py-3 text-sm text-text ${TONES[tone]}`}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      {content ? <div className={title ? 'mt-1' : ''}>{content}</div> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}
