import test from 'node:test';
import assert from 'node:assert/strict';
import { decodePolyline, fetchOneMapRoute, parseOneMapRoute } from '../onemap-route.js';

test('decodes route geometry and preserves all transfer legs', () => {
  const points = '_p~iF~ps|U_ulLnnqC_mqNvxq`@';
  assert.deepEqual(decodePolyline(points), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
  const route = parseOneMapRoute({ plan: { itineraries: [{ duration: 1200, legs: [
    { mode: 'WALK', legGeometry: { points } },
    { mode: 'BUS', routeShortName: '36', from: { name: 'A' }, to: { name: 'B' }, legGeometry: { points } },
    { mode: 'SUBWAY', routeShortName: 'NS', legGeometry: { points } },
  ] }] } });
  assert.deepEqual(route.legs.map(leg => leg.mode), ['WALK', 'BUS', 'SUBWAY']);
  assert.equal(route.legs[1].route, '36');
  assert.equal(route.legs[1].from, 'A');
  assert.equal(route.legs[1].to, 'B');
  assert.equal(route.duration, 1200);
});

test('requests a route without placing locations in the URL and handles unavailable service', async () => {
  const origin = { lat: 1.3, lng: 103.8 }, destination = { lat: 1.31, lng: 103.81 };
  let request;
  const fetcher = async (url, options) => {
    request = { url, ...options };
    return Response.json({ plan: { itineraries: [{ legs: [{ mode: 'WALK', legGeometry: { points: '_p~iF~ps|U_ulLnnqC' } }] }] } });
  };
  assert.equal((await fetchOneMapRoute('/route', origin, destination, fetcher)).legs.length, 1);
  assert.equal(request.url, '/route');
  assert.deepEqual(JSON.parse(request.body), { origin, destination });
  await assert.rejects(fetchOneMapRoute('/route', { lat: 0, lng: 0 }, destination, fetcher), /Invalid route location/);
  await assert.rejects(fetchOneMapRoute('/route', origin, destination, async () => new Response('', { status: 503 })), /Route unavailable/);
});

test('rejects missing and malformed routes instead of drawing invented lines', () => {
  assert.throws(() => parseOneMapRoute({ plan: { itineraries: [] } }), /No route/);
  for (const geometry of ['', '_', '!', '?????????????']) {
    assert.throws(() => parseOneMapRoute({ plan: { itineraries: [{ legs: [{ legGeometry: { points: geometry } }] }] } }), /Invalid route/);
  }
});
