'use strict';

(() => {
  const installButton = document.getElementById('installAppBtn');
  const updateNotice = document.getElementById('updateNotice');
  const supportsServiceWorker = 'serviceWorker' in navigator
    && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
  let installPrompt = null;

  if (supportsServiceWorker) {
    let registration = null;
    let hadController = Boolean(navigator.serviceWorker.controller);
    let updatePending = false;
    let reloadScheduled = false;
    let safeSince = 0;

    const currentGameState = () => {
      try {
        return typeof gameState === 'string' ? gameState : 'START';
      } catch {
        return 'START';
      }
    };

    const homecomingIsActive = () => {
      try {
        return typeof homecomingState !== 'undefined' && Boolean(homecomingState && homecomingState.active);
      } catch {
        return false;
      }
    };

    const showUpdateNotice = message => {
      if (!updateNotice) return;
      updateNotice.textContent = message;
      updateNotice.classList.remove('hidden');
    };

    const reloadForUpdateIfSafe = () => {
      if (!updatePending || reloadScheduled) return;
      const now = Date.now();
      const state = currentGameState();
      const runInProgress = ['PLAYING', 'PAUSED', 'LEVEL_COMPLETE'].includes(state) || homecomingIsActive();
      if (document.hidden || runInProgress) {
        safeSince = 0;
        showUpdateNotice('A fresh Tinsel Timber is ready — it will install automatically after this run.');
        return;
      }

      // Never pull the rug out from under a player reading their final score.
      if ((state === 'VICTORY' || state === 'GAMEOVER') && safeSince === 0) safeSince = now;
      if ((state === 'VICTORY' || state === 'GAMEOVER') && now - safeSince < 8000) {
        showUpdateNotice('Update ready — reloading automatically after your results.');
        return;
      }

      reloadScheduled = true;
      updatePending = false;
      if (updateNotice) updateNotice.classList.add('hidden');
      window.location.reload();
    };

    const checkForUpdates = () => {
      if (!registration || document.hidden) return;
      registration.update().catch(error => {
        console.warn('Tinsel Timber could not check for an update:', error);
      });
    };

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // The first install claims an uncontrolled page; that is not an update and
      // should not cause an extra reload. Later worker activations update live.
      if (!hadController) {
        hadController = true;
        return;
      }
      hadController = true;
      if (updatePending || reloadScheduled) return;
      updatePending = true;
      safeSince = 0;
      reloadForUpdateIfSafe();
    });

    // Service workers require HTTPS (localhost is also allowed). Keep the game
    // running normally when opened directly as a file or in an older browser.
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').then(result => {
        registration = result;
        checkForUpdates();
      }).catch(error => {
        console.warn('Tinsel Timber could not enable offline play:', error);
      });
    }, { once: true });

    document.addEventListener('visibilitychange', () => {
      checkForUpdates();
      reloadForUpdateIfSafe();
    });
    window.addEventListener('focus', checkForUpdates);
    window.setInterval(checkForUpdates, 30 * 60 * 1000);
    window.setInterval(reloadForUpdateIfSafe, 1000);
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
