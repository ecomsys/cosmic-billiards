/**
 * Cosmic Games integration: language resolution (path segment ->
 * cosmic-universe-lang -> saved progress -> legacy ?lang= -> browser ->
 * English), single PWA manifest, user-confirmed service-worker updates,
 * SEO files, and CI gating on tests.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

import {
  PORTAL_URL,
  UNIVERSE_LANG_KEY,
  portalHref,
  languageFromPath,
  languageFromBrowserList,
  resolveLanguage,
  readUniverseLanguage,
  writeUniverseLanguage,
  t,
} from '../src/i18n.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    dump: () => Object.fromEntries(map),
  };
}

test('язык из сегмента пути выигрывает над остальными источниками', () => {
  assert.equal(languageFromPath('/cosmic-billiards/ru/'), 'ru');
  assert.equal(languageFromPath('/cosmic-billiards/en/'), 'en');
  assert.equal(languageFromPath('/'), null);
  assert.equal(languageFromPath('/cosmic-billiards/'), null);
  assert.equal(languageFromPath('/de/'), null);
  assert.equal(
    resolveLanguage({
      pathname: '/cosmic-billiards/ru/',
      universeLang: 'en',
      savedLang: 'en',
      searchLang: 'en',
      browserLanguages: ['en-US'],
    }),
    'ru',
  );
});

test('общий ключ cosmic-universe-lang — второй приоритет', () => {
  assert.equal(UNIVERSE_LANG_KEY, 'cosmic-universe-lang');
  assert.equal(
    resolveLanguage({ pathname: '/cosmic-billiards/', universeLang: 'ru', savedLang: 'en', browserLanguages: ['en'] }),
    'ru',
  );
  const storage = memStorage();
  assert.equal(readUniverseLanguage(storage), null);
  writeUniverseLanguage('ru', storage);
  assert.equal(storage.dump()['cosmic-universe-lang'], 'ru');
  assert.equal(readUniverseLanguage(storage), 'ru');
  writeUniverseLanguage('de', storage);
  assert.equal(storage.dump()['cosmic-universe-lang'], 'ru', 'неподдерживаемый язык не записывается');
});

test('сохранённый язык прогресса (миграция) и ?lang= — запасные источники', () => {
  assert.equal(
    resolveLanguage({ pathname: '/', universeLang: null, savedLang: 'ru', browserLanguages: ['en'] }),
    'ru',
  );
  assert.equal(
    resolveLanguage({ pathname: '/', universeLang: null, savedLang: null, searchLang: 'en', browserLanguages: ['ru-RU'] }),
    'en',
    'старая ссылка ?lang= не должна конфликтовать с браузерными предпочтениями',
  );
});

test('язык браузера и английский по умолчанию', () => {
  assert.equal(languageFromBrowserList(['fr-FR', 'ru-RU']), 'ru');
  assert.equal(languageFromBrowserList(['en-US']), 'en');
  assert.equal(languageFromBrowserList(['de-DE']), null);
  assert.equal(resolveLanguage({ pathname: '/', browserLanguages: ['ru-RU'] }), 'ru');
  assert.equal(resolveLanguage({ pathname: '/', browserLanguages: [] }), 'en');
  assert.equal(resolveLanguage({}), 'en');
  // Object form is the contract: saved progress wins over the legacy
  // ?lang= hint, which still beats the browser list.
  assert.equal(resolveLanguage({ savedLang: 'ru', searchLang: 'en' }), 'ru');
  assert.equal(resolveLanguage({ savedLang: 'ru' }), 'ru');
});

test('portalHref ведёт в актуальный каталог ecomsys с сегментом языка', () => {
  assert.equal(PORTAL_URL, 'https://ecomsys.github.io/cosmic-games/');
  assert.equal(portalHref('ru'), 'https://ecomsys.github.io/cosmic-games/ru/');
  assert.equal(portalHref('en'), 'https://ecomsys.github.io/cosmic-games/en/');
  assert.equal(portalHref('de'), 'https://ecomsys.github.io/cosmic-games/');
  assert.doesNotMatch(portalHref('ru'), /\?lang=/);
});

test('инлайн-скрипт в index.html резолвит язык тем же приоритетом', () => {
  const html = read('index.html');
  assert.match(html, /cosmic-universe-lang/);
  assert.match(html, /cosmic-billiards\.progress\.v1/);
  assert.match(html, /navigator\.languages/);
  assert.match(html, /segments\[segments\.length - 1\]/);
  assert.match(html, /dataset\.langBoot/);
  assert.match(html, /href="https:\/\/ecomsys\.github\.io\/cosmic-games\/en\/"/);
  assert.doesNotMatch(html, /webpolka/i);
  assert.doesNotMatch(html, /URLSearchParams\(location\.search\)\.get\('lang'\)/, '?lang= больше не основной механизм');
});

test('main.js синхронизирует язык: общий ключ, сегмент пути, popstate', () => {
  const main = read('src/main.js');
  assert.match(main, /readUniverseLanguage\(\)/);
  assert.match(main, /writeUniverseLanguage\(bootLang\)/);
  assert.match(main, /writeUniverseLanguage\(lang\)/);
  assert.match(main, /url\.searchParams\.delete\('lang'\)/);
  assert.match(main, /languageFromPath\(window\.location\.pathname\)/);
  assert.match(main, /addEventListener\('popstate'/);
  assert.match(main, /segments\[segments\.length - 1\] = lang/);
});

test('миграция прогресса не теряет данные кампании, звёзд и звука', () => {
  const progress = read('src/game/progress.js');
  assert.match(progress, /parsed\.language === 'ru' \|\| parsed\.language === 'en'/);
  assert.match(progress, /base\.language = parsed\.language/);
  // Corrupted/partial saves are repaired, never trusted.
  assert.match(progress, /JSON\.parse\(raw\)/);
  assert.match(progress, /catch \{\s*return base;/);
});

test('PWA: один актуальный манифест, 20 столов, без дубля site.webmanifest', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.equal(manifest.name, 'Cosmic Billiards');
  assert.equal(manifest.short_name, 'Billiards');
  assert.equal(manifest.id, './');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.match(manifest.description, /двадцатью|20/, 'описание учитывает 20 столов');
  assert.doesNotMatch(manifest.description, /десятью/, 'устаревшее «десять столов» исправлено');
  assert.equal(existsSync(new URL('public/assets/icons/site.webmanifest', root)), false);
  const html = read('index.html');
  assert.equal((html.match(/rel="manifest"/g) ?? []).length, 1);
});

test('service worker: без skipWaiting при установке, обновление по подтверждению', () => {
  const sw = read('sw.js');
  const install = sw.match(/self\.addEventListener\('install'[\s\S]*?\n\}\);/)?.[0] ?? '';
  assert.doesNotMatch(install, /skipWaiting\(\)/, 'установка не активирует новую версию сама');
  assert.match(sw, /event\.data\?\.type === 'SKIP_WAITING'/);
  assert.match(sw, /self\.skipWaiting\(\)/);
  const main = read('src/main.js');
  assert.match(main, /postMessage\(\{ type: 'SKIP_WAITING' \}\)/);
  assert.match(main, /updatefound/);
  assert.match(main, /waiting/);
  assert.match(main, /updateNow/);
  assert.match(main, /updateAvailableTitle/);
});

test('SEO: sitemap и robots с абсолютными URL ecomsys и hreflang', () => {
  const sitemap = read('public/sitemap.xml');
  for (const loc of [
    'https://ecomsys.github.io/cosmic-billiards/',
    'https://ecomsys.github.io/cosmic-billiards/en/',
    'https://ecomsys.github.io/cosmic-billiards/ru/',
  ]) {
    assert.ok(sitemap.includes(`<loc>${loc}</loc>`), `sitemap без ${loc}`);
  }
  assert.match(sitemap, /hreflang="en"/);
  assert.match(sitemap, /hreflang="ru"/);
  assert.match(sitemap, /hreflang="x-default"/);
  const robots = read('public/robots.txt');
  assert.match(robots, /Sitemap: https:\/\/ecomsys\.github\.io\/cosmic-billiards\/sitemap\.xml/);
});

test('vite-конфиг добавляет canonical/hreflang/OG/Twitter/JSON-LD и копии /en/ /ru/', () => {
  const config = read('vite.config.js');
  assert.match(config, /rel="canonical"/);
  assert.match(config, /hreflang="en"/);
  assert.match(config, /hreflang="ru"/);
  assert.match(config, /hreflang="x-default"/);
  assert.match(config, /og:title/);
  assert.match(config, /og:image/);
  assert.match(config, /twitter:card/);
  assert.match(config, /application\/ld\+json/);
  assert.match(config, /seoTitle/);
  assert.match(config, /dist.*locale|join\(distDir, locale\)/);
  assert.match(config, /https:\/\/ecomsys\.github\.io\/cosmic-billiards\//);
  assert.doesNotMatch(config, /webpolka/i);
});

test('CI блокирует публикацию при падающих тестах', () => {
  const workflow = read('.github/workflows/deploy.yml');
  const testAt = workflow.indexOf('run: npm test');
  const buildAt = workflow.indexOf('run: npm run build');
  assert.ok(testAt > -1, 'в workflow нет npm test');
  assert.ok(buildAt > testAt, 'npm test должен идти до сборки');
  assert.match(workflow, /needs: build/);
});

test('мобильная заглушка: портал кликабелен поверх gate-панели в RU и EN', () => {
  const css = read('src/styles/main.css');
  // The gate panel covers the viewport at z-index 100; the portal link sits
  // at z-index 90 by default and must be lifted above the gate only while
  // gated, otherwise the panel swallows every click on the visible link.
  const gateZ = Number(css.match(/\.desktop-gate\s*\{[^}]*z-index:\s*(\d+)/s)?.[1]);
  const gatedRule = css.match(/body\.is-gated \.portal-link\s*\{[^}]*z-index:\s*(\d+)/s)?.[1];
  assert.ok(Number.isFinite(gateZ), 'gate z-index не найден');
  assert.ok(gatedRule, 'нет правила подъёма портала на заглушке');
  assert.ok(Number(gatedRule) > gateZ, `портал ${gatedRule} не выше заглушки ${gateZ}`);
  // Desktop portal layer stays as it was (not raised globally), and the
  // gated visibility rule still keeps it shown on the gate.
  assert.match(css, /body:not\(\.portal-visible\):not\(\.is-gated\) \.portal-link\s*\{\s*display: none;/);
  assert.match(css, /\.portal-link \{[^}]*z-index: 90;/s);
  // Language is preserved by the same portalHref used on the desktop menu.
  assert.equal(portalHref('ru'), 'https://ecomsys.github.io/cosmic-games/ru/');
  assert.equal(portalHref('en'), 'https://ecomsys.github.io/cosmic-games/en/');
});

test('fullscreen welcome sits above the desktop portal, below the mobile gate', () => {
  const css = read('src/styles/main.css');
  const html = read('index.html');
  // Both fixed layers are direct children of <body>, so their z-index values
  // compare in one stacking context: #app (1) < portal (90) < welcome (95)
  // < gate panel (100) < gated portal lift (101). The welcome must cover the
  // portal on desktop; it is force-hidden while gated, and the gated portal
  // lift keeps the mobile gate link above everything.
  const portalZ = Number(css.match(/\.portal-link \{[^}]*z-index:\s*(\d+)/s)?.[1]);
  const welcomeZ = Number(css.match(/\.fs-welcome \{[^}]*z-index:\s*(\d+)/s)?.[1]);
  const gateZ = Number(css.match(/\.desktop-gate\s*\{[^}]*z-index:\s*(\d+)/s)?.[1]);
  const gatedZ = Number(css.match(/body\.is-gated \.portal-link\s*\{[^}]*z-index:\s*(\d+)/s)?.[1]);
  assert.ok(portalZ < welcomeZ, `welcome ${welcomeZ} не выше портала ${portalZ}`);
  assert.ok(welcomeZ < gateZ, `welcome ${welcomeZ} не ниже заглушки ${gateZ}`);
  assert.ok(gatedZ > gateZ, `портал на заглушке ${gatedZ} не выше заглушки ${gateZ}`);
  assert.match(css, /\.is-gated \.fs-welcome \{\s*display: none !important;/);
  // The welcome element stays a body-level sibling of the portal link, so
  // the comparison above is a real stacking-context comparison.
  const portalAt = html.indexOf('class="portal-link"');
  const welcomeAt = html.indexOf('id="fs-welcome"');
  const mainCloseAt = html.indexOf('</main>');
  assert.ok(portalAt > -1 && portalAt < mainCloseAt, 'портал вне #app');
  assert.ok(welcomeAt > mainCloseAt, 'welcome вне #app');
});

test('кнопка Settings в главном меню имеет ту же постоянную основу, что и Campaign', () => {
  const html = read('index.html');
  const campaign = html.match(/<button[^>]*id="btn-campaign"[^>]*>/)?.[0] ?? '';
  const settings = html.match(/<button[^>]*id="btn-settings"[^>]*>/)?.[0] ?? '';
  assert.ok(campaign && settings, 'обе кнопки строки меню не найдены');
  assert.match(campaign, /class="btn btn-secondary"/);
  assert.match(settings, /class="btn btn-secondary"/, 'Settings без btn-secondary в обычном состоянии прозрачен (btn-ghost)');
  assert.doesNotMatch(settings, /btn-ghost/);
  // Click wiring (by id in screens.js) and localization stay untouched.
  assert.match(settings, /data-i18n="settings"/);
  const css = read('src/styles/main.css');
  // The persistent (non-hover) appearance comes from .btn + .btn-secondary;
  // hover only enhances it, focus/active/disabled live on .btn.
  assert.match(css, /\.btn-secondary \{\s*background: rgba\(20, 30, 52, 0\.6\);/);
  assert.match(css, /\.btn-secondary:hover \{/);
  assert.match(css, /\.btn:focus-visible \{/);
  assert.match(css, /\.btn:active \{/);
  assert.match(css, /\.btn:disabled \{/);
});

test('переводы обновления и SEO есть в обоих языках', () => {
  for (const key of ['seoTitle', 'seoDescription', 'updateAvailableTitle', 'updateAvailableText', 'updateNow', 'updateLater']) {
    assert.ok(t('ru', key) !== key, `ru.${key} отсутствует`);
    assert.ok(t('en', key) !== key, `en.${key} отсутствует`);
  }
  assert.match(t('ru', 'seoDescription'), /двадцати/);
  assert.match(t('en', 'seoDescription'), /twenty/i);
});
