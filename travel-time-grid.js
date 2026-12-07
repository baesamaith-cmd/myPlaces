export function gridCellForPoint(grid, point) {
  if (!grid || !Number.isInteger(grid.rows) || !Number.isInteger(grid.cols) ||
      grid.rows < 1 || grid.cols < 1 || !Number.isFinite(grid.step) || grid.step <= 0 ||
      !Number.isFinite(grid.min_lat) || !Number.isFinite(grid.min_lng) ||
      !Number.isFinite(point?.lat) || !Number.isFinite(point?.lng)) return null;
  const row = Math.round((point.lat - grid.min_lat) / grid.step);
  const col = Math.round((point.lng - grid.min_lng) / grid.step);
  if (row < 0 || row >= grid.rows || col < 0 || col >= grid.cols) return null;
  return row * grid.cols + col;
}

export function gridMinutesAt(grid, minutes, point) {
  const cell = gridCellForPoint(grid, point);
  if (cell === null || !(minutes instanceof Uint8Array) || minutes.length !== grid.rows * grid.cols) return null;
  return minutes[cell] === grid.unreachable ? null : minutes[cell];
}

export function filterPlacesByTravelTime(places, grid, minutes, maxMinutes) {
  if (!Array.isArray(places) || !Number.isFinite(maxMinutes) || maxMinutes <= 0) return [];
  return places.flatMap(place => {
    const travelMinutes = gridMinutesAt(grid, minutes, place);
    return travelMinutes !== null && travelMinutes <= maxMinutes ? [{ ...place, travelMinutes }] : [];
  });
}

export function reachableGridRuns(grid, minutes, maxMinutes) {
  if (!grid || !(minutes instanceof Uint8Array) || minutes.length !== grid.rows * grid.cols ||
      !Number.isFinite(maxMinutes) || maxMinutes <= 0) return [];
  const runs = [];
  for (let row = 0; row < grid.rows; row++) {
    let start = -1;
    for (let col = 0; col <= grid.cols; col++) {
      const value = minutes[row * grid.cols + col];
      const reachable = col < grid.cols && value !== grid.unreachable && value <= maxMinutes;
      if (reachable && start < 0) start = col;
      if (!reachable && start >= 0) {
        runs.push([
          [grid.min_lat + (row - 0.5) * grid.step, grid.min_lng + (start - 0.5) * grid.step],
          [grid.min_lat + (row + 0.5) * grid.step, grid.min_lng + (col - 0.5) * grid.step],
        ]);
        start = -1;
      }
    }
  }
  return runs;
}

export function travelTimeContours(grid, minutes, maxMinutes) {
  if (!grid || !Number.isInteger(grid.rows) || !Number.isInteger(grid.cols) || grid.rows < 1 || grid.cols < 1 ||
      !Number.isFinite(grid.min_lat) || !Number.isFinite(grid.min_lng) || !Number.isFinite(grid.step) || grid.step <= 0 ||
      !(minutes instanceof Uint8Array) || minutes.length !== grid.rows * grid.cols ||
      !Number.isFinite(maxMinutes) || maxMinutes <= 0 || maxMinutes > 90) return [];
  const thresholds = [15, 30, 45, 60, 75, 90].filter(value => value < maxMinutes).concat(maxMinutes);
  return thresholds.map(limit => {
    const polygons = [];
    const reachable = (row, col) => row >= 0 && row < grid.rows && col >= 0 && col < grid.cols &&
      minutes[row * grid.cols + col] !== grid.unreachable && minutes[row * grid.cols + col] <= limit;
    const coordinate = ([col, row]) => [grid.min_lng + col * grid.step, grid.min_lat + row * grid.step];
    for (let row = -1; row < grid.rows; row++) {
      for (let col = -1; col < grid.cols; col++) {
        const corners = [[col, row], [col + 1, row], [col + 1, row + 1], [col, row + 1]];
        const active = [reachable(row, col), reachable(row, col + 1), reachable(row + 1, col + 1), reachable(row + 1, col)];
        const count = active.filter(Boolean).length;
        if (!count) continue;
        const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const add = points => { const ring = points.map(coordinate); ring.push(ring[0]); polygons.push([ring]); };
        if (count === 2 && active[0] === active[2]) {
          active.forEach((isActive, i) => {
            if (isActive) add([midpoint(corners[(i + 3) % 4], corners[i]), corners[i], midpoint(corners[i], corners[(i + 1) % 4])]);
          });
          continue;
        }
        const ring = [];
        for (let i = 0; i < 4; i++) {
          if (active[i]) ring.push(corners[i]);
          if (active[i] !== active[(i + 1) % 4]) ring.push(midpoint(corners[i], corners[(i + 1) % 4]));
        }
        add(ring);
      }
    }
    return { minutes: limit, geometry: { type: 'MultiPolygon', coordinates: polygons } };
  });
}

export async function loadTravelTimeGrid(origin, fetcher = fetch) {
  const response = await fetcher('./data/reachability/manifest.json');
  if (!response.ok) throw new Error('travel-data');
  const grid = await response.json();
  const cell = gridCellForPoint(grid, origin);
  if (grid.format !== 1 || grid.unreachable !== 255 || grid.max_minutes !== 90 ||
      grid.rows !== 67 || grid.cols !== 101 || cell === null) throw new Error('travel-origin');
  const count = grid.rows * grid.cols;
  let land;
  try { land = Uint8Array.from(atob(grid.land_mask), char => char.charCodeAt(0)); }
  catch { throw new Error('travel-data'); }
  if (land.length !== count) throw new Error('travel-data');
  if (land[cell] !== 1) throw new Error('travel-origin');
  const chunkSize = 50;
  const start = Math.floor(cell / chunkSize) * chunkSize;
  const end = Math.min(start + chunkSize, count);
  const offset = (cell - start) * count;
  const filename = `${String(start).padStart(4, '0')}-${String(end).padStart(4, '0')}.bin`;
  const rowResponse = await fetcher(`./data/reachability/${filename}`);
  if (!rowResponse.ok) throw new Error('travel-data');
  const bytes = new Uint8Array(await rowResponse.arrayBuffer());
  if (rowResponse.status !== 200 || bytes.length !== (end - start) * count) {
    throw new Error('travel-data');
  }
  const minutes = bytes.slice(offset, offset + count);
  for (let i = 0; i < count; i++) if (land[i] !== 1) minutes[i] = 255;
  if (minutes[cell] === 255 || minutes.reduce((sum, value) => sum + (value !== 255 && value <= 30), 0) < 3) {
    throw new Error('travel-origin');
  }
  return { grid, minutes };
}
