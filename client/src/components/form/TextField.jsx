import { forwardRef, useId } from 'react';

export const inputClassName =
  'block h-11 w-full rounded-lg border bg-surface px-3 text-base text-text placeholder:text-text-muted transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:opacity-60 sm:text-sm';

/** Labelled input with hint and inline error, wired up for screen readers. */
const TextField = forwardRef(function TextField(
  { label, error, hint, className = '', trailing, id: providedId, ...inputProps },
  ref,
) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-text">
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
          // Field outlines need 3:1 against the card (WCAG 1.4.11); the decorative `border`
          // token is too faint, `text-muted` passes in both themes (see contrast.test.js).
          className={`${inputClassName} ${error ? 'border-expense' : 'border-text-muted'} ${
            trailing ? 'pr-12' : ''
          }`}
          {...inputProps}
        />
        {trailing ? (
          <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>
        ) : null}
      </div>
      {hint && !error ? (
        <p id={hintId} className="mt-1.5 text-xs text-text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="mt-1.5 text-sm text-expense">
          {error}
        </p>
      ) : null}
    </div>
  );
});

export default TextField;
