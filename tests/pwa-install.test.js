import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createInstallManager, isStandaloneDisplay } from '../src/pwa/install.js';
import { t } from '../src/i18n.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

function fakeTarget() {
  const listeners = new Map();
  return {
    addEventListener(name, fn) {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(fn);
    },
    emit(name, event = {}) {
      for (const fn of listeners.get(name) ?? []) fn(event);
    },
  };
}

function fakePrompt(outcome = 'accepted') {
  return {
    prevented: false,
    promptCalls: 0,
    preventDefault() { this.prevented = true; },
    async prompt() { this.promptCalls += 1; },
    userChoice: Promise.resolve({ outcome }),
  };
}

test('install manager: no prompt means unavailable and no fake install', async () => {
  const states = [];
  const manager = createInstallManager({ target: fakeTarget(), onStateChange: (s) => states.push(s) });
  assert.equal(manager.state, 'unavailable');
  assert.deepEqual(await manager.promptInstall(), { ok: false, reason: 'unavailable' });
  assert.deepEqual(states, []);
});

test('install manager: beforeinstallprompt defers, click calls real prompt, accepted installs', async () => {
  const target = fakeTarget();
  const states = [];
  const manager = createInstallManager({ target, onStateChange: (s) => states.push(s) });
  const prompt = fakePrompt('accepted');

  target.emit('beforeinstallprompt', prompt);
  assert.equal(prompt.prevented, true);
  assert.equal(manager.state, 'available');
  assert.equal(manager.hasPrompt, true);

  const result = await manager.promptInstall();
  assert.equal(prompt.promptCalls, 1);
  assert.deepEqual(result, { ok: true, outcome: 'accepted' });
  assert.equal(manager.state, 'installed');
  assert.equal(manager.hasPrompt, false);
  assert.deepEqual(states, ['available', 'prompting', 'installed']);
});

test('install manager: dismissed prompt is consumed without repeated nagging', async () => {
  const target = fakeTarget();
  const manager = createInstallManager({ target });
  const prompt = fakePrompt('dismissed');
  target.emit('beforeinstallprompt', prompt);

  assert.deepEqual(await manager.promptInstall(), { ok: true, outcome: 'dismissed' });
  assert.equal(manager.hasPrompt, false);
  assert.equal(manager.state, 'unavailable');
  assert.deepEqual(await manager.promptInstall(), { ok: false, reason: 'unavailable' });
  assert.equal(prompt.promptCalls, 1);
});

test('install manager: appinstalled and standalone display mark installed', () => {
  const target = fakeTarget();
  const manager = createInstallManager({ target });
  target.emit('beforeinstallprompt', fakePrompt());
  target.emit('appinstalled', {});
  assert.equal(manager.state, 'installed');

  const standaloneManager = createInstallManager({
    target: fakeTarget(),
    standalone: true,
  });
  assert.equal(standaloneManager.state, 'installed');
  assert.equal(isStandaloneDisplay({ matchMedia: () => ({ matches: true }), navigator: {} }), true);
  assert.equal(isStandaloneDisplay({ matchMedia: () => ({ matches: false }), navigator: { standalone: true } }), true);
});

test('install buttons are in main menu and settings, not in desktop gate', () => {
  const html = read('index.html');
  const menuAt = html.indexOf('id="screen-menu"');
  const settingsAt = html.indexOf('id="screen-settings"');
  const gateAt = html.indexOf('id="desktop-gate"');
  const menuButtonAt = html.indexOf('id="btn-install-menu"');
  const settingsButtonAt = html.indexOf('id="btn-install-settings"');
  const gateEnd = html.indexOf('id="overlay"', gateAt);

  assert.ok(menuAt > -1 && menuButtonAt > menuAt && menuButtonAt < settingsAt, 'button missing from main menu');
  assert.ok(settingsButtonAt > settingsAt && settingsButtonAt < gateAt, 'button missing from settings');
  assert.ok(gateAt > -1 && gateEnd > gateAt, 'desktop gate not found');
  assert.equal(html.slice(gateAt, gateEnd).includes('btn-install'), false, 'install button must not be on mobile gate');
  assert.equal((html.match(/class="btn btn-secondary install-button"/g) ?? []).length, 2);
  assert.match(html, /id="install-unavailable-menu"[^>]*data-i18n="installUnavailable"[^>]*hidden/);
});

test('main and screens wire both install buttons to one manager', () => {
  const main = read('src/main.js');
  const screens = read('src/ui/screens.js');
  assert.match(main, /createInstallManager/);
  assert.match(main, /isStandaloneDisplay\(window\)/);
  assert.match(main, /onInstallApp: \(\) => installApp\(\)/);
  assert.match(main, /screens\.setInstallManager\(installManager\)/);
  assert.match(main, /get installManager\(\)/);
  assert.match(screens, /on\('btn-install-menu'/);
  assert.match(screens, /on\('btn-install-settings'/);
  assert.match(screens, /refreshInstallControls\(\)/);
  assert.match(screens, /state !== 'available'/);
  assert.match(screens, /appInstalled/);
});

test('install and SW update translations exist in RU and EN', () => {
  for (const key of ['installApp', 'appInstalled', 'appSection', 'installDesc', 'installUnavailable', 'installHint']) {
    assert.notEqual(t('ru', key), key, `ru.${key}`);
    assert.notEqual(t('en', key), key, `en.${key}`);
  }
  assert.equal(t('ru', 'installApp'), 'Установить приложение');
  assert.equal(t('en', 'installApp'), 'Install app');
});

test('service worker update flow remains separate and user-confirmed', () => {
  const sw = read('sw.js');
  const main = read('src/main.js');
  const install = sw.match(/self\.addEventListener\('install'[\s\S]*?\n\}\);/)?.[0] ?? '';
  assert.doesNotMatch(install, /skipWaiting\(\)/);
  assert.match(sw, /SKIP_WAITING/);
  assert.match(main, /postMessage\(\{ type: 'SKIP_WAITING' \}\)/);
  assert.match(main, /updateNow/);
  assert.doesNotMatch(main, /installManager\.promptInstall\(\);\s*window\.location\.reload/s);
});
