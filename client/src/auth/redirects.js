/** Where each role lands after signing in. */
export function homePathFor(user) {
  return user?.role === 'admin' ? '/admin' : '/app';
}

/**
 * Only same-site paths are accepted as a post-login destination, so a crafted link like
 * /login?next=https://evil.example cannot send the user elsewhere.
 */
export function safeNextPath(next, fallback) {
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//')) {
    return fallback;
  }
  if (next.includes('\\') || /[\r\n\t]/.test(next)) {
    return fallback;
  }
  return next;
}

export function loginPathFor(location, { expired = false } = {}) {
  const params = new URLSearchParams({ next: `${location.pathname}${location.search}` });
  if (expired) params.set('reason', 'expired');
  return `/login?${params.toString()}`;
}
