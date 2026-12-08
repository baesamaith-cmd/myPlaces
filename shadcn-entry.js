import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Button } from './components/ui/button.jsx';
import { Card } from './components/ui/card.jsx';
import { Input } from './components/ui/input.jsx';
import { Textarea } from './components/ui/textarea.jsx';
import { Checkbox } from './components/ui/checkbox.jsx';
import { NativeSelect } from './components/ui/native-select.jsx';

const mountedButtons = new WeakMap();
const mountedCards = new WeakMap();
let checkboxButton;

export function updateShadcnCheckboxLabel(label) {
  checkboxButton?.setAttribute('aria-label', label);
}

export function mountShadcnCheckbox() {
  const input = document.getElementById('excludeClosedToggle');
  if (!input) return;
  const slot = document.createElement('span');
  slot.className = 'shadcn-checkbox-slot';
  input.before(slot);
  input.hidden = true;
  input.tabIndex = -1;
  const label = input.closest('label');
  const root = createRoot(slot);
  function Control() {
    const [checked, setChecked] = React.useState(input.checked);
    return React.createElement(Checkbox, {
      checked,
      'aria-label': label?.textContent.trim() || '',
      onCheckedChange: value => {
        const next = value === true;
        setChecked(next);
        input.checked = next;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      },
    });
  }
  flushSync(() => root.render(React.createElement(Control)));
  checkboxButton = slot.querySelector('[role="checkbox"]');
  label?.addEventListener('click', event => {
    if (!slot.contains(event.target)) {
      event.preventDefault();
      checkboxButton?.click();
    }
  });
}

export function mountShadcnButtons(container) {
  const buttons = [...container.querySelectorAll('button:not(.shadcn-button):not(.place-list-link):not([data-slot="checkbox"]), a.place-action-link:not(.shadcn-button)')];
  const mounts = buttons.map(original => {
    const slot = document.createElement('span');
    slot.className = 'shadcn-slot';
    const props = {};
    for (const { name, value } of original.attributes) {
      if (name === 'class') props.className = `${value} shadcn-button`;
      else if (name === 'disabled' || name === 'hidden') props[name] = true;
      else if (['id', 'type', 'title', 'href', 'target', 'rel'].includes(name) || name.startsWith('data-') || name.startsWith('aria-')) props[name] = value;
    }
    props.className ||= 'shadcn-button';
    if (props['data-i18n-key'] && !props['data-i18n-aria-label']) props['data-i18n-aria-label'] = props['data-i18n-key'];
    const html = original.innerHTML;
    const isLink = original.tagName === 'A';
    const variant = original.classList.contains('primary-button') ? 'default' : 'outline';
    original.replaceWith(slot);
    return { slot, props, html, isLink, variant };
  });
  flushSync(() => mounts.forEach(({ slot, props, html, isLink, variant }) => {
    const root = createRoot(slot);
    mountedButtons.set(slot, root);
    const inner = React.createElement('span', { className: 'shadcn-text', dangerouslySetInnerHTML: { __html: html } });
    const child = isLink ? React.createElement('a', props, inner) : inner;
    root.render(isLink
      ? React.createElement(Button, { asChild: true, variant }, child)
      : React.createElement(Button, { ...props, variant }, child));
  }));
}

export function unmountShadcnButtons(container) {
  container.querySelectorAll('.shadcn-slot').forEach(slot => {
    mountedButtons.get(slot)?.unmount();
    mountedButtons.delete(slot);
  });
}

export function mountShadcnCard(container, html) {
  const slot = document.createElement('div');
  slot.className = 'shadcn-card-slot';
  container.replaceChildren(slot);
  const root = createRoot(slot);
  mountedCards.set(slot, root);
  flushSync(() => root.render(React.createElement(Card, { className: 'shadcn-card', dangerouslySetInnerHTML: { __html: html } })));
}

export function unmountShadcnCards(container) {
  container.querySelectorAll('.shadcn-card-slot').forEach(slot => {
    mountedCards.get(slot)?.unmount();
    mountedCards.delete(slot);
  });
}

export function mountShadcnFields() {
  const controls = [
    ...document.querySelectorAll('.form-grid > label > input, .form-grid > label > textarea'),
    document.getElementById('placeSearchInput'),
    ...document.querySelectorAll('#browseFilterPanel select, #browseSearchBar select'),
    document.getElementById('placeSortSelect'),
  ].filter(Boolean);
  const mounts = controls.map(control => {
    const slot = document.createElement('span');
    slot.className = 'shadcn-field-slot';
    const props = {};
    for (const { name, value } of control.attributes) {
      if (name === 'class') props.className = value;
      else if (name === 'hidden' || name === 'disabled' || name === 'required') props[name] = true;
      else props[name === 'readonly' ? 'readOnly' : name] = value;
    }
    const options = control.tagName === 'SELECT' ? [...control.options].map(option => {
      const attrs = { key: option.value, value: option.value };
      for (const { name, value } of option.attributes) {
        if (name === 'disabled' || name === 'hidden') attrs[name] = true;
        else if (name.startsWith('data-')) attrs[name] = value;
      }
      return React.createElement('option', attrs, option.textContent);
    }) : undefined;
    if (control.tagName === 'SELECT' || control.value) props.defaultValue = control.value;
    const component = control.tagName === 'SELECT' ? NativeSelect : control.tagName === 'TEXTAREA' ? Textarea : Input;
    control.replaceWith(slot);
    return { slot, props, options, component };
  });
  flushSync(() => mounts.forEach(({ slot, props, options, component }) => {
    createRoot(slot).render(React.createElement(component, props, options));
  }));
}
