import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { filterPlacesByTravelTime, gridCellForPoint, gridMinutesAt, loadTravelTimeGrid, reachableGridRuns, travelTimeContours } from '../travel-time-grid.js';

const grid = { rows: 2, cols: 3, min_lat: 1.2, min_lng: 103.6, step: 0.01, unreachable: 255 };
const times = new Uint8Array([0, 10, 255, 20, 30, 40]);
const contains = (geometry, point) => geometry.coordinates.some(([ring]) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[j];
    if ((y1 > point[1]) !== (y2 > point[1]) && point[0] < (x2 - x1) * (point[1] - y1) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
});

test('maps points to grid cells without accepting invalid or outside coordinates', () => {
  assert.equal(gridCellForPoint(grid, { lat: 1.21, lng: 103.61 }), 4);
  assert.equal(gridCellForPoint(grid, { lat: 0, lng: 103.61 }), null);
  assert.equal(gridCellForPoint(grid, { lat: null, lng: 103.61 }), null);
  assert.equal(gridMinutesAt(grid, times, { lat: 1.2, lng: 103.62 }), null);
  assert.equal(gridMinutesAt(grid, new Uint8Array(2), { lat: 1.2, lng: 103.6 }), null);
});

test('loads the correct origin row and rejects a truncated chunk', async () => {
  const metadata = { format: 1, rows: 67, cols: 101, min_lat: 1.2, min_lng: 103.6, step: 0.0045, unreachable: 255, max_minutes: 90, land_mask: btoa('\x01'.repeat(6767)) };
  const row = new Uint8Array(6767).fill(255);
  row[0] = 0; row[1] = 10; row[2] = 20; row[3] = 25;
  const calls = [];
  const chunk = new Uint8Array(50 * 6767).fill(255);
  chunk.set(row);
  const fetcher = async (url, options) => {
    calls.push([url, options]);
    if (url.endsWith('manifest.json')) return new Response(JSON.stringify(metadata));
    return new Response(chunk);
  };
  const result = await loadTravelTimeGrid({ lat: 1.2, lng: 103.6 }, fetcher);
  assert.equal(result.minutes[2], 20);
  assert.equal(calls[1][1], undefined);
  const bad = async (url) => url.endsWith('manifest.json') ? new Response(JSON.stringify(metadata)) : new Response(row);
  await assert.rejects(loadTravelTimeGrid({ lat: 1.2, lng: 103.6 }, bad), /travel-data/);
  const mask = new Uint8Array(6767).fill(1);
  mask[2] = 0;
  const withSea = async (url) => url.endsWith('manifest.json')
    ? new Response(JSON.stringify({ ...metadata, land_mask: btoa(String.fromCharCode(...mask)) }))
    : new Response(chunk);
  const masked = await loadTravelTimeGrid({ lat: 1.2, lng: 103.6 }, withSea);
  assert.equal(masked.minutes[2], 255);
});

test('filters restaurants and shaded cells using the same inclusive time limit', () => {
  const places = [{ name: 'A', lat: 1.2, lng: 103.61 }, { name: 'B', lat: 1.21, lng: 103.62 }, { name: 'C', lat: 1.2, lng: 103.62 }];
  assert.deepEqual(filterPlacesByTravelTime(places, grid, times, 10).map(p => [p.name, p.travelMinutes]), [['A', 10]]);
  assert.equal(reachableGridRuns(grid, times, 10).length, 1);
  assert.equal(reachableGridRuns(grid, times, 30).length, 2);
  assert.deepEqual(reachableGridRuns(grid, times, 0), []);
});

test('contours keep unreachable cells empty and honor the selected time', () => {
  const [first, last] = travelTimeContours(grid, times, 20);
  assert.deepEqual([first.minutes, last.minutes], [15, 20]);
  assert.equal(contains(first.geometry, [103.61, 1.2]), true);
  assert.equal(contains(first.geometry, [103.6, 1.21]), false);
  assert.equal(contains(last.geometry, [103.6, 1.21]), true);
  assert.equal(contains(last.geometry, [103.62, 1.2]), false);
  assert.deepEqual(travelTimeContours(grid, times, 0), []);
  assert.deepEqual(travelTimeContours(grid, times, 91), []);
});

test('contours leave an enclosed unreachable cell empty', () => {
  const smallGrid = { rows: 3, cols: 3, min_lat: 0, min_lng: 0, step: 1, unreachable: 255 };
  const [{ geometry }] = travelTimeContours(smallGrid, new Uint8Array([0, 0, 0, 0, 255, 0, 0, 0, 0]), 15);
  assert.equal(contains(geometry, [1, 1]), false);
  assert.equal(contains(geometry, [1.1, 1]), false);
  assert.equal(contains(geometry, [0.1, 0.1]), true);
});

test('diagonally adjacent reachable cells do not fill the gap between them', () => {
  const smallGrid = { rows: 2, cols: 2, min_lat: 0, min_lng: 0, step: 1, unreachable: 255 };
  const [{ geometry }] = travelTimeContours(smallGrid, new Uint8Array([0, 255, 255, 0]), 15);
  assert.equal(geometry.coordinates.length, 8);
  assert.equal(geometry.coordinates.every(([ring]) => ring.length === 4), true);
});

test('published grid provides usable rows for representative Singapore origins', async () => {
  const fetcher = async url => {
    try { return new Response(await readFile(new URL(`../${url.replace(/^\.\//, '')}`, import.meta.url))); }
    catch { return new Response('', { status: 404 }); }
  };
  for (const origin of [{ lat: 1.2764, lng: 103.8457 }, { lat: 1.3048, lng: 103.8318 }, { lat: 1.3691, lng: 103.8454 }, { lat: 1.4304, lng: 103.8352 }, { lat: 1.3521, lng: 103.944 }]) {
    const { grid, minutes } = await loadTravelTimeGrid(origin, fetcher);
    assert.notEqual(gridMinutesAt(grid, minutes, origin), null);
    assert.ok(reachableGridRuns(grid, minutes, 30).length > 0);
  }
  await assert.rejects(loadTravelTimeGrid({ lat: 1.12, lng: 103.8 }, fetcher), /travel-origin/);
});
