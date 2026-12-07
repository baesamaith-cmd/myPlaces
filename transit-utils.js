import { calculateDistanceMeters as distance } from './geo-utils.js';

const cache = new WeakMap();
export function buildTransitIndex(data) {
  if (!data || typeof data !== 'object') return { stopEntries: [], stopToRoutes: new Map(), railLines: new Map(), busRoutes: {} };
  if (cache.has(data)) return cache.get(data);
  const stops = data.stops || {};
  const busRoutes = data.busRoutes || {};
  const stopEntries = Object.entries(stops).filter(([, s]) => Array.isArray(s) && Number.isFinite(s[0]) && Number.isFinite(s[1]));
  const stopToRoutes = new Map();
  for (const [serviceNo, directions] of Object.entries(busRoutes)) {
    if (!Array.isArray(directions)) continue;
    directions.forEach((seq, dirIdx) => {
      if (!Array.isArray(seq)) return;
      seq.forEach((code, stopIdx) => {
        if (!stopToRoutes.has(code)) stopToRoutes.set(code, []);
        stopToRoutes.get(code).push({ serviceNo, dirIdx, stopIdx });
      });
    });
  }
  const railLines = new Map();
  for (const station of Array.isArray(data.railStations) ? data.railStations : []) {
    if (!Number.isFinite(station.lat) || !Number.isFinite(station.lng) || !Array.isArray(station.codes)) continue;
    for (const code of station.codes) {
      const match = typeof code === 'string' && code.match(/^([A-Z]+)(\d+)?$/);
      if (!match) continue;
      const line = match[1], num = match[2] === undefined ? (line === 'CG' && station.codes.includes('EW4') ? 0 : NaN) : Number(match[2]);
      if (!railLines.has(line)) railLines.set(line, []);
      railLines.get(line).push({ station, line, num });
    }
  }
  for (const stations of railLines.values()) stations.sort((a, b) => (Number.isFinite(a.num) ? a.num : Infinity) - (Number.isFinite(b.num) ? b.num : Infinity));
  const index = { stopEntries, stopToRoutes, railLines, busRoutes, stops };
  cache.set(data, index);
  return index;
}

