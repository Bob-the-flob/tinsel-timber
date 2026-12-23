// 13. WARDROBE — COSMETIC UNLOCKS PAID FOR WITH BANKED BAUBLES
    // ----------------------------------------------------------------------------
    // Title-screen shop for purely visual carrier outfits, tree varieties and
    // companion pals. Buying or equipping never changes physics, hitboxes,
    // damage or scoring; unlocks and the equipped looks persist on this device.

    function refreshWardrobeButton() {
      const btn = document.getElementById('wardrobeBtn');
      if (btn) btn.textContent = tr('start.wardrobeBtn', { bank: formatScore(cosmeticsStore.getBank()) });
    }

    // --- Trying things on: pictures only, until the item is bought or worn ---
    const WARDROBE_CATEGORIES = Object.freeze(['outfit', 'tree', 'topper', 'baubleSet', 'companion', 'companionAccessory']);
    let wardrobeTab = 'outfit';
    let wardrobeTrial = {}; // category -> item id
    let menuSceneTime = 0;
    const MENU_SCENE_BAUBLES = Object.freeze([0, 1, 2, 3, 4, 0, 1].map(i => BAUBLE_COLORS[i]));

    // Each card shows the real thing, painted with the game's own drawing code.
    const WARDROBE_ART = Object.freeze({
      outfit(c) {
        c.translate(94, 78); // leaves the corner free for the "Try it" label
        c.scale(1.3, 1.3);
        [0, 1].forEach(index => {
          const style = getCarrierStyle(index);
          const outfit = Cosmetics.getOutfit(cosmeticsStore.getEquipped().outfit);
          const pose = {
            ...makeWalkPose(player, index),
            facing: index === 0 ? 1 : -1,
            frontHand: { x: 7, y: 9 },
            backHand: { x: 4, y: 10 },
            expression: 'happy'
          };
          drawCarrierCharacter(c, index === 0 ? -20 : 18, 0, style.jacket, style.trim, 0, false, pose, outfit);
        });
      },
      tree(c) {
        // No topper here, so the card shows only what it sells.
        cosmeticsStore.withLook({ topper: Cosmetics.NO_TOPPER_ID }, () => {
          drawVictoryTree(c, { x: 42, y: -9, width: 76, height: 96 }, 100, [], false);
        });
      },
      topper(c) {
        c.fillStyle = '#15803d';
        c.beginPath();
        c.moveTo(80, 44);
        c.lineTo(122, 90);
        c.lineTo(38, 90);
        c.closePath();
        c.fill();
        drawTreeTopper(c, 80, 42, 1.9);
      },
      baubleSet(c) {
        [0, 1, 2].forEach(i => drawBauble(c, 38 + i * 42, i === 1 ? 50 : 42, 15, BAUBLE_COLORS[i]));
      },
      companion(c) {
        c.translate(76, 74);
        c.scale(1.45, 1.45);
        drawCompanion(c, { x: 0, y: 0, dir: 1, step: 1, time: 0, moving: false }, getCompanionSkin().render);
      }
    });

    function drawWardrobeArt(item, category) {
      const art = document.getElementById(`wSwatch-${item.id}`);
      const c = art.getContext('2d');
      if (!c) return;
      c.clearRect(0, 0, art.width, art.height);
      c.save();
      c.scale(2, 2); // the bitmap is drawn at 2x for sharp edges
      const paint = WARDROBE_ART[category] || WARDROBE_ART.companion; // accessories are shown on the pal
      cosmeticsStore.withLook({ [category]: item.id }, () => paint(c));
      c.restore();
    }

    function renderWardrobeTrial() {
      const names = WARDROBE_CATEGORIES
        .filter(category => wardrobeTrial[category])
        .map(category => {
          const id = wardrobeTrial[category];
          return getCosmeticName(id === Cosmetics.NO_TOPPER_ID
            ? Cosmetics.NO_TOPPER
            : Cosmetics.CATALOGS[category].find(item => item.id === id));
        });
      document.getElementById('wardrobeTrialText').textContent = names.length
        ? tr('wardrobe.tryingList', { names: names.join(', ') })
        : tr('wardrobe.tryHint');
      document.getElementById('wardrobeTrialClearBtn').classList.toggle('hidden', names.length === 0);
    }

    function toggleWardrobeTrial(item, category) {
      if (wardrobeTrial[category] === item.id || cosmeticsStore.getEquipped()[category] === item.id) {
        delete wardrobeTrial[category];
      } else {
        wardrobeTrial[category] = item.id;
      }
      renderWardrobe();
    }

    function clearWardrobeTrial() {
      wardrobeTrial = {};
      renderWardrobe();
      document.getElementById(`wTab-${wardrobeTab}`).focus();
    }

    function selectWardrobeTab(category) {
      wardrobeTab = category;
      document.getElementById('wardrobeCard').scrollTop = 0;
      renderWardrobe();
    }

    function renderWardrobeTabs() {
      for (const category of WARDROBE_CATEGORIES) {
        const selected = category === wardrobeTab;
        document.getElementById(`wTab-${category}`).classList.toggle('is-selected', selected);
        i18nSetAttr(`wTab-${category}`, 'aria-selected', String(selected));
        i18nSetAttr(`wTab-${category}`, 'tabindex', selected ? '0' : '-1');
        document.getElementById(`wPanel-${category}`).classList.toggle('hidden', !selected);
      }
    }

    // The title and wardrobe pictures walk on the spot. Called once per frame.
    function renderMenuScene(dt) {
      if (gameState !== 'START') return;
      const isOpen = id => !document.getElementById(id).classList.contains('hidden');
      if (!prefersReducedMotion()) menuSceneTime += dt;
      const scene = { treeFullness: 100, collectedBaubles: MENU_SCENE_BAUBLES, walkTime: menuSceneTime };
      if (isOpen('wardrobeOverlay')) {
        cosmeticsStore.withLook(wardrobeTrial, () => drawCarrierScene(document.getElementById('wardrobePreview'), scene));
      } else if (isOpen('startOverlay')) {
        drawCarrierScene(document.getElementById('startScene'), scene);
      }
    }

    function renderWardrobe() {
      renderWardrobeTabs();
      renderWardrobeTrial();
      const bank = cosmeticsStore.getBank();
      const bankEl = document.getElementById('wardrobeBank');
      if (bankEl) {
        bankEl.textContent = bank === 1
          ? tr('wardrobe.bankOne')
          : tr('wardrobe.bankMany', { bank: formatScore(bank) });
      }

      const equipped = cosmeticsStore.getEquipped();
      const renderItems = (catalog, category) => {
        for (const item of catalog) {
          const unlocked = cosmeticsStore.isUnlocked(item.id);
          const isEquipped = equipped[category] === item.id;

          if (category === wardrobeTab) drawWardrobeArt(item, category);

          const isTrying = wardrobeTrial[category] === item.id;
          const tryBtn = document.getElementById(`wTry-${item.id}`);
          tryBtn.classList.toggle('is-trying', isTrying);
          tryBtn.classList.toggle('is-worn', isEquipped);
          i18nSetAttr(tryBtn.id, 'aria-pressed', String(isTrying));
          i18nSetAttr(tryBtn.id, 'aria-label', tr('wardrobe.tryLabel', { name: getCosmeticName(item) }));
          document.getElementById(`wTryText-${item.id}`).textContent = tr(isTrying ? 'wardrobe.trying' : 'wardrobe.try');

          const name = document.getElementById(`wName-${item.id}`);
          if (name) name.textContent = getCosmeticName(item);
          const blurb = document.getElementById(`wBlurb-${item.id}`);
          if (blurb) blurb.textContent = getCosmeticBlurb(item);
          const meta = document.getElementById(`wMeta-${item.id}`);
          if (meta) {
            const rarity = getRarityName(item.rarity);
            meta.textContent = item.cost > 0 ? `${rarity} · 🔮 ${formatScore(item.cost)}` : rarity;
          }

          const card = document.getElementById(`wCard-${item.id}`);
          if (card) card.classList.toggle('is-equipped', isEquipped);

          const action = document.getElementById(`wAct-${item.id}`);
          if (!action) continue;
          for (const stateClass of ['is-locked', 'is-buyable', 'is-ready', 'is-equipped']) {
            action.classList.remove(stateClass);
          }
          if (isEquipped) {
            action.textContent = tr(category === 'companion' ? 'wardrobe.actionFollowing' : 'wardrobe.actionWorn');
            action.classList.add('is-equipped');
            action.disabled = true;
          } else if (unlocked) {
            action.textContent = tr(category === 'companion' ? 'wardrobe.actionFollow' : 'wardrobe.actionWear');
            action.classList.add('is-ready');
            action.disabled = false;
          } else if (bank >= item.cost) {
            action.textContent = tr('wardrobe.actionBuy', { cost: formatScore(item.cost) });
            action.classList.add('is-buyable');
            action.disabled = false;
          } else {
            action.textContent = tr('wardrobe.actionNeed', { count: formatScore(item.cost - bank) });
            action.classList.add('is-locked');
            action.disabled = true;
          }
        }
      };

      renderItems(Cosmetics.OUTFITS, 'outfit');
      renderItems(Cosmetics.TREES, 'tree');
      renderItems(Cosmetics.COMPANIONS, 'companion');
      renderItems([...Cosmetics.TOPPERS, Cosmetics.NO_TOPPER], 'topper');
      renderItems(Cosmetics.BAUBLE_SETS, 'baubleSet');
      renderItems(Cosmetics.COMPANION_ACCESSORIES, 'companionAccessory');
    }

    function setWardrobeMessage(text) {
      const msg = document.getElementById('wardrobeMsg');
      if (msg) msg.textContent = text || '';
    }

    function openWardrobe() {
      sfx.unlock();
      document.getElementById('startOverlay').classList.add('hidden');
      document.getElementById('wardrobeOverlay').classList.remove('hidden');
      setWardrobeMessage('');
      wardrobeTrial = {};
      wardrobeTab = 'outfit';
      document.getElementById('wardrobeCard').scrollTop = 0;
      renderWardrobe();
      document.getElementById('wardrobeTitle').focus();
    }

    function closeWardrobe() {
      document.getElementById('wardrobeOverlay').classList.add('hidden');
      document.getElementById('startOverlay').classList.remove('hidden');
      refreshWardrobeButton();
      document.getElementById('startTitle').focus();
      if (typeof window.__tinselTimberApplyPendingUpdate === 'function') {
        window.__tinselTimberApplyPendingUpdate();
      }
    }

    function handleWardrobeAction(item, category) {
      const result = cosmeticsStore.isUnlocked(item.id)
        ? cosmeticsStore.equip(item.id)
        : cosmeticsStore.buy(item.id);
      if (result.ok) {
        delete wardrobeTrial[category];
        setWardrobeMessage('');
      } else if (result.reason === 'insufficient_funds') {
        setWardrobeMessage(tr('wardrobe.msgInsufficient', { name: getCosmeticName(item) }));
      } else if (result.reason === 'unknown_item') {
        setWardrobeMessage(tr('wardrobe.msgUnknown'));
      }
      renderWardrobe();
      refreshWardrobeButton();
    }

    function wireWardrobeItem(item, category) {
      const action = document.getElementById(`wAct-${item.id}`);
      if (!action) return;
      action.addEventListener('click', () => handleWardrobeAction(item, category));
      document.getElementById(`wTry-${item.id}`).addEventListener('click', () => toggleWardrobeTrial(item, category));
    }

    const wardrobeOpenBtn = document.getElementById('wardrobeBtn');
    if (wardrobeOpenBtn) wardrobeOpenBtn.addEventListener('click', openWardrobe);
    const wardrobeCloseBtn = document.getElementById('wardrobeCloseBtn');
    if (wardrobeCloseBtn) wardrobeCloseBtn.addEventListener('click', closeWardrobe);
    // The wardrobe opens over the main menu, so its own button goes straight home.
    const wardrobeMenuBtn = document.getElementById('wardrobeMenuBtn');
    if (wardrobeMenuBtn) wardrobeMenuBtn.addEventListener('click', closeWardrobe);

    for (const [category, catalog] of Object.entries(Cosmetics.CATALOGS)) {
      for (const item of catalog) wireWardrobeItem(item, category);
    }
    wireWardrobeItem(Cosmetics.NO_TOPPER, 'topper');

    WARDROBE_CATEGORIES.forEach((category, index) => {
      const tab = document.getElementById(`wTab-${category}`);
      tab.addEventListener('click', () => selectWardrobeTab(category));
      tab.addEventListener('keydown', event => {
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        const next = WARDROBE_CATEGORIES[(index + step + WARDROBE_CATEGORIES.length) % WARDROBE_CATEGORIES.length];
        selectWardrobeTab(next);
        document.getElementById(`wTab-${next}`).focus();
      });
    });
    document.getElementById('wardrobeTrialClearBtn').addEventListener('click', clearWardrobeTrial);

    refreshWardrobeButton();
