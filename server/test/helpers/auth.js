import bcrypt from 'bcrypt';
import request from 'supertest';
import { User } from '../../src/models/User.js';

export const PASSWORD = 'correct-horse-9';

/**
 * A browser-like client: keeps cookies, sends the CSRF header on state-changing requests
 * and picks up the new CSRF token after sign-in/out, like the real Axios client.
 */
export class TestClient {
  constructor(app, { userAgent = 'jest-client' } = {}) {
    this.agent = request.agent(app);
    this.userAgent = userAgent;
    this.csrf = null;
  }

  async ensureCsrf() {
    if (!this.csrf) {
      const res = await this.agent.get('/api/csrf-token');
      this.csrf = res.body.data.csrfToken;
    }
  }

  track(res) {
    if (res.body?.data?.csrfToken) this.csrf = res.body.data.csrfToken;
    return res;
  }

  get(path) {
    return this.agent.get(path).set('User-Agent', this.userAgent);
  }

  async send(method, path, body = {}) {
    await this.ensureCsrf();
    const res = await this.agent[method](path)
      .set('User-Agent', this.userAgent)
      .set('X-CSRF-Token', this.csrf)
      .send(body);
    return this.track(res);
  }

  post(path, body) {
    return this.send('post', path, body);
  }

  put(path, body) {
    return this.send('put', path, body);
  }

  patch(path, body) {
    return this.send('patch', path, body);
  }

  async sendWithHeaders(method, path, body = {}, headers = {}) {
    await this.ensureCsrf();
    let req = this.agent[method](path)
      .set('User-Agent', this.userAgent)
      .set('X-CSRF-Token', this.csrf);
    for (const [k, v] of Object.entries(headers)) {
      req = req.set(k, v);
    }
    const res = await req.send(body);
    return this.track(res);
  }

  async upload(path, fieldName, fileBuffer, fileName, headers = {}) {
    await this.ensureCsrf();
    let req = this.agent
      .post(path)
      .set('User-Agent', this.userAgent)
      .set('X-CSRF-Token', this.csrf)
      .attach(fieldName, fileBuffer, fileName);
    for (const [k, v] of Object.entries(headers)) {
      req = req.set(k, v);
    }
    const res = await req;
    return this.track(res);
  }

  delete(path, body) {
    return this.send('delete', path, body);
  }

  login(email, password = PASSWORD, extra = {}) {
    return this.post('/api/auth/login', { email, password, ...extra });
  }
}

let counter = 0;
export function uniqueEmail(prefix = 'user') {
  counter += 1;
  return `${prefix}.${process.pid}.${counter}@finscope.test`;
}

/** Inserts a user directly (verified and active by default). */
export async function createUser(overrides = {}) {
  const { password = PASSWORD, ...fields } = overrides;
  return User.create({
    name: 'Test User',
    email: uniqueEmail(),
    passwordHash: await bcrypt.hash(password, 4),
    emailVerifiedAt: new Date(),
    ...fields,
  });
}

/** Parses one cookie from a response's Set-Cookie headers. */
export function getSetCookie(res, name) {
  const header = (res.headers['set-cookie'] ?? []).find((value) => value.startsWith(`${name}=`));
  if (!header) return null;
  const [pair, ...attributes] = header.split(';').map((part) => part.trim());
  return {
    value: decodeURIComponent(pair.slice(name.length + 1)),
    attributes: attributes.map((attribute) => attribute.toLowerCase()),
    raw: header,
  };
}

/** Extracts the token from an email link like https://app/verify-email#token=... */
export function tokenFromEmail(message) {
  const match = /#token=([A-Za-z0-9_-]{43})/.exec(message.text);
  if (!match) throw new Error(`No token link in email: ${message.subject}`);
  return match[1];
}
