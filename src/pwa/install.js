/**
 * Deferred PWA install prompt.
 *
 * Browsers that support installation fire `beforeinstallprompt`; this module
 * keeps that event until the player chooses an Install button. If no supported
 * browser ever fires the event, callers show the unavailable hint instead of a
 * fake button. `appinstalled` and standalone launch both mean installed.
 */

export function isStandaloneDisplay(win) {
  try {
    if (win?.matchMedia?.('(display-mode: standalone)')?.matches) return true;
  } catch { /* matchMedia may be unavailable in tests */ }
  return win?.navigator?.standalone === true;
}

export function createInstallManager({ target = null, standalone = false, onStateChange = null } = {}) {
  let deferredPrompt = null;
  let installed = Boolean(standalone);
  let prompting = false;

  const manager = {
    get state() {
      if (installed) return 'installed';
      if (prompting) return 'prompting';
      return deferredPrompt ? 'available' : 'unavailable';
    },
    get installed() {
      return installed;
    },
    get hasPrompt() {
      return Boolean(deferredPrompt);
    },
    async promptInstall() {
      if (installed || !deferredPrompt || prompting) return { ok: false, reason: installed ? 'installed' : 'unavailable' };
      const promptEvent = deferredPrompt;
      prompting = true;
      notify();
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        deferredPrompt = null;
        prompting = false;
        if (choice?.outcome === 'accepted') {
          installed = true;
          notify();
          return { ok: true, outcome: 'accepted' };
        }
        notify();
        return { ok: true, outcome: 'dismissed' };
      } catch {
        deferredPrompt = null;
        prompting = false;
        notify();
        return { ok: false, reason: 'unavailable' };
      }
    },
  };

  function notify() {
    onStateChange?.(manager.state, manager);
  }

  target?.addEventListener?.('beforeinstallprompt', (event) => {
    // A supported browser can fire this after install too; keep installed final.
    if (installed) return;
    event.preventDefault?.();
    deferredPrompt = event;
    notify();
  });
  target?.addEventListener?.('appinstalled', () => {
    installed = true;
    deferredPrompt = null;
    prompting = false;
    notify();
  });

  return manager;
}
