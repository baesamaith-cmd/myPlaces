import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM(`<!doctype html><html><body>
  <button id="browse" class="primary-button" data-i18n-key="enterBrowse">찾기</button>
  <button id="disabled" disabled hidden>비활성</button>
  <div class="form-grid"><label>이름<input id="parsedName" value="초기값"></label></div>
  <input id="placeSearchInput" type="search" aria-label="장소 검색">
  <div id="browseFilterPanel"><select id="originHubSelect"><option value="a">A</option><option value="b" selected>B</option></select></div>
  <label class="checkbox-row"><input id="excludeClosedToggle" type="checkbox" checked><span data-i18n-key="excludeClosed">폐업 제외</span></label>
  <ul id="places"><li class="place-card"></li></ul>
</body></html>`, { url: 'https://example.test/' });
for (const key of ['window', 'document', 'HTMLElement', 'Element', 'Node', 'Event', 'MutationObserver', 'getComputedStyle']) globalThis[key] = dom.window[key];
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
const ui = await import('../assets/shadcn-entry.js');

ui.mountShadcnButtons(document);
ui.mountShadcnFields();
ui.mountShadcnCheckbox();

test('shadcn controls preserve buttons, fields and native select state', () => {
  const button = document.getElementById('browse');
  let clicks = 0;
  button.addEventListener('click', () => { clicks++; });
  button.click();
  assert.equal(clicks, 1);
  assert.equal(button.textContent.trim(), '찾기');
  assert.equal(button.getAttribute('data-i18n-key'), 'enterBrowse');
  assert.equal(document.getElementById('disabled').hidden, true);
  assert.equal(document.getElementById('disabled').disabled, true);
  const input = document.getElementById('parsedName');
  assert.equal(input.value, '초기값');
  input.value = '새 이름';
  assert.equal(input.value, '새 이름');
  const select = document.getElementById('originHubSelect');
  assert.equal(select.value, 'b');
  select.value = 'a';
  assert.equal(select.value, 'a');
  select.hidden = true;
  assert.equal(select.parentElement.matches('[data-slot=\"native-select-wrapper\"]:has(> select[hidden])'), true);
  select.hidden = false;
  assert.equal(select.parentElement.matches('[data-slot=\"native-select-wrapper\"]:has(> select[hidden])'), false);
});

test('shadcn checkbox updates the existing native checkbox and change event', () => {
  const native = document.getElementById('excludeClosedToggle');
  let changes = 0;
  native.addEventListener('change', () => { changes++; });
  document.querySelector('[role="checkbox"]').click();
  assert.equal(native.checked, false);
  assert.equal(changes, 1);
});

test('dynamic cards preserve link destination and can be unmounted', () => {
  const card = document.querySelector('.place-card');
  ui.mountShadcnCard(card, '<a class="place-action-link primary-button" href="https://example.com/place" target="_blank" rel="noopener noreferrer"><span class="google-maps-icon"></span>지도</a><button class="place-edit-button" type="button">수정</button>');
  ui.mountShadcnButtons(card);
  const link = card.querySelector('a');
  assert.equal(link.href, 'https://example.com/place');
  assert.equal(link.target, '_blank');
  assert.ok(link.querySelector('.google-maps-icon'));
  let clicks = 0;
  card.querySelector('button').addEventListener('click', () => { clicks++; });
  card.querySelector('button').click();
  assert.equal(clicks, 1);
  ui.unmountShadcnButtons(card);
  ui.unmountShadcnCards(card);
});
