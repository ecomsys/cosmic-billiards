/**
 * Localisation for the whole game.
 *
 * Every visible string lives here, in both languages, and the DOM is declared
 * with `data-i18n` attributes. `applyTranslations()` walks those attributes, so
 * adding a label to the page cannot silently skip translation: a missing key
 * simply keeps its English fallback and is caught by tests/i18n.test.js.
 *
 * Dynamic messages use `{name}` placeholders.
 */

export const LANGUAGES = ['ru', 'en'];

export const DEFAULT_LANGUAGE = 'en';

export const PORTAL_URL = 'https://ecomsys.github.io/cosmic-games/';

export const UNIVERSE_LANG_KEY = 'cosmic-universe-lang';

const SUPPORTED_LANGUAGES = ['ru', 'en'];

function isSupportedLang(value) {
  return SUPPORTED_LANGUAGES.includes(value);
}

/** Portal URL carrying the active locale as a path segment (`/cosmic-games/ru/`). */
export function portalHref(lang) {
  const base = PORTAL_URL.replace(/\/$/, '');
  return isSupportedLang(lang) ? `${base}/${lang}/` : `${base}/`;
}

/** Language from a pathname's last segment (`/cosmic-billiards/ru/` → `ru`), else null. */
export function languageFromPath(pathname) {
  if (typeof pathname !== 'string') return null;
  const segments = pathname.split('/').filter(Boolean);
  const last = segments[segments.length - 1];
  return isSupportedLang(last) ? last : null;
}

function browserPrefix(value) {
  return String(value ?? '').toLowerCase().split('-')[0];
}

/** First supported language from a navigator.languages-like list, else null. */
export function languageFromBrowserList(list) {
  for (const value of list ?? []) {
    const prefix = browserPrefix(value);
    if (isSupportedLang(prefix)) return prefix;
  }
  return null;
}

