import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDistanceMeters, formatDistance, filterPlacesWithinRadius, getBoundsForRadius } from '../geo-utils.js';

test('Haversine distance handles identical points, known distances, and invalid coordinates', () => {
  assert.equal(calculateDistanceMeters(1, 2, 1, 2), 0);
  assert.ok(Math.abs(calculateDistanceMeters(0, 0, 0, 1) - 111195) < 1);
  assert.equal(calculateDistanceMeters(0, NaN, 0, 1), Infinity);
  assert.equal(calculateDistanceMeters(0, 0, null, 1), Infinity);
});

test('formats distances around the kilometre boundary', () => {
  assert.equal(formatDistance(340.4), '340m');
  assert.equal(formatDistance(999.9), '1000m');
  assert.equal(formatDistance(1000), '1.0km');
  assert.equal(formatDistance(1400), '1.4km');
});

test('filters inclusively, attaches distances in input order, and rejects invalid inputs', () => {
  const origin = { lat: 0, lng: 0 };
  const places = [{ lat: 0, lng: 1 }, { lat: 0, lng: 0 }, { lat: NaN, lng: 0 }];
  const radius = calculateDistanceMeters(0, 0, 0, 1);
  const result = filterPlacesWithinRadius(places, origin, radius);
  assert.deepEqual(result.map((p) => p.distanceMeters), [radius, 0]);
  assert.deepEqual(result.toSorted((a, b) => a.distanceMeters - b.distanceMeters).map((p) => p.distanceMeters), [0, radius]);
  assert.equal('distanceMeters' in places[0], false);
  assert.equal(filterPlacesWithinRadius(places, origin, radius - 1).length, 1);
  assert.deepEqual(filterPlacesWithinRadius(places, null, 1), []);
  assert.deepEqual(filterPlacesWithinRadius(places, origin, -1), []);
  assert.deepEqual(filterPlacesWithinRadius(places, origin, Infinity), []);
});

test('computes symmetric bounding box for a positive radius', () => {
  const bounds = getBoundsForRadius({ lat: 1.3, lng: 103.8 }, 5000);
  assert.ok(bounds);
  assert.ok(bounds[0][0] < 1.3 && bounds[1][0] > 1.3);
  assert.ok(bounds[0][1] < 103.8 && bounds[1][1] > 103.8);
  assert.equal(getBoundsForRadius({ lat: 1.3, lng: 103.8 }, 0), null);
  assert.equal(getBoundsForRadius(null, 1000), null);
});
