// 1G. CUSTOM CHALLENGE — a campaign or seeded run with the player's own effects.
    // ----------------------------------------------------------------------------
    // The picks stay as they are until the page closes, so a run can be adjusted and
    // tried again. A link carries them to a friend (share-link.js).
    let customEffects = []; // the picked effect ids

    function isCustomScreenOpen() {
      return !document.getElementById('customOverlay').classList.contains('hidden');
    }

    function openCustomScreen() {
      document.getElementById('customShareStatus').textContent = '';
      renderCustomScreen();
      showMenuScreen('customOverlay', 'customHint', 'customTitle');
    }

    function closeCustomScreen() {
      hideMenuScreen('customOverlay', 'customBtn');
    }

    function isCustomRouteSeeded() {
      return document.getElementById('customRouteSelect').value === 'seeded';
    }

    function renderCustomScreen() {
      const count = customEffects.length;
      for (const { id, opposite } of RUN_EFFECTS) {
        const picked = customEffects.includes(id);
        const isBlocked = customEffects.includes(opposite);
        const toggle = document.getElementById(`effectToggle-${id}`);
        toggle.checked = picked;
        toggle.disabled = !picked && (isBlocked || count >= CUSTOM_EFFECT_LIMIT);
        document.getElementById(`effectName-${id}`).textContent = effectLabel(id);
        document.getElementById(`effectText-${id}`).textContent = isBlocked
          ? tr('custom.blocked', { name: getEffectText(opposite).name })
          : getEffectText(id).text;
      }
      document.getElementById('customHint').textContent = tr('custom.hint', { limit: CUSTOM_EFFECT_LIMIT });
      document.getElementById('customSeedRow').classList.toggle('hidden', !isCustomRouteSeeded());
      document.getElementById('customCount').textContent = count
        ? tr('custom.count', { count, limit: CUSTOM_EFFECT_LIMIT })
        : tr('custom.countNone');
      document.getElementById('customPlayBtn').disabled = count === 0;
      document.getElementById('customShareBtn').disabled = count === 0;
    }

    function toggleCustomEffect(id) {
      customEffects = customEffects.includes(id)
        ? customEffects.filter(other => other !== id)
        : [...customEffects, id];
      document.getElementById('customShareStatus').textContent = '';
      renderCustomScreen();
    }

    // The run as set up on screen. A blank seed gets a random one.
    function customRunSetup() {
      const seeded = isCustomRouteSeeded();
      const seed = document.getElementById('customSeedInput').value.trim();
      return {
        mode: seeded ? 'seeded' : 'campaign',
        seed: seeded ? seed || makeRandomLevelSeed() : '',
        effects: customEffects
      };
    }

    function playCustomRun() {
      if (!customEffects.length) return;
      const setup = customRunSetup();
      closeCustomScreen();
      startRun(setup);
    }

    async function shareCustomRun() {
      if (!customEffects.length) return;
      const setup = customRunSetup();
      // Keep a random seed on screen, so playing next gives the route that was sent.
      if (setup.mode === 'seeded') document.getElementById('customSeedInput').value = setup.seed;
      const url = buildRunUrl({ ...setup, difficulty: document.getElementById('difficultySelect').value });
      const text = `${tr('custom.shareText', { effects: customEffects.map(effectLabel).join(' · ') })}\n${url}`;
      const status = document.getElementById('customShareStatus');
      status.textContent = '';
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share({ title: tr('custom.title'), text });
          return;
        } catch (error) {
          if (error && error.name === 'AbortError') return;
          // Anything else falls through to the clipboard.
        }
      }
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = tr('custom.copied');
      } catch (error) {
        status.textContent = url; // still there to copy by hand
      }
    }

    document.getElementById('customBtn').addEventListener('click', openCustomScreen);
    document.getElementById('customCloseBtn').addEventListener('click', closeCustomScreen);
    document.getElementById('customPlayBtn').addEventListener('click', playCustomRun);
    document.getElementById('customShareBtn').addEventListener('click', shareCustomRun);
    document.getElementById('customRouteSelect').addEventListener('change', renderCustomScreen);
    for (const { id } of RUN_EFFECTS) {
      document.getElementById(`effectToggle-${id}`).addEventListener('change', () => toggleCustomEffect(id));
    }
