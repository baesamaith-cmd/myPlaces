import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const appJs = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('index starts with upload-first mobile flow and reveals later steps progressively', () => {
  const heroSection = html.match(/<section class="hero-card panel">([\s\S]*?)<\/section>/);

  assert.ok(heroSection, 'hero section should exist');
  assert.match(heroSection[1], /data-i18n-key="heroTitle"/, 'hero title should be localizable');
  assert.match(heroSection[1], /for="imageUpload"[^>]*data-i18n-key="step1Action"/, 'image upload action should stay visible at the top');
  assert.match(html, /id="languageToggleButton"/, 'language toggle should remain available across views');
  assert.doesNotMatch(heroSection[1], /id="runOcrButton"/, 'OCR button should not stay crowded in the top hero section');
  assert.doesNotMatch(heroSection[1], /id="previewButton"/, 'preview button should not stay crowded in the top hero section');
  assert.doesNotMatch(heroSection[1], /id="saveParsedPlace"/, 'save button should not stay crowded in the top hero section');
  assert.doesNotMatch(heroSection[1], /\|/, 'hero flow should not render bilingual copy side by side');

  assert.doesNotMatch(html, /data-i18n-key="captureKicker">캡처 저장</, 'capture-save section label should be removed from the screen');
  assert.doesNotMatch(html, /data-i18n-key="uploadPanelTitle">위에서 아래로 4단계만 따라가세요</, 'top-to-bottom 4-step guidance label should be removed from the screen');
  assert.doesNotMatch(html, /data-i18n-key="mvpBadge">MVP</, 'MVP badge should be removed from the screen');
  assert.doesNotMatch(html, /data-i18n-key="browseKicker">둘러보기</, 'browse section kicker should be removed from the screen');
  assert.doesNotMatch(html, /data-i18n-key="filterPanelTitle">저장된 장소 필터</, 'saved-place filter title should be removed from the screen');
  assert.doesNotMatch(html, /data-i18n-key="categoryFilterLabel">카테고리</, 'category label should be removed from the screen');
  assert.doesNotMatch(appJs, /\bcaptureKicker:\s*['"]/,'removed capture-save translation key should be deleted from app.js');
  assert.doesNotMatch(appJs, /\buploadPanelTitle:\s*['"]/,'removed upload-panel title key should be deleted from app.js');
  assert.doesNotMatch(appJs, /\bmvpBadge:\s*['"]/,'removed MVP badge key should be deleted from app.js');
  assert.doesNotMatch(appJs, /\bbrowseKicker:\s*['"]/,'removed browse kicker key should be deleted from app.js');
  assert.doesNotMatch(appJs, /\bfilterPanelTitle:\s*['"]/,'removed filter panel title key should be deleted from app.js');
  assert.doesNotMatch(appJs, /\bcategoryFilterLabel:\s*['"]/,'removed category filter label key should be deleted from app.js');
  assert.doesNotMatch(appJs, /\bcategoryAllOption:\s*['"]/,'removed category filter option key should be deleted from app.js');
  assert.doesNotMatch(html, /id="categoryFilter"/, 'category dropdown should be removed from the screen');
  assert.match(html, /<section id="uploadPanel" class="panel upload-panel" hidden>/, 'upload step panel shell should stay hidden until a file/edit flow reveals it');
  assert.doesNotMatch(appJs, /const categoryFilter = document.getElementById\('categoryFilter'\);/, 'category dropdown DOM lookup should be removed from app.js');
  assert.doesNotMatch(appJs, /function renderCategories\(/, 'category dropdown rendering helper should be removed from app.js');
  assert.doesNotMatch(appJs, /categoryFilter\.addEventListener\('change', renderPlaces\);/, 'category dropdown event listener should be removed from app.js');

  assert.match(html, /id="ocrStepSection"[^>]*hidden/, 'OCR step should be hidden initially');
  assert.match(html, /id="reviewStepSection"[^>]*hidden/, 'review step should be hidden initially');
  assert.match(html, /id="saveStepSection"[^>]*hidden/, 'save step should be hidden initially');
  assert.match(html, /id="runOcrButton"[^>]*data-i18n-key="step2Action"/, 'OCR action should exist in its own stage section');
  assert.match(html, /id="previewButton"[^>]*data-i18n-key="step3Action"/, 'address confirmation action should exist in its own stage section');
  assert.match(html, /id="saveParsedPlace"[^>]*data-i18n-key="step4Action"/, 'save action should exist in its own stage section');
});

test('all non-directions actions share one unified button color treatment', () => {
  assert.match(html, /for="imageUpload"[^>]*class="[^"]*flow-action-button[^"]*primary-button[^"]*"/, 'upload action should use the shared primary button style');
  assert.match(html, /id="runOcrButton"[^>]*class="[^"]*flow-action-button[^"]*primary-button[^"]*"/, 'OCR action should use the shared primary button style');
  assert.match(html, /id="previewButton"[^>]*class="[^"]*flow-action-button[^"]*primary-button[^"]*"/, 'preview action should use the shared primary button style');
  assert.match(html, /id="saveParsedPlace"[^>]*class="[^"]*flow-action-button[^"]*primary-button[^"]*"/, 'save action should use the shared primary button style');
  assert.match(html, /id="cancelEditButton"[^>]*class="[^"]*primary-button[^"]*"/, 'cancel edit action should use the shared primary button style');
  assert.match(html, /id="syncNowButton"[^>]*class="[^"]*primary-button[^"]*"/, 'shared sync action should use the shared primary button style');
  assert.match(appJs, /class=\"place-action-link primary-button\"/, 'saved-place view action should use the shared primary button style');
  assert.match(html, /data-i18n-key="stepActionHint"/, 'progressive flow should include a consistent tap hint for the next action');
  assert.match(html, /data-i18n-key="ocrStatusIdle"/, 'idle OCR guidance should be localized through a translation key');
});

test('capture-save MVP flow no longer shows a separate change-image panel copy', () => {
  assert.doesNotMatch(html, /data-i18n-key="uploadLabel"/, 'separate change-image label should be removed for the MVP flow');
  assert.doesNotMatch(html, /data-i18n-key="uploadDropzoneTitle"/, 'change-image dropzone title should be removed for the MVP flow');
  assert.doesNotMatch(html, /data-i18n-key="uploadDropzoneBody"/, 'change-image helper copy should be removed for the MVP flow');
  assert.doesNotMatch(appJs, /uploadLabel:\s*'Change image'/, 'legacy change-image translation copy should be removed from app code too');
  assert.doesNotMatch(appJs, /uploadDropzoneTitle:\s*'Pick another screenshot'/, 'legacy reselect-screenshot title should be removed from app code too');
  assert.doesNotMatch(appJs, /uploadDropzoneBody:\s*'Change the file to rerun OCR and address confirmation\.'/,'legacy change-image helper copy should be removed from app code too');
  assert.match(html, /<input id="imageUpload" type="file" accept="image\/\*" hidden \/>/, 'file input should still exist for the top upload action');
});

test('index exposes simplified shared Supabase controls', () => {
  assert.match(html, /Shared cloud/, 'shared cloud title should exist');
  assert.match(html, /무료 Supabase 공용 저장소/, 'shared cloud section should describe the free shared store');
  assert.match(html, /id="syncNowButton"/, 'manual shared sync button should exist');
  assert.doesNotMatch(html, /exportJsonButton/, 'JSON export button should be removed');
  assert.doesNotMatch(html, /importJsonButton/, 'JSON import button should be removed');
  assert.doesNotMatch(html, /importJsonInput/, 'JSON import input should be removed');
  assert.doesNotMatch(html, /JSON/, 'JSON backup/import copy should be removed from the UI');
  assert.doesNotMatch(html, /id="syncEmailInput"/, 'email auth input should be removed');
  assert.doesNotMatch(html, /id="sendMagicLinkButton"/, 'magic link button should be removed');
  assert.doesNotMatch(html, /id="signOutButton"/, 'sign out button should be removed');
  assert.match(html, /src="\.\/config\.js"/, 'config.js should load before app.js');
});

test('index keeps only name address and reason input fields', () => {
  assert.match(html, /id="parsedName"/, 'name field should exist');
  assert.match(html, /id="parsedAddress"/, 'address field should exist');
  assert.match(html, /id="parsedReason"/, 'reason field should exist');
  assert.match(html, /id="parsedName"[^>]*data-i18n-placeholder="parsedNamePlaceholder"/, 'name placeholder should be localizable');
  assert.match(html, /id="parsedAddress"[^>]*data-i18n-placeholder="parsedAddressPlaceholder"/, 'address placeholder should be localizable');
  assert.match(html, /id="parsedReason"[^>]*data-i18n-placeholder="parsedReasonPlaceholder"/, 'reason placeholder should be localizable');
  assert.doesNotMatch(html, /id="parsedHours"/, 'hours field should be removed');
  assert.doesNotMatch(html, /id="parsedCategory"/, 'category field should be removed');
});

test('index no longer exposes raw OCR text controls and instead keeps only the normal review fields', () => {
  assert.doesNotMatch(html, /id="sourceTextPreview"/, 'raw OCR text field should be removed');
  assert.doesNotMatch(html, /id="copySourceTextButton"/, 'copy OCR text button should be removed');
  assert.doesNotMatch(html, /id="fillNameFromOcrButton"/, 'OCR-to-name helper should be removed');
  assert.doesNotMatch(html, /id="fillAddressFromOcrButton"/, 'OCR-to-address helper should be removed');
  assert.doesNotMatch(html, /id="fillReasonFromOcrButton"/, 'OCR-to-reason helper should be removed');
  assert.doesNotMatch(html, /id="appendSourceTextToggle"/, 'append OCR helper toggle should be removed');
  assert.doesNotMatch(html, /id="ocrLineSuggestionList"/, 'OCR line suggestion chips should be removed with the raw OCR view');
});

test('app localizes UI from browser language and lets users override it with a visible toggle button', () => {
  assert.match(appJs, /navigator\.languages \?\? \[navigator\.language\]/, 'app should inspect browser language preferences');
  assert.match(appJs, /function detectPreferredLanguage\(/, 'app should detect the preferred UI language');
  assert.match(appJs, /const LANGUAGE_STORAGE_KEY = 'myPlaces\.uiLanguage\.v1';/, 'app should persist a manual language choice');
  assert.match(appJs, /function loadSavedLanguage\(/, 'app should restore a previously chosen language');
  assert.match(appJs, /let currentLanguage = loadSavedLanguage\(\) \|\| detectPreferredLanguage\(\);/, 'app should prefer a saved language override before browser detection');
  assert.match(appJs, /document\.documentElement\.lang = currentLanguage/, 'app should update the document language');
  assert.match(appJs, /function applyTranslations\(/, 'app should apply localized copy to the DOM');
  assert.match(appJs, /function updateLanguageToggleButton\(/, 'app should keep the language toggle label in sync');
  assert.match(appJs, /function setLanguage\(/, 'app should expose a language switcher');
  assert.match(appJs, /localStorage\.setItem\(LANGUAGE_STORAGE_KEY, nextLanguage\)/, 'app should persist the chosen language');
  assert.match(appJs, /languageToggleButton\?\.addEventListener\('click', \(\) => setLanguage\(currentLanguage === 'ko' \? 'en' : 'ko'\)\)/, 'language toggle button should switch between Korean and English');
  assert.match(appJs, /data-i18n-key/, 'app should look for localizable text nodes');
  assert.match(appJs, /data-i18n-placeholder/, 'app should localize placeholders too');
});

test('OCR completion now auto-fills the save reason with the OCR text instead of exposing raw-text helpers', () => {
  assert.doesNotMatch(appJs, /const sourceTextPreview = document.getElementById\('sourceTextPreview'\);/, 'app should stop referencing a raw OCR text field');
  assert.doesNotMatch(appJs, /const copySourceTextButton = document.getElementById\('copySourceTextButton'\);/, 'app should stop referencing the copy OCR helper');
  assert.doesNotMatch(appJs, /const fillNameFromOcrButton = document.getElementById\('fillNameFromOcrButton'\);/, 'app should stop referencing OCR helper buttons');
  assert.doesNotMatch(appJs, /const fillAddressFromOcrButton = document.getElementById\('fillAddressFromOcrButton'\);/, 'app should stop referencing OCR helper buttons');
  assert.doesNotMatch(appJs, /const fillReasonFromOcrButton = document.getElementById\('fillReasonFromOcrButton'\);/, 'app should stop referencing OCR helper buttons');
  assert.doesNotMatch(appJs, /function getSelectedSourceText\(/, 'app should remove selected-snippet helper logic');
  assert.doesNotMatch(appJs, /function buildFieldInsertValue\(/, 'app should remove append-helper insertion logic');
  assert.match(appJs, /fieldRefs\.reason\.value = latestSourceText \|\| parsed\.reason \|\| '';/, 'OCR completion should fill the save reason with the raw OCR text first');
});

test('app preprocesses screenshots before OCR to improve recognition quality', () => {
  assert.match(appJs, /async function preprocessImageForOcr\(/, 'app should preprocess screenshots before OCR');
  assert.match(appJs, /canvas\.getContext\('2d'/, 'OCR preprocessing should use a canvas context');
  assert.match(appJs, /ctx\.filter = 'grayscale\(1\) contrast\(1\.35\) brightness\(1\.08\)'/, 'OCR preprocessing should increase grayscale contrast and brightness');
  assert.match(appJs, /window\.Tesseract\.recognize\(preparedImage, 'eng'/, 'OCR should run against the preprocessed image when possible');
});

test('app no longer renders OCR line chips when raw OCR helpers are removed', () => {
  assert.doesNotMatch(appJs, /buildOcrLineSuggestions/, 'app should stop using OCR line suggestion helper output in the UI');
  assert.doesNotMatch(appJs, /const ocrLineSuggestionList = document.getElementById\('ocrLineSuggestionList'\);/, 'app should stop referencing the OCR line suggestion container');
  assert.doesNotMatch(appJs, /function renderOcrLineSuggestions\(/, 'app should remove tappable OCR line chips');
  assert.doesNotMatch(appJs, /applySuggestedOcrLine\(/, 'app should remove one-tap OCR chip insertion');
});

test('app numbers the guided mobile flow buttons so users can follow the order clearly', () => {
  assert.match(appJs, /step1Action: '1\. 이미지 업로드'/, 'Korean upload action should include step number 1');
  assert.match(appJs, /step2Action: '2\. OCR 실행'/, 'Korean OCR action should include step number 2');
  assert.match(appJs, /step3Action: '3\. 주소 확인'/, 'Korean address confirmation action should include step number 3');
  assert.match(appJs, /step4Action: '4\. 저장하기'/, 'Korean save action should include step number 4');
  assert.match(appJs, /cancelEditButton: '4-1\. 수정 취소'/, 'Korean cancel edit action should include a sub-step number');
  assert.match(appJs, /step1Action: '1\. Image Upload'/, 'English upload action should include step number 1');
  assert.match(appJs, /step2Action: '2\. Run OCR'/, 'English OCR action should include step number 2');
  assert.match(appJs, /step3Action: '3\. Check Address'/, 'English address check action should include step number 3');
  assert.match(appJs, /mapBadgeAddress: 'Address Check'/, 'English map badge should use the shorter address check label');
  assert.match(appJs, /step4Action: '4\. Save Place'/, 'English save action should include step number 4');
  assert.match(appJs, /cancelEditButton: '4-1\. Cancel Edit'/, 'English cancel edit action should include a sub-step number');
});

test('app progressively reveals later ingestion steps and uses smartphone-friendly auto-scroll rules', () => {
  assert.match(appJs, /const ocrStepSection = document.getElementById\('ocrStepSection'\);/, 'app should reference the OCR step section');
  assert.match(appJs, /const reviewStepSection = document.getElementById\('reviewStepSection'\);/, 'app should reference the review step section');
  assert.match(appJs, /const saveStepSection = document.getElementById\('saveStepSection'\);/, 'app should reference the save step section');
  assert.match(appJs, /function setStepVisibility\(/, 'app should control which step panels are visible');
  assert.match(appJs, /function isCompactMobileViewport\(/, 'app should detect smartphone-sized viewports before forcing scroll behavior');
  assert.match(appJs, /function isElementComfortablyVisible\(/, 'app should skip extra scrolling when the next step is already visible enough');
  assert.match(appJs, /function shouldCenterStepOnMobile\(/, 'app should distinguish short mobile sections from tall ones before centering');
  assert.match(appJs, /function buildStepScrollOptions\(section\)/, 'app should centralize tuned scroll behavior for each step reveal');
  assert.match(appJs, /block: shouldCenterStepOnMobile\(section\) \? 'center' : 'start'/, 'mobile auto-scroll should center short sections but top-align tall ones');
  assert.match(appJs, /if \(isElementComfortablyVisible\(section\)\) return;/, 'app should avoid unnecessary scroll jumps when the section is already visible');
  assert.match(appJs, /scrollIntoView\(buildStepScrollOptions\(section\)\)/, 'app should use the tuned scroll options when progressing');
});

test('saved place cards keep edit and map actions but no delete action', () => {
  assert.match(appJs, /placeActionView/, 'saved place card should expose a localized Google Maps view action');
  assert.match(appJs, /placeActionEdit/, 'saved place card should expose a localized edit action');
  assert.doesNotMatch(appJs, /삭제하기/, 'saved place card should not expose delete action text');
  assert.doesNotMatch(appJs, /place-delete-button/, 'saved place card should not render a delete button');
  assert.match(appJs, /google-maps-icon/, 'saved place card should render a Google Maps icon');
  assert.match(appJs, /place-card-glow/, 'saved place card should use the upgraded premium card shell');
});

test('saved place cards protect edit and map actions from parent card click handling', () => {
  assert.match(appJs, /closest\('\.place-edit-button, \.place-action-link'\)/, 'card click handler should ignore action targets');
});

test('place list provides localized search, sorting, and rating controls', () => {
  assert.match(html, /id="placeSearchInput"[^>]*type="search"/);
  assert.match(html, /id="placeSortSelect"/);
  assert.match(html, /value="rating-desc"/);
  assert.match(html, /value="reviews-desc"/);
  assert.match(html, /id="parsedRating"[^>]*type="number"[^>]*min="0"[^>]*max="5"[^>]*step="0\.1"/);
  assert.match(appJs, /place-rating-badge/);
  assert.match(appJs, /place-category-badge/);
});

test('entry and unified browse controls start with results and map hidden', () => {
  for (const id of ['selectedPlacePanel', 'toggleResultsListButton', 'toggleFilterBodyButton', 'browseSummaryBar', 'browseFilterFormBody', 'entryGateSection', 'enterBrowseButton', 'enterRegisterButton', 'browseFilterPanel', 'filterModeGroup', 'originControlGroup', 'originHubSelect', 'applyBrowseFilterButton', 'showAllPlacesButton', 'collapseResultsButton', 'nearbyRadiusSelect', 'transitTimeSelect']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /id="mapPanel"[^>]*hidden/);
  assert.match(html, /id="resultsSection"[^>]*hidden/);
  assert.match(html, /class="app-shell is-map-hidden"/);
  assert.match(html, /id="filterModeSelect"/);
  assert.match(html, /id="originModeSelect"/);
  assert.match(appJs, /map\.invalidateSize\(\)/);
  assert.match(appJs, /filterPlacesWithinRadius\(/);
  assert.match(appJs, /findDirectTransitPlaces\(/);
  assert.match(appJs, /place-distance-badge/);
});

test('results and quick filters start hidden until the user applies a filter', () => {
  assert.match(html, /id="resultsSection"[^>]*hidden/);
  assert.match(html, /id="quickFilterControl"[^>]*hidden/);
  assert.match(html, /id="selectedPlacePanel"[^>]*hidden/);
});


test('browse provides closed-place filtering and clustered markers with tooltips', () => {
  assert.doesNotMatch(html, /id="excludeClosedToggle"|id="transitModeSelect"/);
  assert.match(html, /id="selectedPlacePanel"[^>]*hidden/);
  assert.match(appJs, /markerClusterGroup/);
  assert.match(appJs, /marker\.bindTooltip/);
});

test('index, css, and app pass Front-End Checklist invariants', () => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /<link\b[^>]*rel="icon"[^>]*type="image\/svg\+xml"[^>]*href="data:image\/svg\+xml,/);
  assert.match(html, /<meta\b[^>]*name="referrer"[^>]*content="strict-origin-when-cross-origin"/);
  assert.match(html, /<meta\b[^>]*property="og:title"/);
  assert.match(html, /<a\b[^>]*class="skip-link"[^>]*href="#mainContent"/);
  assert.match(html, /<noscript>[\s\S]*?<\/noscript>/);
  for (const asset of ['MarkerCluster.css', 'MarkerCluster.Default.css', 'leaflet.markercluster.js']) {
    const tag = html.match(new RegExp(`<[^>]*${asset.replaceAll('.', '\\.')}"[^>]*>`));
    assert.ok(tag, `${asset} should be present`);
    assert.match(tag[0], /integrity="sha384-[^"]+"/);
    assert.match(tag[0], /crossorigin=""/);
  }
  const classicScripts = [...html.matchAll(/<script\b(?![^>]*type="module")[^>]*>/g)];
  assert.equal(classicScripts.length, 5);
  for (const [tag] of classicScripts) assert.match(tag, /\bdefer\b/);
  assert.match(css, /--text-muted:\s*#57534e\b/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(appJs, /prefers-reduced-motion:\s*reduce/);
  for (const action of ['place-action-link primary-button']) {
    const tag = appJs.match(new RegExp(`class="${action}"[^>]*>`));
    assert.ok(tag, `${action} should be present`);
    assert.match(tag[0], /aria-label="\$\{escapeHtml\(`\$\{place\.name\}/);
  }
});

test('mobile gateway opens the list, links to Google Maps and refines travel time', async () => {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(html, { url: 'http://localhost:8000/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'Element', 'Node', 'Event', 'MutationObserver', 'getComputedStyle', 'localStorage']) globalThis[key] = dom.window[key];
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
  Object.defineProperty(dom.window.navigator, 'geolocation', { value: { getCurrentPosition: resolve => resolve({ coords: { latitude: 1.3048, longitude: 103.8318 } }) }, configurable: true });
  dom.window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} });
  dom.window.HTMLElement.prototype.scrollIntoView = function () {};
  let layer;
  layer = new Proxy({}, { get: (_, key) => key === 'then' ? undefined : key === 'getBounds' ? () => ({ isValid: () => false }) : key === 'getZoom' ? () => 12 : key === 'getElement' ? () => null : key === 'getCenter' ? () => ({ lat: 1.3, lng: 103.8 }) : key === 'getLayers' ? () => [] : () => layer });
  globalThis.L = new Proxy({}, { get: () => () => layer });
  dom.window.MYPLACES_SUPABASE_CONFIG = {};
  dom.window.MYPLACES_ROUTE_ENDPOINT = '';
  globalThis.fetch = async (url) => {
    try { return new Response(readFileSync(new URL(`../${String(url).replace(/^\.\//, '')}`, import.meta.url)), { status: 200 }); }
    catch { return new Response('', { status: 404 }); }
  };
  await import('../app.js?gateway-test');
  const waitFor = async (predicate) => {
    for (let i = 0; i < 200 && !predicate(); i++) await new Promise(resolve => setTimeout(resolve, 25));
    assert.ok(predicate(), 'application did not finish loading');
  };
  await waitFor(() => document.querySelector('#placeList .place-list-link'));
  document.getElementById('enterBrowseButton').click();
  assert.equal(document.getElementById('filterModeSelect').value, 'radius');
  await waitFor(() => document.getElementById('browseSummaryText').textContent.includes('1.0km'));
  assert.equal(document.getElementById('mapPanel').hidden, false);
  assert.equal(document.getElementById('resultsSection').hidden, false);
  const link = document.querySelector('#placeList .place-list-link');
  link.click();
  const mapsLink = document.querySelector('#selectedPlacePanel .place-action-link');
  assert.ok(new URL(mapsLink.href).hostname.endsWith('google.com'));
  assert.equal(mapsLink.target, '_blank');
  assert.equal(document.querySelector('#selectedPlacePanel .directions-action'), null);
  assert.equal(document.querySelector('#selectedPlacePanel .place-edit-button'), null);
  document.getElementById('closeSelectedPlaceButton').click();
  const initialMode = document.getElementById('filterModeSelect');
  initialMode.value = 'all';
  initialMode.dispatchEvent(new Event('change', { bubbles: true }));
  const search = document.getElementById('placeSearchInput');
  search.value = '__no_matching_place__';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  assert.match(document.getElementById('placeCount').textContent, /0/);
  search.value = '';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  document.getElementById('toggleFilterBodyButton').click();
  const origin = document.getElementById('originModeSelect');
  origin.value = 'hub';
  origin.dispatchEvent(new Event('change', { bubbles: true }));
  document.getElementById('originHubSelect').value = '1.3048,103.8318';
  const mode = document.getElementById('filterModeSelect');
  mode.value = 'travel';
  mode.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(document.getElementById('keywordOptionsGroup').hidden, true);
  assert.equal(document.getElementById('travelTimeGroup').hidden, false);
  assert.equal(document.getElementById('radiusOptionsGroup').hidden, true);
  await waitFor(() => !document.getElementById('travelLegend').hidden);
  assert.equal(document.getElementById('browseFilterFormBody').hidden, false);
  document.getElementById('toggleFilterBodyButton').click();
  assert.equal(document.getElementById('browseFilterFormBody').hidden, true);
  const quick = document.getElementById('quickFilterSelect');
  quick.value = '40';
  quick.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(document.getElementById('travelTimeSelect').value, '40');
  assert.equal(document.getElementById('resultsSection').hidden, false);
  dom.window.close();
});
