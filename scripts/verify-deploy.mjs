// Post-deployment smoke verification script.
// Usage: node scripts/verify-deploy.mjs https://your-app.vercel.app

const rawBaseUrl = process.argv[2] || process.env.VERIFY_BASE_URL;

if (!rawBaseUrl) {
  console.error('Usage: node scripts/verify-deploy.mjs <base-url>');
  console.error('Example: node scripts/verify-deploy.mjs https://finscope.vercel.app');
  process.exit(1);
}

const baseUrl = rawBaseUrl.replace(/\/+$/, '');

async function assertStep(name, fn) {
  try {
    await fn();
    console.log(`PASS  ${name}`);
  } catch (error) {
    console.error(`FAIL  ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

await assertStep('GET /api/health returns 200 with db connected', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  const body = await res.json();
  if (res.status !== 200 || !body.success || body.data?.db !== 'connected') {
    throw new Error(`status=${res.status} body=${JSON.stringify(body)}`);
  }
});

await assertStep('GET /api/csrf-token issues CSRF token and cookie', async () => {
  const res = await fetch(`${baseUrl}/api/csrf-token`);
  const body = await res.json();
  const cookie = res.headers.get('set-cookie') || '';
  if (res.status !== 200 || !body.data?.csrfToken || !cookie.includes('fs_csrf=')) {
    throw new Error(`status=${res.status} cookie=${Boolean(cookie)}`);
  }
});

await assertStep('GET /api/announcements/active returns 200', async () => {
  const res = await fetch(`${baseUrl}/api/announcements/active`);
  const body = await res.json();
  if (res.status !== 200 || !body.success) {
    throw new Error(`status=${res.status}`);
  }
});

await assertStep('GET /api/accounts rejects unauthenticated requests with 401', async () => {
  const res = await fetch(`${baseUrl}/api/accounts`);
  const body = await res.json();
  if (res.status !== 401 || body.error?.code !== 'UNAUTHENTICATED') {
    throw new Error(`status=${res.status} code=${body.error?.code}`);
  }
});

const publicRoutes = ['/', '/about', '/features', '/contact', '/login', '/register', '/status'];

for (const route of publicRoutes) {
  await assertStep(`SPA route ${route} responds 200`, async () => {
    const res = await fetch(`${baseUrl}${route}`);
    if (res.status !== 200) {
      throw new Error(`status=${res.status}`);
    }
  });
}

if (process.exitCode) {
  console.error('\nPost-deployment verification failed.');
} else {
  console.log('\nAll post-deployment checks passed.');
}
