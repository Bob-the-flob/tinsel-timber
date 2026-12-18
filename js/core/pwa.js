'use strict';

(() => {
  const installButton = document.getElementById('installAppBtn');
  let installPrompt = null;
  let hadController = Boolean(navigator.serviceWorker && navigator.serviceWorker.controller);
  let updateWaiting = false;
  let reloadScheduled = false;

  function canReloadForUpdate() {
    const isSafe = window.__tinselTimberCanReloadForUpdate;
    return typeof isSafe !== 'function' || isSafe();
  }

  function applyPendingUpdate() {
    if (!updateWaiting || reloadScheduled || !canReloadForUpdate()) return false;
    reloadScheduled = true;
    window.location.reload();
    return true;
  }

  // The game calls this after returning to its title screen. If an update arrived
  // during a run, apply it there rather than interrupting play or losing progress.
  window.__tinselTimberApplyPendingUpdate = applyPendingUpdate;

  // Service workers require HTTPS (localhost is also allowed). Keep the game
  // running normally when opened directly as a file or in an older browser.
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // The first controller only enables offline play. Later controller changes
      // mean a new app shell has installed and can be applied automatically.
      if (!hadController) {
        hadController = true;
        return;
      }
      updateWaiting = true;
      applyPendingUpdate();
    });

    // The worker reports when it has refreshed the shell files (deployments do not
    // change the worker script itself, so this is how an open app learns of them).
    navigator.serviceWorker.addEventListener('message', event => {
      if (event.data && event.data.type === 'tinsel-timber:update-ready') {
        updateWaiting = true;
        applyPendingUpdate();
      }
    });

    function checkForUpdates(registration) {
      if (typeof registration.update === 'function') {
        registration.update().catch(error => {
          console.warn('Tinsel Timber could not check for an app update:', error);
        });
      }
      const worker = registration.active || navigator.serviceWorker.controller;
      if (worker && typeof worker.postMessage === 'function') {
        worker.postMessage({ type: 'tinsel-timber:check-update' });
      }
    }

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' })
        .then(registration => {
          // Check on launch and again whenever a backgrounded app returns. Updated
          // files are applied automatically at a safe point, so players never have
          // to reinstall or refresh by hand.
          document.addEventListener('visibilitychange', () => {
            if (!document.hidden) checkForUpdates(registration);
          });
          checkForUpdates(registration);
        })
        .catch(error => {
          console.warn('Tinsel Timber could not enable offline play:', error);
        });
    }, { once: true });
  }

  if (!installButton) return;
  const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  if (isStandalone) return;

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    installButton.classList.remove('hidden');
  });

  installButton.addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    installButton.classList.add('hidden');
  });

  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    installButton.classList.add('hidden');
  });
})();
