// 13. WARDROBE — COSMETIC UNLOCKS PAID FOR WITH BANKED BAUBLES
    // ----------------------------------------------------------------------------
    // Title-screen shop for purely visual carrier outfits, tree varieties and
    // companion pals. Buying or equipping never changes physics, hitboxes,
    // damage or scoring; unlocks and the equipped looks persist on this device.

    function refreshWardrobeButton() {
      const btn = document.getElementById('wardrobeBtn');
      if (btn) btn.textContent = tr('start.wardrobeBtn', { bank: formatScore(cosmeticsStore.getBank()) });
    }

    function renderWardrobe() {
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

          const swatch = document.getElementById(`wSwatch-${item.id}`);
          if (swatch) {
            if (category === 'companion' || category === 'baubleSet') {
              const preview = swatch.getContext('2d');
              if (preview) {
                preview.clearRect(0, 0, swatch.width, swatch.height);
                if (category === 'companion') {
                  drawCompanion(preview, { x: swatch.width / 2, y: swatch.height - 5, dir: 1, step: 1, time: 0, moving: false }, item.render);
                } else {
                  drawBauble(
                    preview,
                    swatch.width / 2,
                    swatch.height / 2 + 3,
                    17,
                    BAUBLE_COLORS[0],
                    item.render
                  );
                }
              }
            } else {
              const palette = category === 'outfit'
                ? [item.carriers[0].jacket, item.carriers[0].trim]
                : category === 'tree'
                  ? [item.render.foliage[3], item.render.foliage[0]]
                  : category === 'topper'
                    ? item.render === 'none'
                      ? ['#475569', '#94a3b8']
                      : ['#fde047', item.render === 'cone' ? '#f97316' : '#ef4444']
                    : ['#16a34a', item.render === 'jumper' ? '#ef4444' : '#fde047'];
              swatch.style.background = `linear-gradient(135deg, ${palette[0]} 0%, ${palette[0]} 50%, ${palette[1]} 50%, ${palette[1]} 100%)`;
            }
          }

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

    function handleWardrobeAction(item) {
      const result = cosmeticsStore.isUnlocked(item.id)
        ? cosmeticsStore.equip(item.id)
        : cosmeticsStore.buy(item.id);
      if (result.ok) {
        setWardrobeMessage('');
      } else if (result.reason === 'insufficient_funds') {
        setWardrobeMessage(tr('wardrobe.msgInsufficient', { name: getCosmeticName(item) }));
      } else if (result.reason === 'unknown_item') {
        setWardrobeMessage(tr('wardrobe.msgUnknown'));
      }
      renderWardrobe();
      refreshWardrobeButton();
    }

    function wireWardrobeItem(item) {
      const action = document.getElementById(`wAct-${item.id}`);
      if (!action) return;
      action.addEventListener('click', () => handleWardrobeAction(item));
    }

    const wardrobeOpenBtn = document.getElementById('wardrobeBtn');
    if (wardrobeOpenBtn) wardrobeOpenBtn.addEventListener('click', openWardrobe);
    const wardrobeCloseBtn = document.getElementById('wardrobeCloseBtn');
    if (wardrobeCloseBtn) wardrobeCloseBtn.addEventListener('click', closeWardrobe);
    // The wardrobe opens over the main menu, so its own button goes straight home.
    const wardrobeMenuBtn = document.getElementById('wardrobeMenuBtn');
    if (wardrobeMenuBtn) wardrobeMenuBtn.addEventListener('click', closeWardrobe);

    for (const catalog of Object.values(Cosmetics.CATALOGS)) {
      for (const item of catalog) wireWardrobeItem(item);
    }
    wireWardrobeItem(Cosmetics.NO_TOPPER);

    refreshWardrobeButton();
