export function decodePolyline(encoded) {
  if (typeof encoded !== 'string' || !encoded || encoded.length > 100000) throw new Error('Invalid route geometry');
  const points = [];
  let offset = 0, lat = 0, lng = 0;
  function coordinate() {
    let result = 0, shift = 0, value;
    do {
      if (offset >= encoded.length || shift > 25) throw new Error('Invalid route geometry');
      value = encoded.charCodeAt(offset++) - 63;
      if (value < 0 || value > 63) throw new Error('Invalid route geometry');
      result |= (value & 31) << shift;
      shift += 5;
    } while (value >= 32);
    return result & 1 ? ~(result >> 1) : result >> 1;
  }
  while (offset < encoded.length) {
    lat += coordinate();
    lng += coordinate();
    if (Math.abs(lat) > 9000000 || Math.abs(lng) > 18000000) throw new Error('Invalid route geometry');
    points.push([lat / 100000, lng / 100000]);
  }
  return points;
}

export function parseOneMapRoute(data) {
  const itinerary = data?.plan?.itineraries?.[0];
  if (!Array.isArray(itinerary?.legs) || !itinerary.legs.length) throw new Error('No route available');
  const legs = itinerary.legs.map(leg => {
    const points = decodePolyline(leg?.legGeometry?.points);
    if (points.length < 2) throw new Error('Invalid route geometry');
    return { mode: leg.mode, route: leg.routeShortName || leg.route || '', from: leg.from?.name || '', to: leg.to?.name || '', points };
  });
  return { legs, duration: itinerary.duration };
}

export async function fetchOneMapRoute(endpoint, origin, destination, fetcher = fetch) {
  const valid = point => Number.isFinite(point?.lat) && Number.isFinite(point?.lng) &&
    point.lat >= 1.1 && point.lat <= 1.5 && point.lng >= 103.5 && point.lng <= 104.1;
  if (!valid(origin) || !valid(destination)) throw new Error('Invalid route location');
  const response = await fetcher(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ origin, destination }),
  });
  if (!response.ok) throw new Error('Route unavailable');
  return parseOneMapRoute(await response.json());
}
