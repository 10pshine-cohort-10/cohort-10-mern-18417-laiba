/**
 * Label + input + optional hint + error message, wired up for screen readers:
 * - the label points at the input (htmlFor / id)
 * - aria-invalid is set when there is an error
 * - aria-describedby links the hint and error text to the input
 * All other props (type, value, onChange, autoComplete, …) go to the <input>.
 */
export default function FormField({ id, label, error, hint, ...inputProps }) {
  const hintId = hint ? `${id}-hint` : null;
  const errorId = error ? `${id}-error` : null;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="form-field">
      <label htmlFor={id} className="form-field__label">
        {label}
      </label>
      <input
        id={id}
        name={id}
        className="form-field__input"
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        {...inputProps}
      />
      {hint && (
        <p id={hintId} className="form-field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="form-field__error">
          {error}
        </p>
      )}
    </div>
  );
}
