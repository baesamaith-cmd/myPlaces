import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTransitIndex, buildDirectTransitGrid, findDirectTransitPlaces } from '../transit-utils.js';

const data = { stops: { A: [1, 103, 'A'], B: [1, 103.01, 'B'], C: [1, 103.02, 'C'] }, busRoutes: { 1: [['A', 'B', 'C']], 2: [['A', 'B']] }, railStations: [{ name: 'A', lat: 1, lng: 103, codes: ['EW1'] }, { name: 'B', lat: 1, lng: 103.01, codes: ['EW2', 'NS1'] }, { name: 'C', lat: 1, lng: 103.02, codes: ['NS2'] }, { name: 'Tanah Merah', lat: 1.3, lng: 103.9, codes: ['EW4', 'CG'] }, { name: 'Expo', lat: 1.31, lng: 103.91, codes: ['CG1'] }] };
const index = buildTransitIndex(data);
const place = { name: 'B', lat: 1, lng: 103.01 };
test('indexes routes and airport branch and caches the result', () => {
  assert.equal(buildTransitIndex(data), index);
  assert.equal(index.stopToRoutes.get('A').length, 2);
  assert.equal(index.railLines.get('CG')[0].num, 0);
});
test('bus only travels downstream and collects alternatives', () => {
  const result = findDirectTransitPlaces([place], { lat: 1, lng: 103 }, index, { mode: 'bus' });
  assert.equal(result.length, 1);
  assert.deepEqual(result[0].directRoute.altLines, ['2']);
  assert.equal(findDirectTransitPlaces([{ lat: 1, lng: 103 }], { lat: 1, lng: 103.01 }, index, { mode: 'bus' }).length, 0);
});
test('rail uses one line and respects the time limit', () => {
  assert.equal(findDirectTransitPlaces([{ lat: 1, lng: 103.02 }], { lat: 1, lng: 103 }, index, { mode: 'rail', maxWalkRailMeters: 100 }).length, 0);
  assert.equal(findDirectTransitPlaces([place], { lat: 1, lng: 103 }, index, { mode: 'rail', maxMinutes: 1 }).length, 0);
  assert.equal(findDirectTransitPlaces([place], { lat: 1, lng: 103 }, index, { mode: 'rail', maxMinutes: 0 }).length, 1);
});
test('invalid input returns no matches', () => {
  assert.deepEqual(findDirectTransitPlaces(null, {}, index), []);
  assert.deepEqual(findDirectTransitPlaces([place], { lat: NaN, lng: 103 }, index), []);
  assert.deepEqual(findDirectTransitPlaces([place], { lat: 1, lng: 103 }, index, { mode: 'taxi' }), []);
});
test('direct-transit grid follows the selected mode and exact time limit', () => {
  const grid = { rows: 1, cols: 3, min_lat: 1, min_lng: 103, step: 0.01, unreachable: 255, land_mask: btoa('\x01\x01\x01') };
  const origin = { lat: 1, lng: 103 };
  const { minutes } = buildDirectTransitGrid(grid, origin, index, 'bus');
  assert.deepEqual([...minutes], [255, 6, 10]);
  const destination = { lat: 1, lng: 103.01 };
  assert.equal(findDirectTransitPlaces([destination], origin, index, { mode: 'bus', maxMinutes: 5 }).length, 0);
  assert.equal(findDirectTransitPlaces([destination], origin, index, { mode: 'bus', maxMinutes: 6 }).length, 1);
  const masked = buildDirectTransitGrid({ ...grid, land_mask: btoa('\x01\x00\x01') }, origin, index, 'bus');
  assert.equal(masked.minutes[1], 255);
  assert.throws(() => buildDirectTransitGrid({ ...grid, land_mask: btoa('\x01') }, origin, index), /Invalid grid/);
});
test('real transit data finds restaurants near Orchard and Tanjong Pagar', () => {
  const real = buildTransitIndex(JSON.parse(readFileSync(new URL('../data/transit-sg.json', import.meta.url))));
  const restaurants = JSON.parse(readFileSync(new URL('../data/restaurants.json', import.meta.url)));
  for (const origin of [{ lat: 1.3048, lng: 103.8318 }, { lat: 1.2764, lng: 103.8457 }]) {
    assert.ok(findDirectTransitPlaces(restaurants, origin, real, { maxMinutes: 30 }).length > 0);
  }
});

test('includes Bukit Batok MRT when the station is beyond 650m from the origin', () => {
  const real = buildTransitIndex(JSON.parse(readFileSync(new URL('../data/transit-sg.json', import.meta.url))));
  const restaurants = JSON.parse(readFileSync(new URL('../data/restaurants.json', import.meta.url)));
  const restaurant = restaurants.find(place => place.name === '麻辣福味 Mala Version 2');
  const [route] = findDirectTransitPlaces([restaurant], { lat: 1.34897, lng: 103.7563 }, real, { maxMinutes: 30 });
  assert.equal(route.directRoute.kind, 'rail');
  assert.equal(route.directRoute.line, 'NS');
  assert.equal(route.directRoute.boardName, 'Bukit Batok');
  assert.equal(route.directRoute.alightName, 'Jurong East');
});

test('real direct-transit grid supports changing from 30 to 45 minutes', () => {
  const real = buildTransitIndex(JSON.parse(readFileSync(new URL('../data/transit-sg.json', import.meta.url))));
  const grid = JSON.parse(readFileSync(new URL('../data/reachability/manifest.json', import.meta.url)));
  const origin = { lat: 1.3048, lng: 103.8318 };
  const { minutes } = buildDirectTransitGrid(grid, origin, real);
  const within30 = [...minutes].filter(value => value <= 30).length;
  const within45 = [...minutes].filter(value => value <= 45).length;
  assert.ok(within30 > 0);
  assert.ok(within45 > within30);
  const cell = minutes.findIndex(value => value > 30 && value <= 45);
  const destination = { lat: grid.min_lat + Math.floor(cell / grid.cols) * grid.step, lng: grid.min_lng + (cell % grid.cols) * grid.step };
  assert.equal(findDirectTransitPlaces([destination], origin, real, { maxMinutes: 30 }).length, 0);
  assert.equal(findDirectTransitPlaces([destination], origin, real, { maxMinutes: 45 }).length, 1);
});
