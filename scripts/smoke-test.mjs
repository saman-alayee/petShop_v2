/**
 * Live smoke test for Pet Marketplace API (no Docker).
 * Run: node scripts/smoke-test.mjs
 */
const BASE = process.env.API_BASE_URL ?? 'http://127.0.0.1:3000';
const PASS = 'correct-horse-battery-staple';

const results = [];

function ok(name, detail = '') {
  results.push({ name, ok: true, detail });
  console.log(`PASS  ${name}${detail ? ` — ${detail}` : ''}`);
}

function fail(name, detail) {
  results.push({ name, ok: false, detail });
  console.error(`FAIL  ${name} — ${detail}`);
}

async function req(method, path, { token, body, headers } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return {
    status: res.status,
    json,
    headers: Object.fromEntries(res.headers.entries()),
    requestId: res.headers.get('x-request-id'),
  };
}

async function expectStatus(name, method, path, expected, opts) {
  const r = await req(method, path, opts);
  const expectedList = Array.isArray(expected) ? expected : [expected];
  if (!expectedList.includes(r.status)) {
    fail(
      name,
      `${method} ${path} → ${r.status} (expected ${expectedList.join('|')}) body=${JSON.stringify(r.json)?.slice(0, 300)}`,
    );
    return r;
  }
  if (!r.requestId) {
    fail(name, 'missing x-request-id');
    return r;
  }
  ok(name, `${method} ${path} → ${r.status}`);
  return r;
}

async function signIn(email) {
  const r = await req('POST', '/auth/sign-in', {
    body: { identifier: email, password: PASS },
  });
  if (r.status !== 200 || !r.json?.accessToken) {
    throw new Error(`sign-in failed for ${email}: ${r.status} ${JSON.stringify(r.json)}`);
  }
  return r.json;
}

