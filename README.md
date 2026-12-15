# Cosmic Billiards

Cosmic Billiards is a browser arcade billiards game set in deep space. The campaign has
20 tables with hand-built outlines, real ball physics, predictive aim guides, synthesised
sound effects, streamed background music, a living starfield, saved progress, and an
installable PWA for desktop browsers. The interface is available in English and Russian.

![Cosmic Billiards gameplay](docs/screenshot.png)

## Table of Contents

- [Overview](#overview)
- [Platform Support](#platform-support)
- [Play in the Browser](#play-in-the-browser)
- [Install as a Desktop App (PWA)](#install-as-a-desktop-app-pwa)
- [Cosmic Games Integration](#cosmic-games-integration)
- [Controls](#controls)
- [Progress and Saves](#progress-and-saves)
- [Languages](#languages)
- [Audio](#audio)
- [PWA and Offline Mode](#pwa-and-offline-mode)
- [Tech Stack and Architecture](#tech-stack-and-architecture)
- [Local Development](#local-development)
- [Production Build and Preview](#production-build-and-preview)
- [Testing and Quality](#testing-and-quality)
- [CI/CD and Publishing](#cicd-and-publishing)
- [Deployment Notes](#deployment-notes)
- [Troubleshooting](#troubleshooting)
- [License](#license)

## Overview

Cosmic Billiards is an arcade game, not a professional billiards simulator. Each table is
a timed puzzle: pocket every object ball before the time runs out, using as few shots as
you can.

- **20 campaign tables** in fixed order: ten classic tables first, then ten voyager
  tables with non-rectangular outlines (star, serpentine, hourglass, cross, crescent,
  dockyard and others). Every table has its own ball rack. The classic and voyager sets
  are also registered separately in `src/game/collections.js`; the campaign collection is
  the active one.
- **Real ball physics** — a fixed 120 Hz timestep with adaptive substeps, mass-aware ball
  collisions, rolling friction, and capsule-based cushion contacts. Balls do not tunnel
  through cushions even at full power.
- **Predictive aiming** — guide lines are computed with the same collision functions the
  simulation uses, including one cushion bounce and the predicted direction of the target
  ball. The guide never continues past the first cushion.
- **Pockets with jaws, funnels and throats**; the capture zone matches the drawn opening.
- **Three-star scoring** per table, with best time left and fewest shots tracked, and
  sequential table unlocking.
- **Audio** — synthesised effects for shots, impacts, pockets and UI, plus a streamed
  music playlist with volume fades between tracks (see [Audio](#audio)).
- **Living background** — twinkling, drifting stars and occasional meteors.
- **Installable PWA** — the built app and icons are precached by a service worker, so the
  game can start offline after the first visit (see [PWA and Offline Mode](#pwa-and-offline-mode)).

## Platform Support

**Cosmic Billiards is Desktop-only.**

- The game needs a viewport at least 768 px wide and mouse control.
- On narrower screens the game does not start. Instead, a desktop gate replaces the game
  and offers a link back to the Cosmic Games catalog. The gate has no install button and
  no gameplay.
- There is **no mobile version**: no touch controls, no mobile layout, and no landscape
  phone mode. In the Cosmic Games catalog the game keeps `mobileSupported: false`.
- Installing the PWA (next sections) is a desktop-browser feature. Installability does not
  mean mobile support: the installed app still requires a desktop-width window and a mouse.

## Play in the Browser

The published game runs on GitHub Pages:

- English: <https://ecomsys.github.io/cosmic-billiards/en/>
- Russian: <https://ecomsys.github.io/cosmic-billiards/ru/>
- Root URL (x-default English): <https://ecomsys.github.io/cosmic-billiards/>

No account or installation is required to play in the browser. A secure context
(`https://` or `localhost`) is required for the service worker and PWA features.

## Install as a Desktop App (PWA)

On a desktop browser that supports PWA installation and meets the browser's install
criteria, Cosmic Billiards can be installed as a separate app and launched from the
desktop or taskbar, outside a normal browser tab.

The **Install app** button is in two places:

- the **main menu**, under the campaign/settings actions;
- **Settings**, in the App section.

The button is shown only while the browser actually offers installation (the
`beforeinstallprompt` event). Depending on the browser state:

- **Installation available** — the button is visible; clicking it opens the browser's own
  install dialog.
- **Installation unavailable** — no fake active button is shown. The main menu shows a
  short hint instead, and Settings shows that installation is unavailable in this browser
  right now. You can also try the browser menu's install entry, if present.
- **Already installed** — the button is hidden and Settings shows "App installed".

Availability depends on the browser and on its PWA requirements; the button is not
present in every browser, and its absence is normal. Declining the dialog consumes the
offer without nagging pop-ups. Installing the app is separate from updating: a service
worker update never forces an install, and an install never forces an update (see
[PWA and Offline Mode](#pwa-and-offline-mode)).

## Cosmic Games Integration

Cosmic Billiards is part of the **Cosmic Games** ecosystem. The catalog is published by
ecomsys:

- Catalog: <https://ecomsys.github.io/cosmic-games/>
- English catalog: <https://ecomsys.github.io/cosmic-games/en/>
- Russian catalog: <https://ecomsys.github.io/cosmic-games/ru/>

The "Go to Universe" portal link in the game follows the active UI language (`/en/` or
`/ru/`). The same link is reachable from the desktop gate on narrow screens.

## Controls

The game uses a mouse. The keyboard has exactly one supported game key.

| Input | On the table | In menus and settings |
| --- | --- | --- |
| Move mouse | Aim; guide lines update continuously | Hover feedback on controls |
| Hold left mouse button | Lock the aim direction and start charging | — |
| Pull the mouse back | Shot power 0–100 % (ring around the cue ball) | — |
| Release the left mouse button | Shoot | — |
| Return the pointer to the press point, leave the table, or lose window focus | Cancel the charge | — |
| `Esc` | Pause / resume | Close Settings and return to the previous screen |
| Click buttons | Pause, fullscreen and HUD controls | Menu navigation, level select, settings switches and sliders |

Notes:

- A new shot is impossible while any ball is still moving.
- Fullscreen is offered by a one-time welcome prompt (once per browser tab) and can be
  toggled from Settings and from the in-game HUD. In fullscreen, `Esc` is handled by the
  browser itself to leave fullscreen.
- There are no other keyboard shortcuts and no touch controls.

## Progress and Saves

Progress is stored locally in the browser's `localStorage` under the key
`cosmic-billiards.progress.v1`. It is restored automatically on the next visit on the
same browser and device.

Saved data:

- per-table stars (0–3), best time left, fewest shots, and completion;
- the highest unlocked table;
- audio settings: effects volume, mute state, music on/off and music volume;
- the selected language.

The shared Cosmic Games language key `cosmic-universe-lang` is stored in the same
`localStorage` (see [Languages](#languages)).

There is no cloud sync and no cross-device save. Clearing browser site data (or using a
different browser/profile) removes the save and starts the campaign from table 1.
Corrupted or partial saves are repaired on load rather than trusted, so a broken save
must never prevent the game from starting. Please do not edit saves by hand.

## Languages

The full interface is available in **English** and **Русский**, with identical key sets.

The boot language is resolved in this order:

1. the URL path segment (`/en/` or `/ru/`);
2. the shared Cosmic Games setting (`cosmic-universe-lang` in `localStorage`);
3. the language saved in game progress;
4. a legacy `?lang=` link parameter (kept for old links; it is stripped from the URL
   after boot and is not the primary mechanism);
5. the browser language;
6. English as the default.

Language URLs:

- English: <https://ecomsys.github.io/cosmic-billiards/en/>
- Russian: <https://ecomsys.github.io/cosmic-billiards/ru/>

The language can be switched in Settings. The switch applies instantly, without a page
reload, and updates the URL segment so the link stays shareable.

## Audio

- **Sound effects are synthesised** with the Web Audio API (shots, ball and cushion
  impacts, pockets, UI clicks, win/lose cues) and mixed through a compressor/limiter.
  No audio files are needed for effects.
- **Background music is streamed.** The track list is loaded at runtime from the shared
  ecomsys CDN module
  (`https://cdn.jsdelivr.net/gh/ecomsys/cosmic-game-assets@v1.0.0/exports/cdn-tracks.js`,
  see `src/audio/tracks.js`) and played as a playlist with short volume fades between
  tracks. The number of tracks is defined by that shared module and can change.
- **Controls in Settings:** sound effects on/off, effects volume, music on/off, and music
  volume. All audio settings are saved with the progress data.
- Browsers require a user gesture before audio can play; music starts after the first
  interaction.
- If the CDN module cannot be loaded, the game continues silently — there is no bundled
  fallback playlist.

## PWA and Offline Mode

Cosmic Billiards is a progressive web app: a Web App Manifest plus a hand-written service
worker (`sw.js`). There are no runtime dependencies and no backend.

- **Manifest** (`public/manifest.webmanifest`): name, `display: standalone`, icons
  (192×192 and 512×512 `any`, plus Apple touch icon and favicons), theme colours, and
  relative `start_url`/`scope` (`./`), so it follows the deployment base path. The actual
  install offer is handled by the in-game buttons described above.
- **Precaching:** at build time, a Vite plugin replaces the `__PRECACHE__` marker in
  `sw.js` with the real contents of `dist/` (the hashed bundle, CSS, icons, logo, the
  three HTML copies and the manifest), prefixed with the deployment base. The service
  worker installs that cache on its first run.
- **Fetching:** navigation requests are network-first (fresh HTML online, cached shell
  offline). Other same-origin requests are cache-first, which is safe because bundle URLs
  change on every build.
- **Offline limits:** after the first online visit, the game shell runs offline — but the
  soundtrack is streamed from the CDN and is **not** guaranteed to be available without
  internet. The game is therefore not fully autonomous offline; it plays silently instead.
- **Updates are user-confirmed.** A new service worker never calls `skipWaiting()` during
  install and never reloads the page on its own. When an update is ready, the game shows
  a dialog with **Update now** / **Later**. Only "Update now" activates the waiting
  worker, after which the page reloads once. The cache version (`CACHE_VERSION` in
  `sw.js`) is bumped when shipped files change; old caches are deleted on activation.
- **Registration** happens only in production builds and only in a secure context
  (`src/main.js`). The dev server deliberately does not register a service worker.
- PWA behaviour differs between browsers; the service worker and install prompt are not
  identical everywhere.

## Tech Stack and Architecture

| Layer | Technology |
| --- | --- |
| Language | JavaScript ES modules (no TypeScript) |
| Build tool | Vite 8 |
| Rendering | Canvas 2D |
| Physics and geometry | Plain JavaScript modules (fixed 120 Hz step, adaptive substeps) |
| Audio effects | Web Audio API (synthesised) |
| Music | HTML audio elements, playlist loaded from the ecomsys CDN |
| Persistence | `localStorage` |
| PWA | Web App Manifest + hand-written service worker |
| Tests | Node.js built-in test runner + Chrome DevTools Protocol browser checks |
| CI/CD | GitHub Actions → GitHub Pages |

Runtime dependencies: **none**. Vite is the only (dev) dependency.

Project structure:

```text
.
├── .github/workflows/deploy.yml   GitHub Pages build and deployment workflow
├── docs/
│   ├── ARCHITECTURE.md            Detailed technical description (in Russian)
│   └── screenshot.png             README screenshot
├── public/                        Copied to dist/ unchanged (stable URLs)
│   ├── assets/icons/              Favicons, Apple touch icon, PWA icons
│   ├── assets/images/             Logo and social-preview images
│   └── manifest.webmanifest       PWA manifest
│   (localized /en/ and /ru/ HTML copies are generated into dist/ at build time)
├── src/
│   ├── main.js                    Entry point: wires audio, UI, input, renderer, session, PWA
│   ├── i18n.js                    EN/RU dictionaries and language resolution
│   ├── styles/main.css            Interface styles (imported by main.js)
│   ├── core/                      Math, vectors, constants
│   ├── geometry/                  Polygons, pocket clipping, table construction
│   ├── physics/                   Balls, collisions, world, shot prediction
│   ├── game/                      Collections, levels, racks, validation, session, input, progress
│   ├── render/                    Starfield, table, balls, aim guides, thumbnails
│   ├── audio/                     Synthesised effects, CDN playlist loader, music player
│   ├── pwa/install.js             Deferred install prompt manager (menu + settings buttons)
│   └── ui/screens.js              Screens, HUD, settings, overlays, desktop gate
├── tests/                         Node.js test suite
├── tools/
│   ├── serve.js                   Zero-dependency static server for dist/
│   ├── verify-cosmic.mjs          Focused browser verification (locale, gate, PWA install, CDN)
│   ├── browser-check.mjs          Full Chrome DevTools Protocol browser suite
│   └── screenshot.mjs             Screenshot helper
├── index.html                     HTML entry point (Vite)
├── sw.js                          Service worker source (precache list injected at build)
├── vite.config.js                 Base-path, SEO copies and service worker precache plugin
├── package.json                   Scripts and the Vite dev dependency
└── package-lock.json              Lockfile used by npm ci and CI
```

Generated and not committed: `node_modules/` and `dist/`. Never edit files inside
`dist/` by hand; change the sources and rebuild.

## Local Development

Requirements:

| Requirement | Notes |
| --- | --- |
| Node.js | `^20.19.0` or `>=22.12.0` (required by Vite 8); CI uses Node 22 |
| npm | The version bundled with a supported Node.js |
| Chrome/Chromium | Only for the optional browser test suites |

Install dependencies and start the dev server:

```bash
npm install        # or: npm ci  (exact install from package-lock.json)
npm run dev        # http://localhost:5173/  (npm start is the same command)
```

- Vite serves `index.html`, resolves ES modules, injects the imported CSS, and serves
  `public/` from the site root. If port 5173 is busy, Vite picks the next free port and
  prints the real URL; use `npm run dev -- --port 3000` to choose one.
- Hot updates are handled by Vite; the game has no custom HMR handlers, so a reload on
  module changes is normal.
- The service worker is **not** registered in dev mode by design. Test offline/PWA
  behaviour against a production build (next section).

All npm scripts are defined in `package.json`:

| Script | Command | Purpose |
| --- | --- | --- |
| `npm run dev` / `npm start` | `vite` | Development server |
| `npm run build` | `vite build` | Production build into `dist/` |
| `npm run preview` | `vite preview` | Serve the existing `dist/` at http://localhost:4173/ |
| `npm test` | `node --test 'tests/*.test.js'` | Node.js unit/integration suite |
| `npm run test:browser` | `node tools/browser-check.mjs` | Chrome browser suite against a served production build |

## Production Build and Preview

```bash
npm run build
npm run preview                      # http://localhost:4173/
# or, equivalently for a root build:
node tools/serve.js 4173
```

The build bundles the game into hashed, minified JS/CSS, copies `public/`, generates the
localized `/en/` and `/ru/` HTML copies with SEO metadata, and writes `dist/sw.js` with a
precache list generated from the files actually present in `dist/`. The soundtrack is
streamed, so `dist/` stays small.

The base path is resolved at build time: `/` by default locally, `/<repository>/` in
GitHub Actions (from `GITHUB_REPOSITORY`), or an explicit `VITE_BASE=/path/` override.
A non-root build must be previewed from the matching sub-path; `vite preview` always
serves at the root.

## Testing and Quality

```bash
npm test
npm run build
```

- **`npm test`** — Node.js built-in test runner, no browser or network required. It covers
  geometry and pocket clipping, physics (collisions, friction, no tunnelling,
  frame-rate independence), shot prediction agreement with the simulation, all tables
  (validation, uniqueness, reachability, ball placement, pocket capture), session flow
  (aiming, charging, pause, win/lose, stars, respawn), progress save/repair, RU/EN key
  parity, manifest/service-worker wiring, localized SEO pages, the desktop gate, and the
  PWA install manager states.
- **`npm run build`** — verifies the production bundle, the generated `sw.js` precache
  and the localized HTML copies.
- **`node tools/verify-cosmic.mjs`** — focused browser verification in real headless
  Chrome: locale boot from the path segment, portal link, desktop gate, fullscreen
  welcome, audio defaults and persistence, CDN track loading, and the PWA install button
  states (using a controlled `beforeinstallprompt`, since a real system dialog cannot be
  completed headlessly). Serve a build first, then run with `APP_URL` pointing at it:
  `APP_URL=http://localhost:4173/ node tools/verify-cosmic.mjs`.
- **`npm run test:browser`** — the full browser suite (`tools/browser-check.mjs`): it
  drives real Chrome over the DevTools Protocol through menus, gameplay input, HUD,
  settings, the gate, the service worker, an offline reload, and fails on uncaught
  exceptions or console errors. Requires a production build served over HTTP (default
  target `http://localhost:4173/`). Useful environment variables: `APP_URL`, `CHROME_BIN`,
  `CDP_PORT`, `VERBOSE`.

`npm test` also runs in CI (see below). The browser suites are run manually against a
served production build; they are not part of the GitHub Actions workflow.

## CI/CD and Publishing

`.github/workflows/deploy.yml` ("Deploy to GitHub Pages") runs on pushes to `main` and on
manual dispatch:

1. checkout (`actions/checkout@v7`);
2. Node.js 22 with npm caching (`actions/setup-node@v7`);
3. `npm ci` — exact install from the lockfile;
4. `npm test` — the Node.js suite;
5. `npm run build` — production build (`base` is derived from `GITHUB_REPOSITORY`, so the
   project site is served correctly from `/cosmic-billiards/`);
6. publish `dist/` via `actions/configure-pages@v6`,
   `actions/upload-pages-artifact@v5` and `actions/deploy-pages@v5`, with the required
   `pages: write` / `id-token: write` permissions and a no-overlap concurrency group.

The repository's Pages source must be set to **GitHub Actions**. Pushes and deployments
are performed by the repository owner; this README does not deploy anything.

## Deployment Notes

The build output is a folder of static files. To host it anywhere:

1. Run `npm run build` (with `VITE_BASE=/sub-path/` if the site lives under a sub-path).
2. Upload the **contents** of `dist/` — `index.html`, `en/`, `ru/`, `assets/`,
   `manifest.webmanifest`, `sw.js` — to the matching directory. Do not upload the project
   root or `src/`.
3. Serve `.js` as `text/javascript`, `.css` as `text/css`, and `.webmanifest` as
   `application/manifest+json`. Serve `sw.js` with `Cache-Control: no-cache` so updates
   are picked up promptly.
4. Use `https://` (or `localhost`) so the service worker and PWA install can work.

No SPA fallback or rewrite rules are needed: the app is a single page with DOM screens.
Never edit `dist/` by hand — rebuild instead.

## Troubleshooting

- **Blank page after deployment** — almost always a base-path mismatch: rebuild with the
  correct `VITE_BASE` (GitHub Actions derives it automatically) and upload the contents of
  `dist/` to the matching directory. Check DevTools → Network for 404s under `/assets/`.
- **`vite: not found` in dev** — dependencies are missing; run `npm install` (and check
  the Node.js version: `^20.19.0` or `>=22.12.0`).
- **Port already in use** — Vite switches to the next free port and prints the URL; or
  pass `--port`. Do not run `npm run preview` and `node tools/serve.js` at the same time
  (both default to 4173).
- **Old version keeps showing** — hard reload, or in DevTools → Application unregister the
  service worker / clear site data. Updates apply only after you confirm "Update now" in
  the in-game prompt. For maintainers: bump `CACHE_VERSION` in `sw.js` and redeploy.
- **No install button** — expected in browsers that do not offer installation, in
  already-installed state, and on the mobile gate. The menu shows a short hint instead;
  try a supported desktop browser over HTTPS.
- **No music** — music is streamed from the ecomsys CDN and starts after a user gesture;
  check connectivity and the Music switch/volume in Settings. Effects are synthesised and
  work offline.
- **Progress disappeared** — saves live in this browser's `localStorage`
  (`cosmic-billiards.progress.v1`). Clearing site data, or switching browser/profile,
  starts a fresh campaign.

## License

The repository does not include a license file, and this README makes no license claims.
All game graphics are drawn with Canvas 2D (plus the supplied logo); sound effects are
synthesised; the soundtrack is streamed from the shared ecomsys CDN under that
repository's terms.
# cosmic-billiards
