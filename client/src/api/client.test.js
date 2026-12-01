import { AxiosError } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import {
  CSRF_HEADER,
  REFRESH_PATH,
  createApiClient,
  getApiErrorCode,
  getApiErrorMessage,
} from './client.js';

/**
 * Fake transport: `handler(config, calls)` returns { status, data }. Non-2xx statuses
 * reject with an AxiosError, the same way Axios's real adapters do.
 */
function fakeServer(handler) {
  const calls = [];
  const adapter = async (config) => {
    calls.push(config);
    const { status, data } = await handler(config, calls);
    const response = { status, data, statusText: String(status), headers: {}, config, request: {} };
    if (status >= 200 && status < 300) return response;
    throw new AxiosError(
      `Request failed with status code ${status}`,
      'ERR_BAD_RESPONSE',
      config,
      {},
      response,
    );
  };
  return { adapter, calls };
}

const ok = (data) => ({ status: 200, data: { success: true, data } });
const fail = (status, code) => ({
  status,
  data: { success: false, error: { code, message: `${code} message` } },
});

describe('createApiClient', () => {
  it('sends cookies and no CSRF header on GET', async () => {
    const { adapter, calls } = fakeServer(() => ok({ value: 1 }));
    const api = createApiClient({ baseURL: '/api', adapter });
    const res = await api.get('/things');
    expect(res.data.data).toEqual({ value: 1 });
    expect(calls).toHaveLength(1);
    expect(calls[0].withCredentials).toBe(true);
    expect(calls[0].headers.get(CSRF_HEADER)).toBeUndefined();
  });

  it('fetches a CSRF token once and attaches it to state-changing requests', async () => {
    const { adapter, calls } = fakeServer((config) =>
      config.url === '/csrf-token' ? ok({ csrfToken: 'tok-1' }) : ok({}),
    );
    const api = createApiClient({ adapter });
    await Promise.all([api.post('/a', {}), api.put('/b', {}), api.delete('/c')]);
    await api.patch('/d', {});

    expect(calls.filter((c) => c.url === '/csrf-token')).toHaveLength(1);
    for (const call of calls.filter((c) => c.url !== '/csrf-token')) {
      expect(call.headers.get(CSRF_HEADER)).toBe('tok-1');
    }
  });

  it('gets a fresh CSRF token and retries once on CSRF_INVALID', async () => {
    let tokenCount = 0;
    let rejected = false;
    const { adapter, calls } = fakeServer((config) => {
      if (config.url === '/csrf-token') return ok({ csrfToken: `tok-${++tokenCount}` });
      if (!rejected) {
        rejected = true;
        return fail(403, 'CSRF_INVALID');
      }
      return ok({ saved: true });
    });
    const api = createApiClient({ adapter });
    const res = await api.post('/save', {});
    expect(res.data.data).toEqual({ saved: true });
    const saves = calls.filter((c) => c.url === '/save');
    expect(saves.map((c) => c.headers.get(CSRF_HEADER))).toEqual(['tok-1', 'tok-2']);
  });

  it('does not loop when CSRF keeps failing', async () => {
    const { adapter, calls } = fakeServer((config) =>
      config.url === '/csrf-token' ? ok({ csrfToken: 'tok' }) : fail(403, 'CSRF_INVALID'),
    );
    const api = createApiClient({ adapter });
    await expect(api.post('/save', {})).rejects.toMatchObject({ response: { status: 403 } });
    expect(calls.filter((c) => c.url === '/save')).toHaveLength(2);
  });

  it('refreshes the session on 401 and retries the request once', async () => {
    let refreshed = false;
    const { adapter, calls } = fakeServer((config) => {
      if (config.url === '/csrf-token') return ok({ csrfToken: 'tok' });
      if (config.url === REFRESH_PATH) {
        refreshed = true;
        return ok({});
      }
      return refreshed ? ok({ user: 'me' }) : fail(401, 'UNAUTHENTICATED');
    });
    const onSessionExpired = vi.fn();
    const api = createApiClient({ adapter, onSessionExpired });

    const res = await api.get('/me');
    expect(res.data.data).toEqual({ user: 'me' });
    expect(calls.map((c) => c.url)).toEqual(['/me', '/csrf-token', REFRESH_PATH, '/me']);
    expect(onSessionExpired).not.toHaveBeenCalled();
  });

  it('shares one refresh between concurrent 401s', async () => {
    let refreshed = false;
    const { adapter, calls } = fakeServer(async (config) => {
      if (config.url === '/csrf-token') return ok({ csrfToken: 'tok' });
      if (config.url === REFRESH_PATH) {
        await new Promise((resolve) => setTimeout(resolve, 10));
        refreshed = true;
        return ok({});
      }
      return refreshed ? ok({ url: config.url }) : fail(401, 'UNAUTHENTICATED');
    });
    const api = createApiClient({ adapter });

    const results = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
    expect(results.map((r) => r.data.data.url)).toEqual(['/a', '/b', '/c']);
    expect(calls.filter((c) => c.url === REFRESH_PATH)).toHaveLength(1);
  });

  it('reports an expired session when refresh fails, without retrying', async () => {
    const { adapter, calls } = fakeServer((config) => {
      if (config.url === '/csrf-token') return ok({ csrfToken: 'tok' });
      return fail(401, 'UNAUTHENTICATED');
    });
    const onSessionExpired = vi.fn();
    const api = createApiClient({ adapter, onSessionExpired });

    await expect(api.get('/me')).rejects.toMatchObject({ response: { status: 401 } });
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
    expect(calls.filter((c) => c.url === REFRESH_PATH)).toHaveLength(1);
    expect(calls.filter((c) => c.url === '/me')).toHaveLength(1);
  });

  it('retries at most once even if the retried request is also 401', async () => {
    const { adapter, calls } = fakeServer((config) => {
      if (config.url === '/csrf-token') return ok({ csrfToken: 'tok' });
      if (config.url === REFRESH_PATH) return ok({});
      return fail(401, 'UNAUTHENTICATED');
    });
    const api = createApiClient({ adapter });
    await expect(api.get('/me')).rejects.toMatchObject({ response: { status: 401 } });
    expect(calls.filter((c) => c.url === '/me')).toHaveLength(2);
    expect(calls.filter((c) => c.url === REFRESH_PATH)).toHaveLength(1);
  });

  it('never refreshes for requests marked skipAuthRefresh', async () => {
    const { adapter, calls } = fakeServer((config) =>
      config.url === '/csrf-token' ? ok({ csrfToken: 'tok' }) : fail(401, 'INVALID_CREDENTIALS'),
    );
    const api = createApiClient({ adapter });
    await expect(api.post('/auth/login', {}, { skipAuthRefresh: true })).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(calls.some((c) => c.url === REFRESH_PATH)).toBe(false);
  });

  it('passes network errors straight through', async () => {
    const adapter = async (config) => {
      throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    };
    const api = createApiClient({ adapter });
    await expect(api.get('/x')).rejects.toMatchObject({ code: 'ERR_NETWORK' });
  });
});

