import { Link, useLocation, useNavigate } from 'react-router-dom';

import ErrorAlert from '../components/ErrorAlert';
import FormField from '../components/FormField';
import { useAuth } from '../hooks/useAuth';
import { useForm } from '../hooks/useForm';
import { getRedirectPath } from '../utils/redirect';
import { validateLoginForm } from '../utils/validators';

const INITIAL_VALUES = { email: '', password: '' };

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { values, fieldErrors, formError, submitting, handleChange, handleSubmit } = useForm(
    INITIAL_VALUES,
    validateLoginForm
  );

  const onSubmit = handleSubmit(async ({ email, password }) => {
    await login({ email: email.trim(), password });
    // Back to the page the user originally wanted (remembered by ProtectedRoute), or "/".
    // void: navigate() has nothing to wait for with BrowserRouter; void marks that on purpose.
    void navigate(getRedirectPath(location.state), { replace: true });
  });

  return (
    <section className="auth-page">
      <div className="card auth-card">
        <h1>Log in</h1>
        <p className="muted">Welcome back! Log in to see your notes.</p>

        <ErrorAlert message={formError?.message} requestId={formError?.requestId} />

        <form className="form" onSubmit={onSubmit} noValidate>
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
            autoComplete="current-password"
            value={values.password}
            onChange={handleChange}
            error={fieldErrors.password}
            disabled={submitting}
          />

          <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
            {submitting ? 'Logging in…' : 'Log in'}
          </button>
        </form>

        <p className="auth-card__footer">
          No account yet? <Link to="/signup">Sign up</Link>
        </p>
      </div>
    </section>
  );
}