function safeLocalStorage(storage) {
  if (storage) return storage;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** Reads the shared Cosmic Games language key, else null. */
export function readUniverseLanguage(storage) {
  try {
    const value = safeLocalStorage(storage)?.getItem(UNIVERSE_LANG_KEY);
    return isSupportedLang(value) ? value : null;
  } catch {
    return null;
  }
}

/** Writes the shared Cosmic Games language key (best effort). */
export function writeUniverseLanguage(lang, storage) {
  if (!isSupportedLang(lang)) return;
  try {
    safeLocalStorage(storage)?.setItem(UNIVERSE_LANG_KEY, lang);
  } catch {
    /* storage may be unavailable (private mode) */
  }
}

/**
 * Resolves the boot language. Priority: URL path segment, shared
 * `cosmic-universe-lang` key, language saved in game progress (legacy
 * migration source), legacy `?lang=` link, browser language, then
 * English. Kept pure so it can run before first paint and be unit-tested
 * without a DOM. Accepts an options object; a plain string first
 * argument is treated as the legacy query value.
 */
export function resolveLanguage(arg, savedLegacy) {
  let opts = {};
  if (arg && typeof arg === 'object') {
    opts = arg;
  } else if (arg !== undefined && arg !== null) {
    opts = { searchLang: arg, savedLang: savedLegacy ?? null };
  } else {
    opts = { savedLang: savedLegacy ?? null };
  }
  const fromPath = languageFromPath(opts.pathname ?? '');
  if (fromPath) return fromPath;
  if (isSupportedLang(opts.universeLang)) return opts.universeLang;
  if (isSupportedLang(opts.savedLang)) return opts.savedLang;
  if (isSupportedLang(opts.searchLang)) return opts.searchLang;
  const fromBrowser = languageFromBrowserList(opts.browserLanguages);
  if (fromBrowser) return fromBrowser;
  return DEFAULT_LANGUAGE;
}

/** Reads a valid `?lang=` value from a URL search string, else null. */
export function languageFromSearch(search) {
  try {
    const value = new URLSearchParams(search ?? '').get('lang');
    return value === 'ru' || value === 'en' ? value : null;
  } catch {
    return null;
  }
}

export const TRANSLATIONS = {
  ru: {
    // --- SEO ---------------------------------------------------------------
    seoTitle: 'Cosmic Billiards — бильярд в глубоком космосе',
    seoDescription: 'Cosmic Billiards — бильярдная игра с настоящей физикой, кампанией из двадцати столов и космическим оформлением.',
    // --- PWA update prompt ---------------------------------------------------
    updateAvailableTitle: 'Доступно обновление',
    updateAvailableText: 'Новая версия игры готова. Обновление применится после перезагрузки страницы.',
    updateNow: 'Обновить сейчас',
    updateLater: 'Позже',
    // --- PWA install ---------------------------------------------------------
    installApp: 'Установить приложение',
    appInstalled: 'Приложение установлено',
    appSection: 'Приложение',
    installDesc: 'Установить игру как приложение',
    installUnavailable: 'Установка через этот браузер сейчас недоступна',
    installHint: 'Вы также можете установить игру через меню браузера',
    // --- Main menu --------------------------------------------------------
    metaDescription: 'Cosmic Billiards — бильярдная игра с настоящей физикой, кампанией из двадцати столов и космическим оформлением.',
    menuAria: 'Главное меню',
    menuEyebrow: 'Бильярд в глубоком космосе',
    tagline: 'Двадцать столов, настоящая физика и точный прицел. Одна ошибка — и стол забирает победу.',
    play: 'Быстрая игра',
    campaign: 'Кампания',
    settings: 'Настройки',
    progressTitle: 'Прогресс кампании',
    progressLevel: 'Текущий стол',
    progressCompleted: 'Пройдено',
    progressStars: 'Звёзды',
    progressSub: '{done} из {total} столов',
    nextTable: 'Следующий стол',
    campaignComplete: 'Кампания пройдена',
    mouseButton: 'ЛКМ',
    menuHintMouse: 'Прицел и удар',
    brandSub: 'Кампания · 20 столов',

    // --- Language ---------------------------------------------------------
    language: 'Язык',
    languageRu: 'Русский',
    languageEn: 'English',
    languageSwitch: 'Переключить язык',

    // --- Level select -----------------------------------------------------
    levelsAria: 'Выбор стола',
    levelsTitle: 'Выбор стола',
    levelsBack: 'В меню',
    levelsSub: '{collection} · {count} столов',
    totalStars: 'Всего звёзд: {stars}',
    locked: 'Заблокировано',
    levelCardLabel: 'Стол {id}: {name}',
    levelLockedLabel: 'Стол {id} закрыт',
    starsEarned: '{stars} из 3 звёзд',
    collectionCampaign: 'Кампания',
    collectionVoyager: 'Дальний рубеж',
    collectionClassic: 'Классическая орбита',

    // --- Settings ---------------------------------------------------------
    settingsAria: 'Настройки',
    settingsTitle: 'Настройки',
    settingsSub: 'Звук, экран и язык',
    audioSection: 'Аудио',
    sound: 'Звуковые эффекты',
    soundDesc: 'Удары, лузы и интерфейс',
    sfxVolume: 'Громкость эффектов',
    music: 'Фоновая музыка',
    musicDesc: 'Плейлист в фоновом режиме',
    musicVolume: 'Громкость музыки',
    displaySection: 'Экран',
    fullscreen: 'Полноэкранный режим',
    fullscreenDesc: 'Игра на весь экран',
    languageSection: 'Язык',
    languageDesc: 'Применяется сразу',
    on: 'Вкл',
    off: 'Выкл',
    back: 'Назад',
    settingsSaved: 'Настройки сохраняются автоматически',

    // --- HUD --------------------------------------------------------------
    gameAria: 'Игровой стол',
    gameTable: 'Игровое поле',
    hudLevel: 'Стол',
    hudTime: 'Осталось',
    hudBalls: 'Шары',
    pause: 'Пауза',
    resume: 'Продолжить',
    restart: 'Заново',
    toMenu: 'В главное меню',
    levelSelect: 'Выбор стола',
    fullscreenEnter: 'На весь экран',
    fullscreenExit: 'Выйти из полноэкранного режима',
    ballLabel: 'Шар {number}',
    ballPocketed: 'Шар {number} в лузе',

    // --- Overlays ---------------------------------------------------------
    pauseTitle: 'Пауза',
    pauseSubtitle: 'Стол {id} · {name}',
    winTitle: 'Стол пройден',
    winBest: 'Новый лучший результат!',
    loseTitle: 'Время вышло',
    loseSubtitle: 'Осталось шаров: {count}',
    statStars: 'Звёзды',
    statTime: 'Время',
    statShots: 'Удары',
    statBalls: 'Шары',
    statTotalStars: 'Всего звёзд',
    starsOfThree: '{stars} / 3',
    campaignDoneTitle: 'Кампания пройдена',
    campaignDoneSubtitle: 'Все {count} столов покорены. Отличная работа, пилот.',
    levelUnavailableTitle: 'Стол недоступен',
    levelUnavailableText: 'Геометрия уровня повреждена. Выберите другой стол.',
    retry: 'Повторить',
    nextLevel: 'Следующий стол',

    // --- Portal & fullscreen welcome -------------------------------------
    goToUniverse: 'Во Вселенную',
    fullscreenTitle: 'ПОЛНОЭКРАННЫЙ РЕЖИМ',
    fullscreenText: 'Для наилучшего игрового опыта рекомендуем играть в полноэкранном режиме. Так ничто не будет отвлекать от игры, и вы сможете полностью погрузиться в игровой процесс.',
    ok: 'ОК',

    // --- Desktop-only gate ------------------------------------------------
    gateAria: 'Игра предназначена для компьютеров',
    gateTitle: 'Cosmic Billiards',
    gateBadge: 'Только для компьютера',
    gateText: 'Эта игра предназначена для компьютеров и требует управления с помощью клавиатуры и мыши.',
    gateWidth: 'Минимальная ширина — 768 px',
  },

  en: {
    // --- SEO ---------------------------------------------------------------
    seoTitle: 'Cosmic Billiards — Arcade Billiards in Deep Space',
    seoDescription: 'Cosmic Billiards — a billiards game with real physics, a twenty-table campaign and a cosmic look.',
    // --- PWA update prompt ---------------------------------------------------
    updateAvailableTitle: 'Update available',
    updateAvailableText: 'A new version of the game is ready. The update applies after the page reloads.',
    updateNow: 'Update now',
    updateLater: 'Later',
    // --- PWA install ---------------------------------------------------------
    installApp: 'Install app',
    appInstalled: 'App installed',
    appSection: 'App',
    installDesc: 'Install the game as an app',
    installUnavailable: 'Installation is not available in this browser right now',
    installHint: 'You can also install the game from the browser menu',
    // --- Main menu --------------------------------------------------------
    metaDescription: 'Cosmic Billiards — a billiards game with real physics, a twenty-table campaign and a cosmic look.',
    menuAria: 'Main menu',
    menuEyebrow: 'Billiards in deep space',
    tagline: 'Twenty tables, real physics and a precise aim. One mistake and the table takes the win.',
    play: 'Quick play',
    campaign: 'Campaign',
    settings: 'Settings',
    progressTitle: 'Campaign progress',
    progressLevel: 'Current table',
    progressCompleted: 'Cleared',
    progressStars: 'Stars',
    progressSub: '{done} of {total} tables',
    nextTable: 'Next table',
    campaignComplete: 'Campaign complete',
    mouseButton: 'LMB',
    menuHintMouse: 'Aim & shoot',
    brandSub: 'Campaign · 20 tables',

    // --- Language ---------------------------------------------------------
    language: 'Language',
    languageRu: 'Russian',
    languageEn: 'English',
    languageSwitch: 'Switch language',

    // --- Level select -----------------------------------------------------
    levelsAria: 'Select table',
    levelsTitle: 'Select table',
    levelsBack: 'Back to menu',
    levelsSub: '{collection} · {count} tables',
    totalStars: 'Total stars: {stars}',
    locked: 'Locked',
    levelCardLabel: 'Table {id}: {name}',
    levelLockedLabel: 'Table {id} is locked',
    starsEarned: '{stars} of 3 stars',
    collectionCampaign: 'Campaign',
    collectionVoyager: 'Far Frontier',
    collectionClassic: 'Classic Orbit',

    // --- Settings ---------------------------------------------------------
    settingsAria: 'Settings',
    settingsTitle: 'Settings',
    settingsSub: 'Sound, display and language',
    audioSection: 'Audio',
    sound: 'Sound effects',
    soundDesc: 'Shots, pockets and interface',
    sfxVolume: 'Effects volume',
    music: 'Background music',
    musicDesc: 'Background playlist',
    musicVolume: 'Music volume',
    displaySection: 'Display',
    fullscreen: 'Fullscreen mode',
    fullscreenDesc: 'Play on the whole screen',
    languageSection: 'Language',
    languageDesc: 'Applies instantly',
    on: 'On',
    off: 'Off',
    back: 'Back',
    settingsSaved: 'Settings are saved automatically',

    // --- HUD --------------------------------------------------------------
    gameAria: 'Game table',
    gameTable: 'Playing field',
    hudLevel: 'Table',
    hudTime: 'Time left',
    hudBalls: 'Balls',
    pause: 'Pause',
    resume: 'Resume',
    restart: 'Restart',
    toMenu: 'Main menu',
    levelSelect: 'Select table',
    fullscreenEnter: 'Enter fullscreen',
    fullscreenExit: 'Exit fullscreen',
    ballLabel: 'Ball {number}',
    ballPocketed: 'Ball {number} pocketed',

    // --- Overlays ---------------------------------------------------------
    pauseTitle: 'Paused',
    pauseSubtitle: 'Table {id} · {name}',
    winTitle: 'Table cleared',
    winBest: 'New best result!',
    loseTitle: 'Time is up',
    loseSubtitle: 'Balls left: {count}',
    statStars: 'Stars',
    statTime: 'Time',
    statShots: 'Shots',
    statBalls: 'Balls',
    statTotalStars: 'Total stars',
    starsOfThree: '{stars} / 3',
    campaignDoneTitle: 'Campaign complete',
    campaignDoneSubtitle: 'All {count} tables conquered. Excellent work, pilot.',
    levelUnavailableTitle: 'Table unavailable',
    levelUnavailableText: 'This table’s geometry is damaged. Choose another table.',
    retry: 'Retry',
    nextLevel: 'Next table',

    // --- Desktop-only gate ------------------------------------------------
    gateAria: 'This game is designed for desktop',
    gateTitle: 'Cosmic Billiards',
    gateText: 'This game is designed for desktop computers and requires a keyboard and mouse.',
    gateWidth: 'Minimum width — 768 px',
    gateBadge: 'Desktop Only',
    goToUniverse: 'Go to Universe',
    fullscreenTitle: 'FULLSCREEN MODE',
    fullscreenText: 'For the best gaming experience, we recommend playing in fullscreen mode. It helps you focus on the game and enjoy the experience without distractions.',
    ok: 'OK',
  },
};

/** Replaces `{name}` placeholders in a translated string. */
export function formatMessage(message, params) {
  if (!params) return message;
  return String(message).replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match,
  );
}

