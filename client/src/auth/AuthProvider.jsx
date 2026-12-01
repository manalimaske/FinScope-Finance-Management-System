import { useCallback, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/auth.js';
import { SESSION_EXPIRED_EVENT, getApiErrorCode } from '../api/client.js';
import { AuthContext } from './authContext.js';

const SIGNED_OUT = { status: 'anonymous', user: null, sessionExpired: false };

/**
 * Knows who is signed in. On load it asks the API (/auth/me), which transparently
 * refreshes an expired access token. When the session ends elsewhere (refresh failed),
 * it switches to signed-out and remembers that the session expired.
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, sessionExpired: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    authApi
      .getMe()
      .then((user) => {
        if (active) setState({ status: 'authenticated', user, sessionExpired: false });
      })
      .catch((error) => {
        if (!active) return;
        const status = error?.response?.status;
        setState(
          status === 401 ? SIGNED_OUT : { status: 'error', user: null, sessionExpired: false },
        );
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  useEffect(() => {
    const onExpired = () =>
      setState((current) =>
        current.status === 'authenticated'
          ? { status: 'anonymous', user: null, sessionExpired: true }
          : current,
      );
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const signIn = useCallback(async (credentials) => {
    const { user } = await authApi.login(credentials);
    setState({ status: 'authenticated', user, sessionExpired: false });
    return user;
  }, []);

  /** Clears local state after the server already ended the session (deactivate, delete). */
  const endSession = useCallback(() => setState(SIGNED_OUT), []);

  /**
   * Always signs out locally. Returns false if the server could not be told (offline);
   * the access cookie then expires on its own within 15 minutes.
   */
  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
      return true;
    } catch {
      return false;
    } finally {
      setState(SIGNED_OUT);
    }
  }, []);

  const signOutEverywhere = useCallback(async () => {
    try {
      await authApi.logoutAll();
    } catch (error) {
      // Already signed out on the server: nothing left to revoke.
      if (getApiErrorCode(error) !== 'UNAUTHENTICATED') throw error;
    }
    setState(SIGNED_OUT);
  }, []);

  const reload = useCallback(() => {
    setState((current) => ({ ...current, status: 'loading' }));
    setAttempt((value) => value + 1);
  }, []);

  const value = useMemo(
    () => ({ ...state, signIn, signOut, signOutEverywhere, endSession, reload }),
    [state, signIn, signOut, signOutEverywhere, endSession, reload],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
