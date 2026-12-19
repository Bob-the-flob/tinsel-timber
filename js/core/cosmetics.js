/* Cosmetic unlocks: carrier outfits, tree varieties and companion pals bought
   with banked baubles. Purely visual — every skin keeps identical collision
   boxes, physics, damage, and scoring. The companion is flavour only: it has
   no hitbox, deals no damage and never touches the player's physics. Unlocks,
   the equipped skins, and the bauble jar live in this device's localStorage
   (with an in-memory fallback when storage is blocked). */
(function (root, factory) {
  const cosmetics = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = cosmetics;
  if (root) root.Cosmetics = cosmetics;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STORAGE_KEY = 'ttCosmeticsV1';

  // Palettes are drop-in replacements for the classic carrier styles:
  // { jacket, trim, scarf, glove, legs } per carrier (0 = rear/trunk, 1 = front/tip).
  const OUTFITS = Object.freeze([
    Object.freeze({
      id: 'classic-jacket',
      name: 'Classic Winter Jackets',
      blurb: 'The original red and blue parkas. Warm, sensible, free.',
      cost: 0,
      rarity: 'Free',
      carriers: Object.freeze([
        Object.freeze({ jacket: '#ef4444', trim: '#fde047', scarf: '#22c55e', glove: '#fde047', legs: '#1e293b' }),
        Object.freeze({ jacket: '#2563eb', trim: '#f8fafc', scarf: '#ef4444', glove: '#fb923c', legs: '#1e293b' })
      ])
    }),
    Object.freeze({
      id: 'christmas-jumper',
      name: 'Matching Christmas Jumpers',
      blurb: 'Festive knits for both carriers — the duo finally dresses alike.',
      cost: 15,
      rarity: 'Common',
      carriers: Object.freeze([
        Object.freeze({ jacket: '#b91c1c', trim: '#f8fafc', scarf: '#22c55e', glove: '#fde047', legs: '#4b5563' }),
        Object.freeze({ jacket: '#b91c1c', trim: '#f8fafc', scarf: '#22c55e', glove: '#fde047', legs: '#4b5563' })
      ])
    }),
    Object.freeze({
      id: 'oversized-scarf',
      name: 'Ridiculous Oversized Scarves',
      blurb: 'Absurdly long scarves that trail behind in the wind.',
      cost: 25,
      rarity: 'Common',
      carriers: Object.freeze([
        Object.freeze({ jacket: '#0e7490', trim: '#fef08a', scarf: '#f43f5e', glove: '#fef08a', legs: '#1e293b' }),
        Object.freeze({ jacket: '#7c3aed', trim: '#fef08a', scarf: '#22d3ee', glove: '#fef08a', legs: '#1e293b' })
      ])
    }),
    Object.freeze({
      id: 'elegant-coat',
      name: 'Elegant Winter Coats',
      blurb: 'Tailored wool coats for a sophisticated saunter.',
      cost: 40,
      rarity: 'Uncommon',
      coat: true,
      carriers: Object.freeze([
        Object.freeze({ jacket: '#374151', trim: '#e5e7eb', scarf: '#8b5cf6', glove: '#e5e7eb', legs: '#111827' }),
        Object.freeze({ jacket: '#1f2937', trim: '#e5e7eb', scarf: '#8b5cf6', glove: '#e5e7eb', legs: '#111827' })
      ])
    }),
    Object.freeze({
      id: 'elf-costume',
      name: 'Elf Costumes',
      blurb: 'Pointed caps and green tunics straight from the North Workshop.',
      cost: 60,
      rarity: 'Uncommon',
      carriers: Object.freeze([
        Object.freeze({ jacket: '#15803d', trim: '#fde047', scarf: '#dc2626', glove: '#fde047', legs: '#166534' }),
        Object.freeze({ jacket: '#16a34a', trim: '#fde047', scarf: '#dc2626', glove: '#fde047', legs: '#166534' })
      ])
    }),
    Object.freeze({
      id: 'hiviz-outfit',
      name: 'High-Vis Construction Outfits',
      blurb: 'Site-ready hi-vis jackets for the Metro Dig crew.',
      cost: 75,
      rarity: 'Rare',
      carriers: Object.freeze([
        Object.freeze({ jacket: '#bef264', trim: '#fb923c', scarf: '#e2e8f0', glove: '#fb923c', legs: '#374151' }),
        Object.freeze({ jacket: '#a3e635', trim: '#fb923c', scarf: '#e2e8f0', glove: '#fb923c', legs: '#374151' })
      ])
    }),
    Object.freeze({
      id: 'reindeer-onesie',
      name: 'Reindeer Onesies',
      blurb: 'Fuzzy onesies with antlers. Rudolph approved.',
      cost: 95,
      rarity: 'Rare',
      carriers: Object.freeze([
        Object.freeze({ jacket: '#92400e', trim: '#fef3c7', scarf: '#ef4444', glove: '#fef3c7', legs: '#78350f' }),
        Object.freeze({ jacket: '#b45309', trim: '#fef3c7', scarf: '#ef4444', glove: '#fef3c7', legs: '#78350f' })
      ])
    }),
    Object.freeze({
      id: 'santa-costume',
      name: 'Santa Costumes',
      blurb: 'The full red suit — white fur, black belt, big cheer.',
      cost: 120,
      rarity: 'Epic',
      carriers: Object.freeze([
        Object.freeze({ jacket: '#dc2626', trim: '#f8fafc', scarf: '#f8fafc', glove: '#f8fafc', legs: '#1f2937' }),
        Object.freeze({ jacket: '#ef4444', trim: '#f8fafc', scarf: '#f8fafc', glove: '#f8fafc', legs: '#1f2937' })
      ])
    })
  ]);

  // Tree skins only change canvas art: four foliage tiers, trunk colour, and
  // optional shape flags. Nothing here touches hitboxes or gameplay stats.
  const TREES = Object.freeze([
    Object.freeze({
      id: 'norway-spruce',
      name: 'Traditional Norway Spruce',
      blurb: 'The traditional market spruce. A classic for a reason.',
      cost: 0,
      rarity: 'Free',
      render: Object.freeze({
        foliage: Object.freeze(['#14532d', '#15803d', '#16a34a', '#22c55e']),
        trunk: '#78350f',
        size: 1
      })
    }),
    Object.freeze({
      id: 'wonky-bargain',
      name: 'Slightly Wonky Bargain Tree',
      blurb: 'Cheap, cheerful, and a bit lopsided — but it is trying its best.',
      cost: 10,
      rarity: 'Common',
      render: Object.freeze({
        foliage: Object.freeze(['#4d7c0f', '#65a30d', '#84cc16', '#a3e635']),
        trunk: '#78350f',
        size: 1,
        wonk: true
      })
    }),
    Object.freeze({
      id: 'nordmann-fir',
      name: 'Nordmann Fir',
      blurb: 'Dense, glossy needles that barely drop — the fancy market pick.',
      cost: 25,
      rarity: 'Common',
      render: Object.freeze({
        foliage: Object.freeze(['#0c3b26', '#115e39', '#15803d', '#16a34a']),
        trunk: '#78350f',
        size: 1.05
      })
    }),
    Object.freeze({
      id: 'blue-spruce',
      name: 'Blue Spruce',
      blurb: 'Silvery blue-green needles that glitter in the winter sun.',
      cost: 35,
      rarity: 'Uncommon',
      render: Object.freeze({
        foliage: Object.freeze(['#144e5a', '#1c6a7d', '#3790a8', '#7cc4d6']),
        trunk: '#6b4423',
        size: 1
      })
    }),
    Object.freeze({
      id: 'snow-fir',
      name: 'Snow-Covered Fir',
      blurb: 'Still dusted with snow — like it just left the forest.',
      cost: 50,
      rarity: 'Uncommon',
      render: Object.freeze({
        foliage: Object.freeze(['#14532d', '#15803d', '#16a34a', '#22c55e']),
        trunk: '#78350f',
        size: 1,
        snow: true
      })
    }),
    Object.freeze({
      id: 'tiny-determined',
      name: 'Tiny but Determined Christmas Tree',
      blurb: 'Small tree, enormous festive spirit.',
      cost: 65,
      rarity: 'Rare',
      render: Object.freeze({
        foliage: Object.freeze(['#15803d', '#16a34a', '#22c55e', '#4ade80']),
        trunk: '#78350f',
        size: 0.62
      })
    }),
    Object.freeze({
      id: 'tall-tree',
      name: 'Extremely Tall Tree',
      blurb: 'Extremely tall. It barely fits through the door.',
      cost: 80,
      rarity: 'Rare',
      render: Object.freeze({
        foliage: Object.freeze(['#14532d', '#15803d', '#16a34a', '#22c55e']),
        trunk: '#78350f',
        size: 1.04,
        tall: true
      })
    }),
    Object.freeze({
      id: 'golden-luxury',
      name: 'Luxury Golden Christmas Tree',
      blurb: 'Ostentatious, sparkling, and proud of it.',
      cost: 120,
      rarity: 'Epic',
      render: Object.freeze({
        foliage: Object.freeze(['#92400e', '#b45309', '#d97706', '#f59e0b']),
        trunk: '#854d0e',
        size: 1,
        gold: true
      })
    })
  ]);

  // Companion pals: a small creature that trots along behind the carriers.
  // Purely cosmetic — the follower has no hitbox, deals no damage, collects
  // nothing and never alters the player's physics, scoring or seeded layout.
  // `render` only drives canvas art: species picks the silhouette (ears, tail,
  // gait), the colours paint it, and `size` scales the drawing.
  const COMPANIONS = Object.freeze([
    Object.freeze({
      id: 'border-collie',
      name: 'Black & White Dog',
      blurb: 'A fluffy black dog with wide, perked ears, a white chest and paws, and a feathery tail.',
      cost: 0,
      rarity: 'Free',
      render: Object.freeze({
        species: 'dog',
        fluffy: true,
        whitePaws: true,
        body: '#1f2937',
        belly: '#f8fafc',
        ear: '#111827',
        tail: '#1f2937',
        accent: '#64748b',
        size: 1
      })
    }),
    Object.freeze({
      id: 'ginger-cat',
      name: 'Ginger Cat',
      blurb: 'A smug ginger cat who follows at her own pace — mostly.',
      cost: 15,
      rarity: 'Common',
      render: Object.freeze({
        species: 'cat',
        body: '#f59e0b',
        belly: '#fef3c7',
        ear: '#b45309',
        tail: '#f59e0b',
        accent: '#22c55e',
        size: 0.85
      })
    }),
    Object.freeze({
      id: 'snow-rabbit',
      name: 'Snow Rabbit',
      blurb: 'A fluffy white rabbit who hops along in the snow.',
      cost: 25,
      rarity: 'Common',
      render: Object.freeze({
        species: 'rabbit',
        body: '#f8fafc',
        belly: '#e2e8f0',
        ear: '#f9a8d4',
        tail: '#ffffff',
        accent: '#38bdf8',
        size: 0.9
      })
    }),
    Object.freeze({
      id: 'dachshund',
      name: 'Dachshund',
      blurb: 'A long, low sausage dog with very determined little legs.',
      cost: 40,
      rarity: 'Uncommon',
      render: Object.freeze({
        species: 'dog',
        long: true,
        body: '#92400e',
        belly: '#fde68a',
        ear: '#78350f',
        tail: '#92400e',
        accent: '#2563eb',
        size: 0.8
      })
    }),
    Object.freeze({
      id: 'penguin-pal',
      name: 'Penguin Pal',
      blurb: 'A waddling penguin chick who keeps up with surprising enthusiasm.',
      cost: 55,
      rarity: 'Uncommon',
      render: Object.freeze({
        species: 'penguin',
        body: '#1e293b',
        belly: '#f8fafc',
        ear: '#1e293b',
        tail: '#1e293b',
        accent: '#f59e0b',
        size: 0.95
      })
    }),
    Object.freeze({
      id: 'reindeer-calf',
      name: 'Reindeer Calf',
      blurb: 'A baby reindeer with tiny antlers and a very shiny nose.',
      cost: 75,
      rarity: 'Rare',
      render: Object.freeze({
        species: 'reindeer',
        body: '#b45309',
        belly: '#fef3c7',
        ear: '#92400e',
        tail: '#92400e',
        accent: '#ef4444',
        size: 1.05
      })
    }),
    Object.freeze({
      id: 'red-fox',
      name: 'Red Fox',
      blurb: 'A sly red fox with a magnificent brush of a tail.',
      cost: 90,
      rarity: 'Rare',
      render: Object.freeze({
        species: 'fox',
        body: '#ea580c',
        belly: '#fff7ed',
        ear: '#7c2d12',
        tail: '#ea580c',
        accent: '#f8fafc',
        size: 1
      })
    }),
    Object.freeze({
      id: 'golden-retriever',
      name: 'Golden Retriever',
      blurb: 'The goodest golden boy. Carries nothing, judges no one.',
      cost: 120,
      rarity: 'Epic',
      render: Object.freeze({
        species: 'dog',
        body: '#d97706',
        belly: '#fef3c7',
        ear: '#b45309',
        tail: '#fbbf24',
        accent: '#dc2626',
        size: 1.1
      })
    })
  ]);

  const DEFAULT_OUTFIT_ID = 'classic-jacket';
  const DEFAULT_TREE_ID = 'norway-spruce';
  const DEFAULT_COMPANION_ID = 'border-collie';

  function getOutfit(id) {
    return OUTFITS.find(item => item.id === id) || null;
  }

  function getTree(id) {
    return TREES.find(item => item.id === id) || null;
  }

  function getCompanion(id) {
    return COMPANIONS.find(item => item.id === id) || null;
  }

  function getCost(id) {
    const outfit = getOutfit(id);
    if (outfit) return outfit.cost;
    const tree = getTree(id);
    if (tree) return tree.cost;
    const companion = getCompanion(id);
    return companion ? companion.cost : null;
  }

  function sanitizeState(raw) {
    const state = {
      bank: 0,
      unlocked: [DEFAULT_OUTFIT_ID, DEFAULT_TREE_ID, DEFAULT_COMPANION_ID],
      outfit: DEFAULT_OUTFIT_ID,
      tree: DEFAULT_TREE_ID,
      companion: DEFAULT_COMPANION_ID
    };
    if (!raw || typeof raw !== 'object') return state;

    const bank = Math.floor(Number(raw.bank));
    if (Number.isFinite(bank) && bank > 0) state.bank = bank;

    const unlocked = Array.isArray(raw.unlocked) ? raw.unlocked : [];
    for (const id of unlocked) {
      if ((getOutfit(id) || getTree(id) || getCompanion(id)) && !state.unlocked.includes(id)) {
        state.unlocked.push(id);
      }
    }
    if (getOutfit(raw.outfit) && state.unlocked.includes(raw.outfit)) state.outfit = raw.outfit;
    if (getTree(raw.tree) && state.unlocked.includes(raw.tree)) state.tree = raw.tree;
    // Saves from before companions existed have no `companion` field; the
    // default black & white dog above is their companion.
    if (getCompanion(raw.companion) && state.unlocked.includes(raw.companion)) state.companion = raw.companion;
    return state;
  }

  function createStore(storage) {
    let memoryOnly = false;
    let memCache = null;

    function readRaw() {
      if (memoryOnly) return memCache;
      try {
        if (!storage) return null;
        return storage.getItem(STORAGE_KEY);
      } catch (error) {
        memoryOnly = true;
        return null;
      }
    }

    function writeRaw(serialized) {
      if (memoryOnly) {
        memCache = serialized;
        return;
      }
      try {
        if (!storage) throw new Error('no storage');
        storage.setItem(STORAGE_KEY, serialized);
      } catch (error) {
        memoryOnly = true;
        memCache = serialized;
      }
    }

    let state;
    const initial = readRaw();
    if (initial === null || initial === undefined) {
      state = sanitizeState(null);
    } else {
      try {
        state = sanitizeState(JSON.parse(initial));
      } catch (error) {
        state = sanitizeState(null);
      }
    }

    function persist() {
      writeRaw(JSON.stringify({
        bank: state.bank,
        unlocked: state.unlocked,
        outfit: state.outfit,
        tree: state.tree,
        companion: state.companion
      }));
    }

    function isUnlocked(id) {
      return state.unlocked.includes(id);
    }

    function getBank() {
      return state.bank;
    }

    function getUnlocked() {
      return state.unlocked.slice();
    }

    function getEquipped() {
      return { outfit: state.outfit, tree: state.tree, companion: state.companion };
    }

    function credit(amount) {
      const n = Math.floor(Number(amount));
      if (!Number.isFinite(n) || n <= 0) return state.bank;
      state.bank += n;
      persist();
      return state.bank;
    }

    function buy(id) {
      const cost = getCost(id);
      if (cost === null) return { ok: false, reason: 'unknown_item' };
      if (isUnlocked(id)) return { ok: false, reason: 'already_unlocked' };
      if (state.bank < cost) return { ok: false, reason: 'insufficient_funds' };
      state.bank -= cost;
      state.unlocked.push(id);
      if (getOutfit(id)) state.outfit = id;
      else if (getTree(id)) state.tree = id;
      else state.companion = id;
      persist();
      return { ok: true, bank: state.bank };
    }

    function equip(id) {
      if (!getOutfit(id) && !getTree(id) && !getCompanion(id)) return { ok: false, reason: 'unknown_item' };
      if (!isUnlocked(id)) return { ok: false, reason: 'not_unlocked' };
      if (getOutfit(id)) state.outfit = id;
      else if (getTree(id)) state.tree = id;
      else state.companion = id;
      persist();
      return { ok: true };
    }

    return {
      getBank,
      getUnlocked,
      getEquipped,
      isUnlocked,
      credit,
      buy,
      equip
    };
  }

  return {
    STORAGE_KEY, OUTFITS, TREES, COMPANIONS,
    DEFAULT_OUTFIT_ID, DEFAULT_TREE_ID, DEFAULT_COMPANION_ID,
    getOutfit, getTree, getCompanion, getCost, createStore
  };
});

// Browser singleton (also visible to the DOM-free test harness). Node tests can
// build their own stores with Cosmetics.createStore(fakeStorage).
var cosmeticsStore = (function () {
  try {
    if (typeof window !== 'undefined') return Cosmetics.createStore(window.localStorage);
  } catch (error) {
    // Storage access can throw in privacy modes; fall back to memory-only.
  }
  return Cosmetics.createStore(undefined);
})();

// Resolved at call time so the game's render code can query the equipped skins.
function getCarrierStyle(index) {
  const equipped = cosmeticsStore.getEquipped().outfit;
  const outfit = Cosmetics.getOutfit(equipped) || Cosmetics.OUTFITS[0];
  return outfit.carriers[index === 1 ? 1 : 0];
}

function getTreeSkin() {
  const equipped = cosmeticsStore.getEquipped().tree;
  return Cosmetics.getTree(equipped) || Cosmetics.TREES[0];
}

function getCompanionSkin() {
  const equipped = cosmeticsStore.getEquipped().companion;
  return Cosmetics.getCompanion(equipped) || Cosmetics.COMPANIONS[0];
}