/** Translation lookup: active language, then English (default), then the key itself. */
export function t(lang, key, params) {
  const table = TRANSLATIONS[lang] ?? TRANSLATIONS[DEFAULT_LANGUAGE];
  const message = table?.[key] ?? TRANSLATIONS[DEFAULT_LANGUAGE][key] ?? key;
  return formatMessage(message, params);
}

/** Languages whose dictionaries contain exactly the same keys. */
export function translationKeys() {
  return [...new Set(LANGUAGES.flatMap((lang) => Object.keys(TRANSLATIONS[lang] ?? {})))];
}

const ATTR_BINDINGS = [
  ['data-i18n-title', 'title'],
  ['data-i18n-aria', 'aria-label'],
  ['data-i18n-placeholder', 'placeholder'],
  ['data-i18n-content', 'content'],
];

/**
 * Applies `data-i18n` text and bound attributes inside `root`.
 * Text content only — no untrusted HTML is ever injected.
 */
export function applyTranslations(lang, root = document) {
  if (!root) return;
  if (root === document || root === document.documentElement) {
    document.documentElement.lang = lang;
  }
  for (const node of root.querySelectorAll('[data-i18n]')) {
    node.textContent = t(lang, node.getAttribute('data-i18n'));
  }
  for (const [dataAttribute, attribute] of ATTR_BINDINGS) {
    for (const node of root.querySelectorAll(`[${dataAttribute}]`)) {
      node.setAttribute(attribute, t(lang, node.getAttribute(dataAttribute)));
    }
  }
}
