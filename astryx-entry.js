import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/Stack';
import { Theme } from '@astryxdesign/core/theme';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import { themes, defaultThemeSlug } from './astryx-themes.js';

export function mountAstryxEntry() {
  const container = document.querySelector('#entryGateSection .entry-actions');
  if (!container) return;
  const button = (id, label, key, variant) => React.createElement(Button, {
    id, label, variant, size: 'lg', isFullWidth: true, 'data-i18n-aria-label': key,
  }, React.createElement(Text, { 'data-i18n-key': key, color: 'inherit' }, label));
  flushSync(() => createRoot(container).render(
    React.createElement(Theme, { theme: themes[defaultThemeSlug] },
      React.createElement(VStack, { gap: 2 },
        button('enterBrowseButton', '등록된 장소 보기', 'enterBrowse', 'primary'),
        button('enterRegisterButton', '내 장소 등록하기', 'enterRegister', 'secondary'))),
  ));
}
