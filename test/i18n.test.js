import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { STRINGS, translate } from '../app/native-i18n.js';

const window = {};
vm.runInNewContext(fs.readFileSync(new URL('../app/renderer/i18n.js', import.meta.url), 'utf8'), { window });

test('every language has every interface text', () => {
  const keys = Object.keys(window.I18N.en);
  for (const lang of Object.keys(window.I18N.meta)) assert.deepEqual(keys.filter((k) => !window.I18N[lang][k]), [], lang);
});

test('tray and dialog texts cover every language and are all used', () => {
  const main = fs.readFileSync(new URL('../app/main.js', import.meta.url), 'utf8');
  for (const [en, list] of Object.entries(STRINGS)) {
    assert.equal(list.filter(Boolean).length, 6, en);
    assert.ok(main.includes(`tr('${en}'`), en);
  }
  for (const [, en] of main.matchAll(/\btr\('([^']+)'/g)) assert.ok(STRINGS[en], en);
  assert.equal(translate('pt-BR', 'Quit'), 'Sair');
  assert.equal(translate('fr', 'Quit'), 'Quit');
});
