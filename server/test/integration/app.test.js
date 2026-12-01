import request from 'supertest';
import {
  ALLOWED_ORIGIN,
  buildTestApp,
  connectTestDb,
  disconnectTestDb,
  getCsrf,
} from '../helpers/app.js';

let app;

beforeAll(async () => {
  await connectTestDb();
  app = buildTestApp();
});

afterAll(async () => {
  await disconnectTestDb();
});

describe('GET /api/health', () => {
  it('reports the database as connected', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        db: 'connected',
        uptimeSeconds: expect.any(Number),
        timestamp: expect.any(String),
      },
    });
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('security headers', () => {
  it('sets helmet headers and hides the framework', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toContain('max-age=');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
  });
});

describe('CORS', () => {
  it('allows listed origins with credentials', async () => {
    const res = await request(app).get('/api/health').set('Origin', ALLOWED_ORIGIN);
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe(ALLOWED_ORIGIN);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('answers preflight requests for listed origins', async () => {
    const res = await request(app)
      .options('/api/anything')
      .set('Origin', ALLOWED_ORIGIN)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,x-csrf-token');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-headers']).toContain('X-CSRF-Token');
  });

  it('rejects other origins with 403', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'CORS_FORBIDDEN', message: 'Origin not allowed' },
    });
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('CSRF protection', () => {
  it('issues a token in the body and an httpOnly cookie', async () => {
    const res = await request(app).get('/api/csrf-token');
    expect(res.status).toBe(200);
    expect(res.body.data.csrfToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toContain(`fs_csrf=${res.body.data.csrfToken}`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
  });

  it('reuses an existing valid token', async () => {
    const agent = request.agent(app);
    const first = await agent.get('/api/csrf-token');
    const second = await agent.get('/api/csrf-token');
    expect(second.body.data.csrfToken).toBe(first.body.data.csrfToken);
  });

  it('marks the cookie Secure when configured', async () => {
    const secureApp = buildTestApp({ COOKIE_SECURE: 'true' });
    const res = await request(secureApp).get('/api/csrf-token');
    expect(res.headers['set-cookie'][0]).toContain('Secure');
  });

  it('rejects a state-changing request without a token', async () => {
    const res = await request(app).post('/api/anything').send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('rejects a header that does not match the cookie', async () => {
    const { cookie } = await getCsrf(request(app));
    const { token: otherToken } = await getCsrf(request(app));
    const res = await request(app)
      .post('/api/anything')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', otherToken)
      .send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('rejects a header token without the cookie', async () => {
    const { token } = await getCsrf(request(app));
    const res = await request(app).delete('/api/anything').set('X-CSRF-Token', token);
    expect(res.status).toBe(403);
  });

  it('lets a request with a matching token through to routing', async () => {
    const { token, cookie } = await getCsrf(request(app));
    const res = await request(app)
      .post('/api/anything')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({});
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('request bodies', () => {
  it('rejects malformed JSON with 400', async () => {
    const { token, cookie } = await getCsrf(request(app));
    const res = await request(app)
      .post('/api/anything')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .set('Content-Type', 'application/json')
      .send('{"amount": ');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' },
    });
  });

  it('rejects bodies over 1 MB with 413', async () => {
    const { token, cookie } = await getCsrf(request(app));
    const res = await request(app)
      .post('/api/anything')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ note: 'x'.repeat(1024 * 1024 + 1) }));
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('unknown routes', () => {
  it.each(['/api/does-not-exist', '/not-an-api-route'])(
    'returns the 404 shape for %s',
    async (path) => {
      const res = await request(app).get(path);
      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Route not found' },
      });
    },
  );
});

describe('rate limiting', () => {
  it('returns 429 in the standard shape once the limit is reached', async () => {
    const limitedApp = buildTestApp({ RATE_LIMIT_MAX: '2' });
    await request(limitedApp).get('/api/health').expect(200);
    await request(limitedApp).get('/api/health').expect(200);
    const res = await request(limitedApp).get('/api/health');
    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' },
    });
    expect(res.headers.ratelimit).toBeDefined();
  });
});
