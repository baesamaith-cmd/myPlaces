import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../route-service/api/route.mjs';

const origin = 'https://baesamaith-cmd.github.io';
const body = { origin: { lat: 1.3, lng: 103.8 }, destination: { lat: 1.31, lng: 103.81 } };
const request = (data = body, site = origin) => new Request('https://example.test/api/route', { method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });

test('validates request, securely obtains and reuses token, and sends Singapore time', async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url, options });
    if (url.includes('/getToken')) return Response.json({ access_token: 'private-token', expiry_timestamp: 1893456000 });
    return Response.json({ plan: { itineraries: [] } });
  };
  const handler = createHandler({ env: { ONEMAP_EMAIL: 'email', ONEMAP_PASSWORD: 'password' }, fetcher, now: () => Date.parse('2026-12-08T01:00:00Z') });
  const response = await handler(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(JSON.stringify(await response.json()).includes('private-token'), false);
  assert.equal(calls[1].options.headers.Authorization, 'private-token');
  assert.equal(new URL(calls[1].url).searchParams.get('date'), '12-08-2026');
  assert.equal(new URL(calls[1].url).searchParams.get('time'), '09:00:00');
  await handler(request());
  assert.equal(calls.filter(call => call.url.includes('/getToken')).length, 1);
  assert.equal((await handler(request(body, 'https://other.example'))).status, 403);
  assert.equal((await handler(request({ ...body, origin: { lat: 0, lng: 0 } }))).status, 400);
  assert.equal((await handler(new Request('https://example.test/api/route', { method: 'POST', headers: { Origin: origin }, body: '{' }))).status, 400);
});

test('never returns upstream error details or credentials', async () => {
  const handler = createHandler({ env: { ONEMAP_TOKEN: 'private-token' }, fetcher: async () => { throw new Error('private-token'); } });
  const response = await handler(request());
  assert.equal(response.status, 502);
  assert.doesNotMatch(await response.text(), /private-token/);
});

test('accepts documented local development origins and rejects other origins', async () => {
  const handler = createHandler({ env: { ONEMAP_TOKEN: 'test' }, fetcher: async () => Response.json({ plan: {} }) });
  for (const site of ['http://localhost:8000', 'http://127.0.0.1:8000', 'https://myplaces-map-baesamaith.vercel.app']) {
    const response = await handler(request(body, site));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), site);
  }
  assert.equal((await handler(request(body, 'http://localhost:8001'))).status, 403);
});

test('renews a rejected cached token once when account credentials are configured', async () => {
  let tokenRequests = 0, routeRequests = 0;
  const fetcher = async url => {
    if (url.includes('/getToken')) return Response.json({ access_token: `token-${++tokenRequests}` });
    routeRequests++;
    return routeRequests === 1 ? new Response('', { status: 401 }) : Response.json({ plan: {} });
  };
  const handler = createHandler({ env: { ONEMAP_EMAIL: 'email', ONEMAP_PASSWORD: 'password' }, fetcher });
  assert.equal((await handler(request())).status, 200);
  assert.equal(tokenRequests, 2);
  assert.equal(routeRequests, 2);
});
