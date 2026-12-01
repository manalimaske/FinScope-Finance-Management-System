import axios from 'axios';

export const SESSION_EXPIRED_EVENT = 'finscope:session-expired';
export const CSRF_HEADER = 'X-CSRF-Token';
export const CSRF_PATH = '/csrf-token';
export const REFRESH_PATH = '/auth/refresh';

const SAFE_METHODS = new Set(['get', 'head', 'options']);

/**
 * Axios instance for the FinScope API.
 * - Sends cookies (withCredentials) and the CSRF token on state-changing requests.
 * - On 403 CSRF_INVALID it fetches a fresh token and retries once.
 * - On 401 it refreshes the session once (shared by concurrent requests) and retries once;
 *   if that fails it calls onSessionExpired. Requests with `skipAuthRefresh: true`
 *   (login, refresh itself) never trigger a refresh.
 */
export function createApiClient({ baseURL, adapter, onSessionExpired = () => {} } = {}) {
  const api = axios.create({
    baseURL,
    adapter,
    withCredentials: true,
    timeout: 15_000,
    headers: { Accept: 'application/json' },
  });

  let csrfToken = null;
  let csrfRequest = null;
  let refreshRequest = null;

  function fetchCsrfToken() {
    if (!csrfRequest) {
      csrfRequest = api
        .get(CSRF_PATH, { skipAuthRefresh: true })
        .then((response) => {
          csrfToken = response.data.data.csrfToken;
          return csrfToken;
        })
        .finally(() => {
          csrfRequest = null;
        });
    }
    return csrfRequest;
  }

  function refreshSession() {
    if (!refreshRequest) {
      refreshRequest = api.post(REFRESH_PATH, undefined, { skipAuthRefresh: true }).finally(() => {
        refreshRequest = null;
      });
    }
    return refreshRequest;
  }

  api.interceptors.request.use(async (config) => {
    const method = (config.method ?? 'get').toLowerCase();
    if (!SAFE_METHODS.has(method)) {
      const token = csrfToken ?? (await fetchCsrfToken());
      config.headers.set(CSRF_HEADER, token);
    }
    return config;
  });

  api.interceptors.response.use(
    (response) => response,
    async (error) => {
      const { config, response } = error;
      if (!config || !response) {
        throw error;
      }

      if (
        response.status === 403 &&
        response.data?.error?.code === 'CSRF_INVALID' &&
        !config.csrfRetried
      ) {
        config.csrfRetried = true;
        csrfToken = null;
        await fetchCsrfToken();
        return api.request(config);
      }

      if (response.status === 401 && !config.skipAuthRefresh && !config.authRetried) {
        config.authRetried = true;
        try {
          await refreshSession();
        } catch {
          onSessionExpired();
          throw error;
        }
        return api.request(config);
      }

      throw error;
    },
  );

  // Sign-in and sign-out responses carry a fresh CSRF token; use it straight away.
  api.interceptors.response.use((response) => {
    const freshToken = response.data?.data?.csrfToken;
    if (typeof freshToken === 'string' && !response.config.url?.endsWith(CSRF_PATH)) {
      csrfToken = freshToken;
    }
    return response;
  });

  return api;
}

export const api = createApiClient({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  onSessionExpired: () => window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT)),
});

/** The user-facing message from an API error response, or a fallback. */
export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error?.response) {
    return error?.code === 'ERR_CANCELED'
      ? fallback
      : 'Could not reach FinScope. Check your connection and try again.';
  }
  return error.response.data?.error?.message ?? fallback;
}

/** The API error code (e.g. 'INVALID_CREDENTIALS'), or null. */
export function getApiErrorCode(error) {
  return error?.response?.data?.error?.code ?? null;
}
