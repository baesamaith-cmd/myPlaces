import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('restaurant seed contains 286 places with valid coordinates', async () => {
  const places = JSON.parse(await readFile(new URL('../data/restaurants.json', import.meta.url), 'utf8'));
  assert.equal(places.length, 286);
  assert.equal(new Set(places.map((place) => place.id)).size, places.length);
  const first = places.find((place) => place.rank === 1);
  assert.equal(first.name, 'TTEOK SANG 떡상');
  assert.match(first.reason, /\(추천일: 2026\.8\.15\)/);
  for (const place of places) {
    assert.doesNotMatch(place.reason || '', /님\s*추천/, place.id);
    assert.ok(Number.isFinite(place.lat) && Math.abs(place.lat) <= 90, place.id);
    assert.ok(Number.isFinite(place.lng) && Math.abs(place.lng) <= 180, place.id);
    assert.match(place.googleMapsUrl, /^https:\/\/www\.google\.com\/maps\//, place.id);
    if (place.kgId) {
      assert.match(place.googleMapsUrl, /!4m6!3m5!.*!16s/, place.id);
    } else {
      assert.doesNotMatch(place.googleMapsUrl, /!4m6!3m5!/, place.id);
    }
  }
});
