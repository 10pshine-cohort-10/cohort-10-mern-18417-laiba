import { Link, useNavigate } from 'react-router-dom';

import ErrorAlert from '../components/ErrorAlert';
import FormField from '../components/FormField';
import { useAuth } from '../hooks/useAuth';
import { useForm } from '../hooks/useForm';
import { PASSWORD_MIN, validateSignupForm } from '../utils/validators';

const INITIAL_VALUES = { name: '', email: '', password: '', confirmPassword: '' };

export default function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const { values, fieldErrors, formError, submitting, handleChange, handleSubmit } = useForm(
    INITIAL_VALUES,
    validateSignupForm
  );

  const onSubmit = handleSubmit(async ({ name, email, password }) => {
    // confirmPassword is only checked here; it is never sent to the server.
    await signup({ name: name.trim(), email: email.trim(), password });
    // void: navigate() has nothing to wait for with BrowserRouter; void marks that on purpose.
    void navigate('/', { replace: true });
  });

  return (
    <section className="auth-page">
      <div className="card auth-card">
        <h1>Create an account</h1>
        <p className="muted">Sign up to start writing notes.</p>

        <ErrorAlert message={formError?.message} requestId={formError?.requestId} />

        <form className="form" onSubmit={onSubmit} noValidate>
          <FormField
            id="name"
            label="Name"
            type="text"
            autoComplete="name"
            value={values.name}
            onChange={handleChange}
            error={fieldErrors.name}
            disabled={submitting}
          />
          <FormField
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={values.email}
            onChange={handleChange}
            error={fieldErrors.email}
            disabled={submitting}
          />
          <FormField
            id="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            hint={`At least ${PASSWORD_MIN} characters.`}
            value={values.password}
            onChange={handleChange}
            error={fieldErrors.password}
            disabled={submitting}
          />
          <FormField
            id="confirmPassword"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={handleChange}
            error={fieldErrors.confirmPassword}
            disabled={submitting}
          />

          <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="auth-card__footer">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </section>
  );
}
