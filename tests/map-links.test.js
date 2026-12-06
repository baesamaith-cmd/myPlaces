import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleMapsPlaceUrl,
  buildGoogleMapsDirectionsUrl,
  buildPlaceActionLinks,
} from '../map-links.js';

test('buildGoogleMapsPlaceUrl prefers lat/lng coordinates for precise map viewing', () => {
  const url = buildGoogleMapsPlaceUrl({
    name: 'JJ Sarawak Noodle',
    address: '3 Yung Sheng Rd, Singapore 618499',
    lat: 1.3381,
    lng: 103.7192,
  });

  assert.equal(
    url,
    'https://www.google.com/maps/search/?api=1&query=1.3381%2C103.7192'
  );
});

test('buildGoogleMapsDirectionsUrl uses coordinates as destination', () => {
  const url = buildGoogleMapsDirectionsUrl({ lat: 1.3381, lng: 103.7192 });

  assert.equal(
    url,
    'https://www.google.com/maps/dir/?api=1&destination=1.3381%2C103.7192'
  );
});

test('buildPlaceActionLinks falls back to address when coordinates are unavailable', () => {
  const links = buildPlaceActionLinks({
    name: 'JJ Sarawak Noodle',
    address: '3 Yung Sheng Rd, Singapore 618499',
  });

  assert.deepEqual(links, {
    viewUrl:
      'https://www.google.com/maps/search/?api=1&query=3%20Yung%20Sheng%20Rd%2C%20Singapore%20618499',
    directionsUrl:
      'https://www.google.com/maps/dir/?api=1&destination=JJ%20Sarawak%20Noodle%2C%203%20Yung%20Sheng%20Rd%2C%20Singapore%20618499',
  });
});

test('buildGoogleMapsPlaceUrl prefers a valid HTTPS saved URL', () => {
  assert.equal(buildGoogleMapsPlaceUrl({ googleMapsUrl: 'https://maps.google.com/place/123', lat: 1, lng: 2 }), 'https://maps.google.com/place/123');
  assert.equal(buildGoogleMapsPlaceUrl({ googleMapsUrl: 'http://example.com', lat: 1, lng: 2 }), 'https://www.google.com/maps/search/?api=1&query=1%2C2');
});


test('named directions preserve the precise destination, origin and transit mode', () => {
  const links = buildPlaceActionLinks({ name: 'Restaurant', lat: 1.3, lng: 103.8 }, { origin: { lat: 1.31, lng: 103.81 }, travelmode: 'transit' });
  assert.equal(links.directionsUrl, 'https://www.google.com/maps/dir/?api=1&destination=1.3%2C103.8&origin=1.31,103.81&travelmode=transit');
  assert.match(buildGoogleMapsDirectionsUrl({ name: 'Cafe', lat: 40, lng: -74 }), /destination=40%2C-74/);
  assert.match(buildGoogleMapsDirectionsUrl({ name: 'Cafe', address: 'Orchard', lat: null, lng: null }), /Cafe%2C%20Orchard/);
});
