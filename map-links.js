function buildQueryValue(place) {
  const lat = Number(place?.lat);
  const lng = Number(place?.lng);

  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    return `${lat},${lng}`;
  }

  const fallback = `${place?.address || place?.name || ''}`.trim();
  if (!fallback) {
    throw new Error('Place must include coordinates or an address.');
  }

  return fallback;
}

export function buildGoogleMapsPlaceUrl(place) {
  try {
    if (typeof place?.googleMapsUrl === 'string' && /^https:\/\//i.test(place.googleMapsUrl) && new URL(place.googleMapsUrl).protocol === 'https:') return place.googleMapsUrl;
  } catch {}
  const query = encodeURIComponent(buildQueryValue(place));
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export function buildGoogleMapsDirectionsUrl(place, options = {}) {
  let destination = buildQueryValue(place);
  if (place?.name) {
    const lat = Number(place.lat), lng = Number(place.lng);
    const hasCoordinates = place.lat != null && place.lng != null && Number.isFinite(lat) && Number.isFinite(lng);
    const location = place.address || (hasCoordinates ? (lat >= 1.1 && lat <= 1.5 && lng >= 103.5 && lng <= 104.2 ? 'Singapore' : `${lat},${lng}`) : '');
    destination = [place.name, location].filter(Boolean).join(', ');
  }
  let url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
  if (Number.isFinite(options?.origin?.lat) && Number.isFinite(options?.origin?.lng)) url += `&origin=${options.origin.lat},${options.origin.lng}`;
  if (options?.travelmode) url += `&travelmode=${encodeURIComponent(options.travelmode)}`;
  return url;
}

export function buildPlaceActionLinks(place, options = {}) {
  return {
    viewUrl: buildGoogleMapsPlaceUrl(place),
    directionsUrl: buildGoogleMapsDirectionsUrl(place, options),
  };
}