async function main() {
  console.log(`Smoke testing ${BASE}\n`);

  // Health + public
  await expectStatus('health.live', 'GET', '/health/live', 200);
  await expectStatus('health.ready', 'GET', '/health/ready', 200);
  const products = await expectStatus('public.products', 'GET', '/products', 200);
  await expectStatus('public.pets', 'GET', '/pets', 200);
  await expectStatus('public.shelters', 'GET', '/shelters', 200);
  await expectStatus('public.blog', 'GET', '/blog/posts', 200);
  await expectStatus('public.categories', 'GET', '/catalog/categories', 200);
  await expectStatus('public.species', 'GET', '/catalog/species', 200);
  await expectStatus('public.cities', 'GET', '/catalog/cities', 200);
  await expectStatus('public.blogCategories', 'GET', '/blog/categories', 200);

  const productSlug = products.json?.items?.[0]?.slug ?? 'premium-dog-kibble';
  await expectStatus('public.productDetail', 'GET', `/products/${productSlug}`, 200);
  await expectStatus('public.productRelated', 'GET', `/products/${productSlug}/related`, 200);
  await expectStatus('public.petDetail', 'GET', '/pets/luna-persian-cat', 200);
  await expectStatus('public.shelterDetail', 'GET', '/shelters/tehran-animal-shelter', 200);
  await expectStatus('public.shelterPets', 'GET', '/shelters/tehran-animal-shelter/pets', 200);
  await expectStatus('public.blogDetail', 'GET', '/blog/posts/caring-for-new-puppies', 200);
  await expectStatus('public.notFound', 'GET', '/products/does-not-exist-xyz', 404);

  // Auth error handling
  const badLogin = await expectStatus('auth.signIn.wrongPassword', 'POST', '/auth/sign-in', 401, {
    body: { identifier: 'admin@pet.local', password: 'wrong-password-xx' },
  });
  if (badLogin.json?.code !== 'UNAUTHENTICATED') {
    fail('auth.signIn.wrongPassword.code', `code=${badLogin.json?.code}`);
  } else {
    ok('auth.signIn.wrongPassword.code');
  }
  await expectStatus('auth.register.validation', 'POST', '/auth/register', 422, {
    body: { name: 'X', email: 'bad', password: 'short' },
  });
  await expectStatus('auth.recovery', 'POST', '/auth/recovery', 202, {
    body: { identifier: 'nobody@example.com' },
  });

  const admin = await signIn('admin@pet.local');
  ok('auth.signIn.admin', `role=${admin.role}`);
  const seller = await signIn('seller@pet.local');
  ok('auth.signIn.seller', `providerId=${seller.providerId}`);
  const lister = await signIn('lister@pet.local');
  const shelter = await signIn('shelter@pet.local');
  const customer = await signIn('customer@pet.local');

  await expectStatus('auth.session', 'GET', '/auth/session', 200, { token: admin.accessToken });
  await expectStatus('auth.me', 'GET', '/auth/me', 200, { token: admin.accessToken });
  const perms = await expectStatus('auth.permissions', 'GET', '/auth/permissions', 200, {
    token: admin.accessToken,
  });
  if (perms.json?.permissions?.includes('demo.reset')) {
    fail('auth.permissions.noDemoReset', 'demo.reset leaked');
  } else {
    ok('auth.permissions.noDemoReset');
  }

  const refresh = await expectStatus('auth.refresh', 'POST', '/auth/token/refresh', 200, {
    body: { refreshToken: admin.refreshToken },
  });
  admin.accessToken = refresh.json.accessToken;
  admin.refreshToken = refresh.json.refreshToken;

  await expectStatus('auth.unauthorized', 'GET', '/auth/session', 401);

  // Provider surfaces
  await expectStatus('me.products', 'GET', '/me/products', 200, { token: seller.accessToken });
  await expectStatus('me.orders', 'GET', '/me/orders', 200, { token: seller.accessToken });
  await expectStatus('me.wallet', 'GET', '/me/wallet', 200, { token: seller.accessToken });
  await expectStatus('me.wallet.tx', 'GET', '/me/wallet/transactions', 200, {
    token: seller.accessToken,
  });
  await expectStatus('me.payouts', 'GET', '/me/payouts', 200, { token: seller.accessToken });
  await expectStatus('me.analytics.seller', 'GET', '/me/analytics', 200, {
    token: seller.accessToken,
  });
  await expectStatus('me.pets', 'GET', '/me/pets', 200, { token: lister.accessToken });
  await expectStatus('me.shelters', 'GET', '/me/shelters', 200, { token: shelter.accessToken });

  // Shopping (authenticated customer)
  await expectStatus('me.favorites', 'GET', '/me/favorites', 200, {
    token: customer.accessToken,
  });
  await expectStatus('me.cart', 'GET', '/me/cart', 200, { token: customer.accessToken });
  await expectStatus('me.adoption', 'GET', '/me/adoption-list', 200, {
    token: customer.accessToken,
  });
  await expectStatus('me.favorites.put', 'PUT', '/me/favorites/product/x', [200, 201, 404, 409], {
    token: customer.accessToken,
  });

  // Admin
  await expectStatus('admin.users', 'GET', '/admin/users', 200, { token: admin.accessToken });
  await expectStatus('admin.providers', 'GET', '/admin/providers', 200, {
    token: admin.accessToken,
  });
  await expectStatus('admin.sellers', 'GET', '/admin/sellers', 200, { token: admin.accessToken });
  await expectStatus('admin.products', 'GET', '/admin/products', 200, { token: admin.accessToken });
  await expectStatus('admin.pets', 'GET', '/admin/pets', 200, { token: admin.accessToken });
  await expectStatus('admin.shelters', 'GET', '/admin/shelters', 200, { token: admin.accessToken });
  await expectStatus('admin.orders', 'GET', '/admin/orders', 200, { token: admin.accessToken });
  await expectStatus('admin.payouts', 'GET', '/admin/payouts', 200, { token: admin.accessToken });
  await expectStatus('admin.reports', 'GET', '/admin/reports', 200, { token: admin.accessToken });
  await expectStatus('admin.moderation', 'GET', '/admin/moderation', 200, {
    token: admin.accessToken,
  });
  await expectStatus('admin.articles', 'GET', '/admin/articles', 200, { token: admin.accessToken });
  await expectStatus('admin.analytics', 'GET', '/admin/analytics', 200, {
    token: admin.accessToken,
  });
  await expectStatus('admin.activity', 'GET', '/admin/activity', 200, { token: admin.accessToken });
  await expectStatus('admin.audit', 'GET', '/admin/audit', 200, { token: admin.accessToken });

  // IDOR / RBAC
  await expectStatus('rbac.customer.adminDenied', 'GET', '/admin/users', 403, {
    token: customer.accessToken,
  });
  await expectStatus('rbac.seller.adminDenied', 'GET', '/admin/users', 403, {
    token: seller.accessToken,
  });
  await expectStatus('rbac.customer.meProductsDenied', 'GET', '/me/products', 403, {
    token: customer.accessToken,
  });

  // Report + engagement
  await expectStatus('public.report', 'POST', '/reports', [200, 201, 202], {
    body: {
      targetType: 'product',
      targetId: products.json?.items?.[0]?.id ?? 'unknown',
      reason: 'spam_or_scam',
      details: 'Looks suspicious listing for smoke test',
    },
  });
  await expectStatus('engagement.comments', 'GET', `/content/product/${productSlug}/comments`, [
    200,
  ]);

  // Order transition: confirm if pending, ship if confirmed; already-advanced → 409
  const orders = await req('GET', '/me/orders', { token: seller.accessToken });
  const orderList = orders.json?.items ?? [];
  const pending = orderList.find((o) => o.status === 'pending');
  const confirmed = orderList.find((o) => o.status === 'confirmed');
  if (pending) {
    const confirm = await expectStatus(
      'orders.confirm',
      'PATCH',
      `/me/orders/${pending.id}/status`,
      [200, 409],
      {
        token: seller.accessToken,
        body: { status: 'confirmed', version: pending.version },
      },
    );
    if (confirm.status === 200) {
      await expectStatus('orders.ship', 'PATCH', `/me/orders/${pending.id}/status`, [200, 409], {
        token: seller.accessToken,
        body: { status: 'shipped', version: confirm.json?.version ?? pending.version + 1 },
      });
    }
  } else if (confirmed) {
    await expectStatus('orders.ship', 'PATCH', `/me/orders/${confirmed.id}/status`, [200, 409], {
      token: seller.accessToken,
      body: { status: 'shipped', version: confirmed.version },
    });
  } else if (orderList[0]) {
    await expectStatus(
      'orders.invalidTransition',
      'PATCH',
      `/me/orders/${orderList[0].id}/status`,
      409,
      {
        token: seller.accessToken,
        body: { status: 'confirmed', version: orderList[0].version },
      },
    );
  } else {
    fail('orders.confirm', 'no seller orders found');
  }

  // Mass-assignment / register role rejection
  await expectStatus('auth.register.massAssignment', 'POST', '/auth/register', 422, {
    body: {
      name: 'Hacker',
      email: `hacker${Date.now()}@pet.local`,
      password: PASS,
      role: 'admin',
    },
  });

  // Sign out
  await expectStatus('auth.signOut', 'POST', '/auth/sign-out', 204, {
    token: customer.accessToken,
  });
  await expectStatus('auth.session.afterSignOut', 'GET', '/auth/session', 401, {
    token: customer.accessToken,
  });

  // DB table presence via raw endpoint health + prisma query through ready
  const tables = await req('GET', '/health/ready');
  if (tables.status === 200) ok('db.ready');
  else fail('db.ready', JSON.stringify(tables.json));

  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n=== Summary: ${passed} passed, ${failed} failed, ${results.length} total ===`);
  if (failed) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
