import { createContext } from 'react';

/**
 * Shape of the value (provided by AuthProvider):
 * {
 *   user: object|null, token: string|null,
 *   isAuthenticated: boolean, initializing: boolean,
 *   login(credentials), signup(details), logout()
 * }
 * Read it with the useAuth() hook.
 */
export const AuthContext = createContext(null);
