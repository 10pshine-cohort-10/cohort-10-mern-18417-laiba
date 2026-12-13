import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import App from '../../src/App';
import AuthProvider from '../../src/context/AuthProvider';

/**
 * Renders the whole app (real routes, real AuthProvider) at the given URL.
 * Mock the API layer in the test file, e.g. jest.mock('../api/authApi').
 * @param {Array<string|object>} initialEntries  e.g. ['/login'] or [{ pathname, state }]
 */
export function renderApp(initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
}
