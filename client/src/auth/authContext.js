import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

/**
 * { status: 'loading' | 'authenticated' | 'anonymous' | 'error', user, sessionExpired,
 *   signIn, signOut, signOutEverywhere, endSession, reload }
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return context;
}
