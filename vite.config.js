import { defineConfig } from 'vite';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRANSLATIONS, DEFAULT_LANGUAGE } from './src/i18n.js';

const root = fileURLToPath(new URL('.', import.meta.url));

/** Ensures a leading and trailing slash so URL joining is unambiguous. */
function normalizeBase(value) {
  if (!value) return '/';
  const base = value.trim();
  if (base === './') return './';
  if (/^[a-z]+:\/\//i.test(base)) return base.endsWith('/') ? base : `${base}/`;
  const withLeading = base.startsWith('/') ? base : `/${base}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

/**
 * GitHub Pages project sites live at https://USER.github.io/REPOSITORY/, so the
 * build has to be prefixed with the repository name. Actions expose that name
 * in GITHUB_REPOSITORY; user/organisation sites (*.github.io) stay at the root.
 * VITE_BASE overrides everything (e.g. a custom domain or a manual repo name).
 */
function resolveBase() {
  if (process.env.VITE_BASE) return normalizeBase(process.env.VITE_BASE);
  const repository = process.env.GITHUB_REPOSITORY ?? '';
  const repo = repository.split('/')[1];
  if (!repo || repo.endsWith('.github.io')) return '/';
  return normalizeBase(repo);
}

const base = resolveBase();

/* ------------------------------------------------------------------ SEO */
/**
 * Production origin derived from the GitHub repository (same source as the
 * base path above). SITE_ORIGIN can override it for a custom domain.
 * The app is a single-page app with a client-side language switch; for
 * search engines and social previews the build emits static copies with
 * language-specific <head> metadata at /en/ and /ru/ (plus the root copy,
 * which is the x-default English version). Visible body text in those
 * copies is translated from the same dictionaries the UI uses, so no
 * second translation source exists. The runtime language detection
 * (src/i18n.js) reads the /en/ or /ru/ path segment first.
 */
const repoParts = (process.env.GITHUB_REPOSITORY ?? '').split('/');
const repoOwner = repoParts[0] || '';
const repoName = repoParts[1] || '';
const origin =
  process.env.SITE_ORIGIN ??
  (repoOwner && repoName ? `https://${repoOwner.toLowerCase()}.github.io` : 'https://ecomsys.github.io');
// Local builds use base '/'; the deployed site lives under /<repo>/. When the
// origin was derived from GITHUB_REPOSITORY the base already contains it.
const siteRoot =
  process.env.SITE_ORIGIN
    ? `${origin}${base.endsWith('/') ? base : `${base}/`}`
    : repoName
      ? `${origin}/${repoName}/`
      : 'https://ecomsys.github.io/cosmic-billiards/';
const pageUrl = (locale) => (locale ? `${siteRoot}${locale}/` : siteRoot);
const DICTS = { en: TRANSLATIONS.en, ru: TRANSLATIONS.ru };

function escAttr(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}
function escText(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

function seoBlock(locale) {
  const dict = DICTS[locale];
  const title = dict.seoTitle;
  const description = dict.seoDescription;
  const url = pageUrl(locale);
  const image = `${siteRoot}assets/images/${locale === 'ru' ? 'og-image-ru.png' : 'og-image.png'}`;
  const localeTag = locale === 'ru' ? 'ru_RU' : 'en_US';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${pageUrl('en')}#website`,
        url: pageUrl('en'),
        name: 'COSMIC BILLIARDS',
        inLanguage: ['en', 'ru'],
      },
      {
        '@type': 'WebApplication',
        '@id': `${pageUrl('en')}#app`,
        url: pageUrl('en'),
        name: 'COSMIC BILLIARDS',
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any',
        inLanguage: locale === 'ru' ? 'ru' : 'en',
        description,
        isPartOf: { '@id': `${pageUrl('en')}#website` },
      },
    ],
  };
  return [
    '<!--seo:start-->',
    `<link rel="canonical" href="${url}" />`,
    `<link rel="alternate" hreflang="en" href="${pageUrl('en')}" />`,
    `<link rel="alternate" hreflang="ru" href="${pageUrl('ru')}" />`,
    `<link rel="alternate" hreflang="x-default" href="${pageUrl('')}" />`,
    `<meta property="og:title" content="${escAttr(title)}" />`,
    `<meta property="og:description" content="${escAttr(description)}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:type" content="image/png" />',
    '<meta property="og:site_name" content="COSMIC BILLIARDS" />',
    `<meta property="og:locale" content="${localeTag}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escAttr(title)}" />`,
    `<meta name="twitter:description" content="${escAttr(description)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`,
    '<!--seo:end-->',
  ].join('\n    ');
}

/** Translate visible body text from the UI dictionary (no-JS SEO copies). */
function translateBody(html, locale) {
  const dict = DICTS[locale];
  // data-i18n-aria / data-i18n-title -> real attributes on the same tag.
  html = html.replace(/<[^>]*data-i18n-aria="([^"]+)"[^>]*>/g, (tag, key) =>
    dict[key] ? tag.replace(/aria-label="[^"]*"/, `aria-label="${escAttr(dict[key])}"`) : tag,
  );
  html = html.replace(/<[^>]*data-i18n-title="([^"]+)"[^>]*>/g, (tag, key) =>
    dict[key] ? tag.replace(/title="[^"]*"/, `title="${escAttr(dict[key])}"`) : tag,
  );
  // Plain text nodes of data-i18n elements.
  html = html.replace(/(<[^>]*\bdata-i18n="([^"]+)"[^>]*>)([^<]*)(<\/)/g, (m, open, key, _text, close) =>
    dict[key] ? `${open}${escText(dict[key])}${close}` : m,
  );
  return html;
}