describe('getApiErrorMessage', () => {
  it('prefers the API message and falls back otherwise', () => {
    expect(
      getApiErrorMessage({ response: { data: { error: { code: 'X', message: 'Nice message' } } } }),
    ).toBe('Nice message');
    expect(getApiErrorMessage({ response: { status: 502, data: '<html>' } }, 'Fallback')).toBe(
      'Fallback',
    );
    expect(getApiErrorMessage(new AxiosError('Network Error', 'ERR_NETWORK'))).toBe(
      'Could not reach FinScope. Check your connection and try again.',
    );
    expect(getApiErrorMessage(new AxiosError('canceled', 'ERR_CANCELED'), 'Fallback')).toBe(
      'Fallback',
    );
  });

  it('getApiErrorCode returns the API code or null', () => {
    expect(getApiErrorCode({ response: { data: { error: { code: 'RATE_LIMITED' } } } })).toBe(
      'RATE_LIMITED',
    );
    expect(getApiErrorCode(new Error('boom'))).toBeNull();
  });
});

describe('CSRF token rotation', () => {
  it('uses the fresh token returned by sign-in without fetching another', async () => {
    const { adapter, calls } = fakeServer((config) => {
      if (config.url === '/csrf-token') return ok({ csrfToken: 'tok-initial' });
      if (config.url === '/auth/login') return ok({ user: {}, csrfToken: 'tok-after-login' });
      return ok({});
    });
    const api = createApiClient({ adapter });
    await api.post('/auth/login', {});
    await api.post('/things', {});

    expect(calls.filter((c) => c.url === '/csrf-token')).toHaveLength(1);
    expect(calls.find((c) => c.url === '/things').headers.get(CSRF_HEADER)).toBe('tok-after-login');
  });
});
