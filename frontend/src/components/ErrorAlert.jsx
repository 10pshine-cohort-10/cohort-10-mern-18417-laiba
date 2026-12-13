/**
 * Error box for form/API errors. role="alert" makes screen readers announce it.
 * Renders nothing when there is no message.
 */
export default function ErrorAlert({ message, requestId }) {
  if (!message) {
    return null;
  }

  return (
    <div className="alert alert--error" role="alert">
      <p className="alert__message">{message}</p>
      {requestId && <p className="alert__meta">Reference: {requestId}</p>}
    </div>
  );
}