/**
 * Anchor every root-absolute href/src at the deployment base exactly once.
 * Vite already prefixes built paths with the base, and hand-written paths
 * like "/assets/..." or "/manifest.webmanifest" have none. Strip an
 * existing base prefix before adding it, so /en/ and /ru/ copies never get
 * "/cosmic-billiards/cosmic-billiards/assets/..." (the deployed bug).
 * Protocol-relative ("//...") and off-site absolute URLs are left alone.
 */
function anchorAssetPaths(html, basePath) {
  const rootBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
  const prefix = rootBase === '/' ? '' : rootBase.replace(/\/$/, '');
  if (rootBase === '/') return html;
  return html.replace(/(href|src)="\/(?!\/)([^"]*)"/g, (match, attr, rest) => {
    const bare = prefix && rest.startsWith(`${prefix.slice(1)}/`) ? rest.slice(prefix.length) : rest;
    return `${attr}="${rootBase}${bare}"`;
  });
}

function applySeo(html, locale, { root: isRoot = false } = {}) {
  const dict = DICTS[locale];
  html = html.replace(/<html lang="[^"]*">/, `<html lang="${locale}">`);
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escText(dict.seoTitle)}</title>`);
  html = html.replace(/\s*<!--seo:start-->[\s\S]*?<!--seo:end-->/, '');
  html = html.replace(/\n\s*<meta name="description"[^>]*>/, '');
  const blockLocale = isRoot ? DEFAULT_LANGUAGE : locale;
  let block = seoBlock(blockLocale);
  if (isRoot) {
    // The root page is the x-default target, so its own canonical/og:url
    // must point at the root URL, not at /en/.
    block = block
      .replace(`<link rel="canonical" href="${pageUrl('en')}" />`, `<link rel="canonical" href="${pageUrl('')}" />`)
      .replace(`<meta property="og:url" content="${pageUrl('en')}" />`, `<meta property="og:url" content="${pageUrl('')}" />`);
  }
  html = html.replace('</head>', `    ${block}\n    <meta name="description" content="${escAttr(DICTS[blockLocale].seoDescription)}" />\n  </head>`);
  html = translateBody(html, locale);
  if (!isRoot) {
    // Language copies live one level deeper, so every root-absolute asset
    // path must stay anchored at the deployment base. Vite has ALREADY put
    // the base into the built paths ("/cosmic-billiards/assets/..."); writing
    // the base in front again doubled it to "/cosmic-billiards/cosmic-
    // billiards/assets/..." and every module/style 404'd on /en/ and /ru/.
    // anchorAssetPaths strips any existing base prefix first, so the result
    // carries it exactly once no matter what the input paths look like.
    html = anchorAssetPaths(html, base);
  }
  return html;
}

/**
 * Localizes the built index.html (root copy = x-default English) and writes
 * dist/en/index.html + dist/ru/index.html with localized heads and translated
 * visible text. Runs in closeBundle after Vite writes dist/index.html and
 * before the service worker precache plugin (listed first) enumerates dist,
 * so all three copies land in the precache automatically.
 */
function cosmicLocalizedPages() {
  return {
    name: 'cosmic-localized-pages',
    apply: 'build',
    closeBundle() {
      const distDir = join(root, 'dist');
      let html;
      try {
        html = readFileSync(join(distDir, 'index.html'), 'utf8');
      } catch {
        return;
      }
      writeFileSync(join(distDir, 'index.html'), applySeo(html, 'en', { root: true }));
      for (const locale of ['en', 'ru']) {
        const dir = join(distDir, locale);
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'index.html'), applySeo(html, locale));
      }
    },
  };
}

/**
 * The game ships a service worker for offline play. A bundler renames and
 * hashes every emitted file, so the precache list cannot be written by hand
 * anymore: after the build this plugin lists everything that actually landed in
 * dist and injects it into sw.js.
 */
function serviceWorkerPrecache() {
  return {
    name: 'cosmic-billiards-service-worker',
    apply: 'build',
    closeBundle() {
      const outDir = join(root, 'dist');
      const files = [];
      const walk = (dir) => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
          const full = join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(full);
            continue;
          }
          const file = relative(outDir, full).split(sep).join('/');
          if (file === 'sw.js' || file.endsWith('.map')) continue;
          files.push(file);
        }
      };
      walk(outDir);

      // index.html first: it is the offline navigation fallback.
      files.sort((a, b) => {
        if (a === 'index.html') return -1;
        if (b === 'index.html') return 1;
        return a.localeCompare(b);
      });

      const urls = files.map((file) => `${base}${file}`);
      const template = readFileSync(join(root, 'sw.js'), 'utf8');
      const marker = "['__PRECACHE__']";
      if (!template.includes(marker)) {
        throw new Error(`sw.js is missing the ${marker} precache marker`);
      }
      writeFileSync(join(outDir, 'sw.js'), template.replace(marker, JSON.stringify(urls, null, 2)));
    },
  };
}

export default defineConfig({
  base,
  // Localized copies first, so the precache plugin below sees them in dist.
  plugins: [cosmicLocalizedPages(), serviceWorkerPrecache()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
});
