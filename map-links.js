function buildQueryValue(place) {
  const lat = Number(place?.lat);
  const lng = Number(place?.lng);

  if (place?.lat != null && place?.lng != null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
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
  if ((place?.lat == null || place?.lng == null) && place?.name && place?.address) destination = `${place.name}, ${place.address}`;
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
