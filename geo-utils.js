export function calculateDistanceMeters(lat1, lng1, lat2, lng2) {
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return Infinity;
  const radians = Math.PI / 180;
  const dLat = (lat2 - lat1) * radians;
  const dLng = (lng2 - lng1) * radians;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * radians) * Math.cos(lat2 * radians) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
}

export function formatDistance(meters) {
  return meters < 1000 ? `${Math.round(meters)}m` : `${(meters / 1000).toFixed(1)}km`;
}

export function filterPlacesWithinRadius(places, origin, radiusMeters) {
  if (!Array.isArray(places) || !origin || !Number.isFinite(origin.lat) || !Number.isFinite(origin.lng) || !Number.isFinite(radiusMeters) || radiusMeters < 0) return [];
  return places.map((place) => ({ ...place, distanceMeters: calculateDistanceMeters(origin.lat, origin.lng, place?.lat, place?.lng) }))
    .filter((place) => place.distanceMeters <= radiusMeters);
}

export function getBoundsForRadius(origin, radiusMeters) {
  if (!origin || !Number.isFinite(origin.lat) || !Number.isFinite(origin.lng) || !Number.isFinite(radiusMeters) || radiusMeters <= 0) {
    return null;
  }
  const latDelta = (radiusMeters / 6371000) * (180 / Math.PI);
  const cosLat = Math.max(Math.abs(Math.cos((origin.lat * Math.PI) / 180)), 0.01);
  const lngDelta = latDelta / cosLat;
  return [
    [origin.lat - latDelta, origin.lng - lngDelta],
    [origin.lat + latDelta, origin.lng + lngDelta],
  ];
}