export function findDirectTransitPlaces(places, origin, index, options = {}) {
  if (!Array.isArray(places) || !origin || !Number.isFinite(origin.lat) || !Number.isFinite(origin.lng) || !index?.stopToRoutes || !index?.railLines || !options || typeof options !== 'object') return [];
  const { mode = 'all', maxMinutes = 30, maxWalkBusMeters = 450, maxWalkRailMeters = 1000 } = options;
  if (!['all', 'bus', 'rail'].includes(mode) || !(maxMinutes >= 0) || !(maxWalkBusMeters >= 0) || !(maxWalkRailMeters >= 0)) return [];
  const best = new Map();
  const consider = (place, route, minutes) => {
    if (!Number.isFinite(minutes) || (maxMinutes !== 0 && minutes > maxMinutes)) return;
    let entry = best.get(place);
    if (!entry) { entry = { route, minutes, lines: new Set() }; best.set(place, entry); }
    entry.lines.add(route.line);
    if (minutes < entry.minutes) { entry.route = route; entry.minutes = minutes; }
  };
  const makeRoute = (kind, line, board, alight, stopCount, walkBoard, walkAlight, pathCoords, minutes) => ({ kind, line, boardName: board[2], alightName: alight[2], stopCount, walkMeters: Math.round(walkBoard + walkAlight), estimatedMinutes: Math.max(1, Math.round(minutes)), exactMinutes: minutes, pathCoords, originPoint: [origin.lat, origin.lng], boardPoint: board.slice(0, 2), alightPoint: alight.slice(0, 2) });
  const walk = (a, b) => distance(a[0], a[1], b[0], b[1]);
  const start = [origin.lat, origin.lng];
  if (mode !== 'rail') {
    for (const [code, board] of index.stopEntries) {
      const walkBoard = walk(start, board);
      if (walkBoard > maxWalkBusMeters) continue;
      for (const { serviceNo, dirIdx, stopIdx } of index.stopToRoutes.get(code) || []) {
        const seq = index.busRoutes[serviceNo][dirIdx];
        let routeDistance = 0, previous = board;
        for (let i = stopIdx + 1; i < seq.length; i++) {
          const alight = index.stops[seq[i]];
          if (!Array.isArray(alight) || !Number.isFinite(alight[0]) || !Number.isFinite(alight[1])) continue;
          routeDistance += walk(previous, alight); previous = alight;
          const base = routeDistance / 350 + (i - stopIdx) * 0.4 + 2 + walkBoard / 75;
          if (maxMinutes !== 0 && base > maxMinutes) break;
          for (const place of places) {
            const walkAlight = distance(alight[0], alight[1], place?.lat, place?.lng);
            if (walkAlight > maxWalkBusMeters) continue;
            const minutes = base + walkAlight / 75;
            if (maxMinutes !== 0 && minutes > maxMinutes) continue;
            const path = seq.slice(stopIdx, i + 1).map(c => index.stops[c]).filter(s => Array.isArray(s) && Number.isFinite(s[0]) && Number.isFinite(s[1])).map(s => s.slice(0, 2));
            consider(place, makeRoute('bus', serviceNo, board, alight, i - stopIdx, walkBoard, walkAlight, path, minutes), minutes);
          }
        }
      }
    }
  }
  if (mode !== 'bus') for (const [line, stations] of index.railLines) {
    for (let b = 0; b < stations.length; b++) {
      const board = stations[b].station, boardPoint = [board.lat, board.lng, board.name], walkBoard = walk(start, boardPoint);
      if (walkBoard > maxWalkRailMeters) continue;
      for (let a = 0; a < stations.length; a++) {
        const alight = stations[a].station;
        if (board.name === alight.name) continue;
        const alightPoint = [alight.lat, alight.lng, alight.name];
        const count = Number.isFinite(stations[b].num) && Number.isFinite(stations[a].num) ? Math.abs(stations[b].num - stations[a].num) : Math.max(1, Math.round(walk(boardPoint, alightPoint) / 1100));
        for (const place of places) {
          const walkAlight = distance(alight.lat, alight.lng, place?.lat, place?.lng);
          if (walkAlight > maxWalkRailMeters) continue;
          const minutes = Math.max(2, count * 2.2) + 2 + (walkBoard + walkAlight) / 75;
          if (maxMinutes !== 0 && minutes > maxMinutes) continue;
          let path = stations.slice(Math.min(a, b), Math.max(a, b) + 1).map(({ station: s }) => [s.lat, s.lng]);
          if (a < b) path = path.reverse();
          consider(place, makeRoute('rail', line, boardPoint, alightPoint, count, walkBoard, walkAlight, path, minutes), minutes);
        }
      }
    }
  }
  return [...best].map(([place, { route, lines }]) => ({ ...place, directRoute: { ...route, altLines: [...lines].filter(line => line !== route.line).slice(0, 4) } })).sort((a, b) => a.directRoute.estimatedMinutes - b.directRoute.estimatedMinutes);
}

export function buildDirectTransitGrid(grid, origin, index, mode = 'all') {
  if (!grid || !Number.isInteger(grid.rows) || !Number.isInteger(grid.cols) || grid.rows < 1 || grid.cols < 1 ||
      !Number.isFinite(grid.step) || grid.step <= 0 || !Number.isFinite(grid.min_lat) || !Number.isFinite(grid.min_lng) || grid.unreachable !== 255) throw new Error('Invalid grid');
  let land;
  try { land = Uint8Array.from(atob(grid.land_mask), char => char.charCodeAt(0)); }
  catch { throw new Error('Invalid grid'); }
  if (land.length !== grid.rows * grid.cols) throw new Error('Invalid grid');
  const cells = [];
  for (let cell = 0; cell < land.length; cell++) {
    if (land[cell] === 1) cells.push({ cell, lat: grid.min_lat + Math.floor(cell / grid.cols) * grid.step, lng: grid.min_lng + (cell % grid.cols) * grid.step });
  }
  const minutes = new Uint8Array(land.length).fill(grid.unreachable);
  for (const result of findDirectTransitPlaces(cells, origin, index, { mode, maxMinutes: 90 })) {
    minutes[result.cell] = Math.ceil(result.directRoute.exactMinutes);
  }
  return { grid, minutes };
}
