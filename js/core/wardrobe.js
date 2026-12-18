// 13. WARDROBE — COSMETIC UNLOCKS PAID FOR WITH BANKED BAUBLES
    // ----------------------------------------------------------------------------
    // Title-screen shop for purely visual carrier outfits and tree varieties.
    // Buying or equipping never changes physics, hitboxes, damage, or scoring;
    // unlocks and the equipped pair persist in this device's localStorage.

    function refreshWardrobeButton() {
      const btn = document.getElementById('wardrobeBtn');
      if (btn) btn.textContent = `🧥 Wardrobe · 🔮 ${cosmeticsStore.getBank()}`;
    }

    function renderWardrobe() {
      const bank = cosmeticsStore.getBank();
      const bankEl = document.getElementById('wardrobeBank');
      if (bankEl) {
        bankEl.textContent = bank === 1
          ? '🔮 1 bauble in your jar'
          : `🔮 ${bank} baubles in your jar`;
      }

      const renderItems = (catalog) => {
        for (const item of catalog) {
          const unlocked = cosmeticsStore.isUnlocked(item.id);
          const equipped = cosmeticsStore.getEquipped();
          const category = Cosmetics.getOutfit(item.id) ? 'outfit' : 'tree';
          const isEquipped = equipped[category] === item.id;

          const swatch = document.getElementById(`wSwatch-${item.id}`);
          if (swatch) {
            const colors = category === 'outfit'
              ? [item.carriers[0].jacket, item.carriers[0].trim]
              : [item.render.foliage[3], item.render.foliage[0]];
            swatch.style.background = `linear-gradient(135deg, ${colors[0]} 0%, ${colors[0]} 50%, ${colors[1]} 50%, ${colors[1]} 100%)`;
          }

          const name = document.getElementById(`wName-${item.id}`);
          if (name) name.textContent = item.name;
          const blurb = document.getElementById(`wBlurb-${item.id}`);
          if (blurb) blurb.textContent = item.blurb;
          const meta = document.getElementById(`wMeta-${item.id}`);
          if (meta) {
            meta.textContent = item.cost > 0 ? `${item.rarity} · 🔮 ${item.cost}` : item.rarity;
          }

          const card = document.getElementById(`wCard-${item.id}`);
          if (card) card.classList.toggle('is-equipped', isEquipped);

          const action = document.getElementById(`wAct-${item.id}`);
          if (!action) continue;
          for (const stateClass of ['is-locked', 'is-buyable', 'is-ready', 'is-equipped']) {
            action.classList.remove(stateClass);
          }
          if (isEquipped) {
            action.textContent = '✓ Worn';
            action.classList.add('is-equipped');
            action.disabled = true;
          } else if (unlocked) {
            action.textContent = 'Wear';
            action.classList.add('is-ready');
            action.disabled = false;
          } else if (bank >= item.cost) {
            action.textContent = `Buy · 🔮 ${item.cost}`;
            action.classList.add('is-buyable');
            action.disabled = false;
          } else {
            action.textContent = `Need 🔮 ${item.cost - bank} more`;
            action.classList.add('is-locked');
            action.disabled = true;
          }
        }
      };

      renderItems(Cosmetics.OUTFITS);
      renderItems(Cosmetics.TREES);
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
    }

    function handleWardrobeAction(item) {
      const result = cosmeticsStore.isUnlocked(item.id)
        ? cosmeticsStore.equip(item.id)
        : cosmeticsStore.buy(item.id);
      if (result.ok) {
        setWardrobeMessage('');
      } else if (result.reason === 'insufficient_funds') {
        setWardrobeMessage(`Not enough baubles for ${item.name} — collect more on your next run!`);
      } else if (result.reason === 'unknown_item') {
        setWardrobeMessage('That cosmetic could not be found.');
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

    for (const item of Cosmetics.OUTFITS) wireWardrobeItem(item);
    for (const item of Cosmetics.TREES) wireWardrobeItem(item);

    refreshWardrobeButton();
