export function formatPlaceReason(reason = '') {
  return String(reason ?? '')
    .replace(/([^\s\n/][^\n/]*?님)\s*추천\s*(\d{2}\.\d{1,2}\.\d{1,2})(\s*\/\s*)?/g, (_, name, date, slash) => `${name} (추천일: 20${date})${slash ? ' / ' : ''}`)
    .replace(/([^\s\n/][^\n/]*?님)\s*추천(?=\s|$|\/)/g, '$1')
    .replace(/(방문)\s+(\d{2}\.\d{1,2}\.\d{1,2})/g, '$1 (추천일: 20$2)');
}

function normalizeComparisonText(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function upsertUserPlace(places, nextPlace) {
  const remaining = places.filter((place) => place.id !== nextPlace.id);
  return [nextPlace, ...remaining];
}

export function removeUserPlace(places, placeId) {
  return places.filter((place) => place.id !== placeId);
}

export function findDuplicatePlace(places, candidatePlace) {
  const candidateName = normalizeComparisonText(candidatePlace?.name);
  const candidateAddress = normalizeComparisonText(candidatePlace?.address);
  if (!candidateName || !candidateAddress) return null;

  return (
    places.find((place) => {
      if (!place || place.id === candidatePlace?.id) return false;
      return (
        normalizeComparisonText(place.name) === candidateName
        && normalizeComparisonText(place.address) === candidateAddress
      );
    }) || null
  );
}

export function buildCandidateFromPlace(place) {
  return {
    lat: Number(place.lat),
    lng: Number(place.lng),
    displayName: place.address || place.name || '저장된 장소',
    geocodeSource: place.geocodeSource || 'saved-place',
  };
}
