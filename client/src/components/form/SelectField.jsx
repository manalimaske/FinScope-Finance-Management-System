import { forwardRef, useId } from 'react';
import { inputClassName } from './TextField.jsx';

const SelectField = forwardRef(function SelectField(
  { label, error, hint, className = '', options = [], id: providedId, children, ...selectProps },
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
      <select
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        className={`${inputClassName} ${error ? 'border-expense' : 'border-text-muted'}`}
        {...selectProps}
      >
        {options.map((opt) => (
          <option key={opt.value ?? opt} value={opt.value ?? opt}>
            {opt.label ?? opt}
          </option>
        ))}
        {children}
      </select>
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

export default SelectField;
