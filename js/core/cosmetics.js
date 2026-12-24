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
    }),
    Object.freeze({
      id: 'aurora-parkas',
      name: 'Aurora Borealis Parkas',
      blurb: 'Northern lights stitched into the fabric — they shimmer when you walk.',
      cost: 145,
      rarity: 'Legendary',
      carriers: Object.freeze([
        Object.freeze({ jacket: '#312e81', trim: '#5eead4', scarf: '#a78bfa', glove: '#5eead4', legs: '#1e1b4b' }),
        Object.freeze({ jacket: '#4c1d95', trim: '#67e8f9', scarf: '#34d399', glove: '#67e8f9', legs: '#1e1b4b' })
      ])
    }),
    Object.freeze({
      id: 'nutcracker-uniform',
      name: 'Nutcracker Uniforms',
      blurb: 'Brass buttons and white braid for the tree’s honor guard.',
      cost: 175,
      rarity: 'Legendary',
      coat: true,
      carriers: Object.freeze([
        Object.freeze({ jacket: '#b91c1c', trim: '#fde047', scarf: '#f8fafc', glove: '#fde047', legs: '#1e293b' }),
        Object.freeze({ jacket: '#dc2626', trim: '#f8fafc', scarf: '#fde047', glove: '#f8fafc', legs: '#111827' })
      ])
    }),
    Object.freeze({
      id: 'tinsel-disco-suit',
      name: 'Tinsel Disco Suits',
      blurb: 'Every step catches the light. Neighbours have filed complaints.',
      cost: 210,
      rarity: 'Legendary',
      carriers: Object.freeze([
        Object.freeze({ jacket: '#d97706', trim: '#f0abfc', scarf: '#22d3ee', glove: '#f0abfc', legs: '#3b0764' }),
        Object.freeze({ jacket: '#f59e0b', trim: '#e879f9', scarf: '#818cf8', glove: '#e879f9', legs: '#3b0764' })
      ])
    }),
    Object.freeze({
      id: 'inflatable-snowman',
      name: 'Inflatable Snowman Suits',
      blurb: 'They only stay inflated going downhill. Do not ask about the zipper.',
      cost: 250,
      rarity: 'Legendary',
      carriers: Object.freeze([
        Object.freeze({ jacket: '#f8fafc', trim: '#fb923c', scarf: '#dc2626', glove: '#f97316', legs: '#1e293b' }),
        Object.freeze({ jacket: '#f1f5f9', trim: '#fdba74', scarf: '#ef4444', glove: '#f97316', legs: '#1e293b' })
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
    }),
    Object.freeze({
      id: 'glacier-ice-tree',
      name: 'Glacier Ice Sculpture Tree',
      blurb: 'Carved from a single block of lake ice — melting is part of the charm.',
      cost: 145,
      rarity: 'Legendary',
      render: Object.freeze({
        foliage: Object.freeze(['#164e63', '#0e7490', '#22d3ee', '#a5f3fc']),
        trunk: '#64748b',
        size: 1,
        ice: true
      })
    }),
    Object.freeze({
      id: 'fiber-optic-tree',
      name: 'Fiber-Optic Magic Tree',
      blurb: 'Thousands of tiny lights, one very smug extension cord.',
      cost: 175,
      rarity: 'Legendary',
      render: Object.freeze({
        foliage: Object.freeze(['#022c22', '#064e3b', '#115e59', '#14b8a6']),
        trunk: '#78350f',
        size: 1,
        lights: true
      })
    }),
    Object.freeze({
      id: 'aurora-spruce',
      name: 'Aurora Spruce',
      blurb: 'Needles that ripple green and violet under the winter sky.',
      cost: 210,
      rarity: 'Legendary',
      render: Object.freeze({
        foliage: Object.freeze(['#1e1b4b', '#6d28d9', '#0f766e', '#5eead4']),
        trunk: '#78350f',
        size: 1,
        aurora: true
      })
    }),
    Object.freeze({
      id: 'cardboard-tree',
      name: 'Cardboard Cutout Tree',
      blurb: 'Two-dimensional from the side, 100% festive from the front. Some assembly required.',
      cost: 250,
      rarity: 'Legendary',
      render: Object.freeze({
        foliage: Object.freeze(['#14532d', '#166534', '#15803d', '#22c55e']),
        trunk: '#a16207',
        size: 1,
        cardboard: true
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
      blurb: 'A loyal black and white dog who trots along behind you, tail wagging.',
      cost: 0,
      rarity: 'Free',
      render: Object.freeze({
        species: 'dog',
        whitePaws: true,
        body: '#1f2937',
        belly: '#f8fafc',
        ear: '#111827',
        tail: '#1f2937',
        accent: '#ef4444',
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
    }),
    Object.freeze({
      id: 'arctic-fox',
      name: 'Arctic Fox Cub',
      blurb: 'Snow-white and entirely too pleased with herself.',
      cost: 145,
      rarity: 'Legendary',
      render: Object.freeze({
        species: 'fox',
        whitePaws: true,
        body: '#f8fafc',
        belly: '#e2e8f0',
        ear: '#cbd5e1',
        tail: '#ffffff',
        accent: '#38bdf8',
        size: 0.95
      })
    }),
    Object.freeze({
      id: 'snowy-owl',
      name: 'Snowy Owl',
      blurb: 'Silent, judgmental, and an excellent navigator.',
      cost: 180,
      rarity: 'Legendary',
      render: Object.freeze({
        species: 'owl',
        body: '#e2e8f0',
        belly: '#f8fafc',
        ear: '#94a3b8',
        tail: '#cbd5e1',
        accent: '#f59e0b',
        size: 0.95
      })
    }),
    Object.freeze({
      id: 'polar-bear',
      name: 'Polar Bear Cub',
      blurb: 'Big paws, bigger heart, surprisingly fast on ice.',
      cost: 215,
      rarity: 'Legendary',
      render: Object.freeze({
        species: 'bear',
        body: '#f8fafc',
        belly: '#e2e8f0',
        ear: '#cbd5e1',
        tail: '#e2e8f0',
        accent: '#0f172a',
        size: 1.05
      })
    }),
    Object.freeze({
      id: 'sock-puppet',
      name: 'Sock Puppet',
      blurb: 'A loyal sock puppet who is absolutely certain she is a real dog. Her name is Margaret.',
      cost: 255,
      rarity: 'Legendary',
      render: Object.freeze({
        species: 'sock',
        long: true,
        body: '#e2e8f0',
        belly: '#f8fafc',
        ear: '#f472b6',
        tail: '#cbd5e1',
        accent: '#dc2626',
        size: 1
      })
    })
  ]);

  // Journey-wide extras are independent slots. Silly unlocks live inside the
  // relevant slot rather than creating a separate novelty category.
  const TOPPERS = Object.freeze([
    { id: 'plain-star', name: 'Crooked Paper Star', blurb: 'Hand-folded, slightly lopsided, and full of charm.', cost: 0, rarity: 'Free', render: 'paper-star' },
    { id: 'knitted-angel', name: 'Knitted Angel', blurb: 'A soft little guardian stitched by hand.', cost: 25, rarity: 'Common', render: 'angel' },
    { id: 'santa-hat-topper', name: 'Santa Hat', blurb: 'A jaunty red hat perched on the very tip.', cost: 40, rarity: 'Uncommon', render: 'santa-hat' },
    { id: 'oversized-bow', name: 'Spectacularly Oversized Bow', blurb: 'More ribbon than tree. Exactly right.', cost: 65, rarity: 'Rare', render: 'bow' },
    { id: 'traffic-cone', name: 'Traffic Cone', blurb: 'Metro Dig says this is absolutely not an approved topper.', cost: 90, rarity: 'Epic', render: 'cone' },
    { id: 'candy-cane-topper', name: 'Candy Cane', blurb: 'A peppermint-striped hook for the topmost branch.', cost: 115, rarity: 'Epic', render: 'candy-cane' },
    { id: 'snowflake-topper', name: 'Silver Snowflake', blurb: 'A delicate frost-kissed snowflake catches the light.', cost: 140, rarity: 'Epic', render: 'snowflake' },
    { id: 'lantern-topper', name: 'Little Christmas Lantern', blurb: 'A warm glowing lantern to guide the way home.', cost: 170, rarity: 'Epic', render: 'lantern' },
    { id: 'snow-globe-topper', name: 'Glowing Snow Globe', blurb: 'A whole blizzard in a bauble — do not shake the tree.', cost: 195, rarity: 'Legendary', render: 'snow-globe' },
    { id: 'ice-crown-topper', name: 'Crown of Ice', blurb: 'Fit for the monarch of the street.', cost: 230, rarity: 'Legendary', render: 'ice-crown' },
    { id: 'starburst-topper', name: 'Starburst Firework', blurb: 'Frozen mid-explosion at the exact moment of maximum joy.', cost: 270, rarity: 'Legendary', render: 'starburst' },
    { id: 'trophy-topper', name: '“Best Tree” Trophy', blurb: 'First place, every year, self-awarded.', cost: 310, rarity: 'Legendary', render: 'trophy' }
  ].map(Object.freeze));
  // This free, non-catalog choice lets players deliberately leave the tip bare.
  // Keeping it outside TOPPERS preserves the unlockable toppers and old saves.
  const NO_TOPPER_ID = 'no-topper';
  const NO_TOPPER = Object.freeze({
    id: NO_TOPPER_ID,
    name: 'No Tree Topper',
    blurb: 'Let the natural tip of the tree shine on its own.',
    cost: 0,
    rarity: 'Free',
    render: 'none'
  });
  const BAUBLE_SETS = Object.freeze([
    { id: 'classic-baubles', name: 'Mismatched Vintage Baubles', blurb: 'A charming jumble from the attic box.', cost: 0, rarity: 'Free', render: 'vintage' },
    { id: 'gingerbread-set', name: 'Gingerbread Ornaments', blurb: 'Tiny iced treats (strictly decorative).', cost: 25, rarity: 'Common', render: 'gingerbread' },
    { id: 'folk-set', name: 'Wooden Folk Ornaments', blurb: 'Painted wooden stars and tiny folk shapes.', cost: 40, rarity: 'Uncommon', render: 'wood' },
    { id: 'bell-set', name: 'Tiny Jingly Bells', blurb: 'Little golden bells for every branch.', cost: 55, rarity: 'Uncommon', render: 'bells' },
    { id: 'paper-set', name: 'Handmade Paper Decorations', blurb: 'Folded, cut, and lovingly mismatched.', cost: 70, rarity: 'Rare', render: 'paper' },
    { id: 'candy-set', name: 'Peppermint Swirls', blurb: 'Red and white peppermint decorations for a sweet tree.', cost: 85, rarity: 'Rare', render: 'candy' },
    { id: 'snowflake-set', name: 'Frosted Snowflakes', blurb: 'Tiny white snowflakes sparkle among the branches.', cost: 110, rarity: 'Epic', render: 'snowflakes' },
    { id: 'star-set', name: 'Golden Star Ornaments', blurb: 'A constellation of little gold stars for every branch.', cost: 140, rarity: 'Epic', render: 'stars' },
    { id: 'crystal-set', name: 'Cut Crystal Pendants', blurb: 'Faceted glass drops that scatter rainbows on the snow.', cost: 165, rarity: 'Legendary', render: 'crystal' },
    { id: 'acorn-set', name: 'Acorn Cap Ornaments', blurb: 'For the tree that remembers being a forest.', cost: 195, rarity: 'Legendary', render: 'acorn' },
    { id: 'pinecone-set', name: 'Pinecone Baubles', blurb: 'Cones from the very tree these ornaments came from. Recursive.', cost: 235, rarity: 'Legendary', render: 'pinecone' },
    { id: 'rubber-duck-set', name: 'Rubber Duck Ornaments', blurb: 'Nobody remembers putting them there. Nobody will admit to it.', cost: 275, rarity: 'Legendary', render: 'duck' }
  ].map(Object.freeze));
  const COMPANION_ACCESSORIES = Object.freeze([
    { id: 'no-accessory', name: 'Just Their Lovely Self', blurb: 'The original look, as nature intended.', cost: 0, rarity: 'Free', render: 'none' },
    { id: 'pal-scarf', name: 'Tiny Festive Scarf', blurb: 'A cosy little scarf for the whole journey.', cost: 20, rarity: 'Common', render: 'scarf' },
    { id: 'jingly-collar', name: 'Jingly Collar', blurb: 'A bright collar with one tiny golden bell.', cost: 35, rarity: 'Uncommon', render: 'collar' },
    { id: 'pal-bow', name: 'Festive Bow', blurb: 'A jaunty bow that suits every kind of pal.', cost: 50, rarity: 'Rare', render: 'bow' },
    { id: 'pal-jumper', name: 'Companion-Sized Christmas Jumper', blurb: 'A tiny knit with a very silly snowflake.', cost: 80, rarity: 'Epic', render: 'jumper' },
    { id: 'pal-earmuffs', name: 'Fluffy Earmuffs', blurb: 'Soft earmuffs keep little ears warm on the winter walk.', cost: 95, rarity: 'Epic', render: 'earmuffs' },
    { id: 'pal-antlers', name: 'Tiny Reindeer Antlers', blurb: 'A festive pair of antlers, even for the most unlikely reindeer.', cost: 120, rarity: 'Epic', render: 'antlers' },
    { id: 'pal-cape', name: 'Heroic Winter Cape', blurb: 'A little cape for a very brave travelling companion.', cost: 150, rarity: 'Epic', render: 'cape' },
    { id: 'pal-crown', name: 'Tiny Golden Crown', blurb: 'They know they’re royalty. They’ve always known.', cost: 180, rarity: 'Legendary', render: 'crown' },
    { id: 'pal-garland', name: 'Fairy-Light Garland', blurb: 'A twinkling string that never quite stays untangled.', cost: 215, rarity: 'Legendary', render: 'garland' },
    { id: 'pal-wings', name: 'Angel Wings', blurb: 'Small wings, enormous aspirations.', cost: 260, rarity: 'Legendary', render: 'wings' },
    { id: 'pal-monocle', name: 'Distinguished Monocle', blurb: 'One does not simply trot without a monocle. He insists.', cost: 305, rarity: 'Legendary', render: 'monocle' }
  ].map(Object.freeze));

  const DEFAULT_OUTFIT_ID = 'classic-jacket';
  const DEFAULT_TREE_ID = 'norway-spruce';
  const DEFAULT_COMPANION_ID = 'border-collie';
  const DEFAULT_TOPPER_ID = 'plain-star';
  const DEFAULT_BAUBLE_SET_ID = 'classic-baubles';
  const DEFAULT_COMPANION_ACCESSORY_ID = 'no-accessory';
  const CATALOGS = Object.freeze({ outfit: OUTFITS, tree: TREES, companion: COMPANIONS, topper: TOPPERS, baubleSet: BAUBLE_SETS, companionAccessory: COMPANION_ACCESSORIES });
  const DEFAULTS = Object.freeze({ outfit: DEFAULT_OUTFIT_ID, tree: DEFAULT_TREE_ID, companion: DEFAULT_COMPANION_ID, topper: DEFAULT_TOPPER_ID, baubleSet: DEFAULT_BAUBLE_SET_ID, companionAccessory: DEFAULT_COMPANION_ACCESSORY_ID });

  function getIn(catalog, id) { return catalog.find(item => item.id === id) || null; }
  function getOutfit(id) { return getIn(OUTFITS, id); }
  function getTree(id) { return getIn(TREES, id); }
  function getCompanion(id) { return getIn(COMPANIONS, id); }
  function getTopper(id) { return id === NO_TOPPER_ID ? NO_TOPPER : getIn(TOPPERS, id); }
  function getBaubleSet(id) { return getIn(BAUBLE_SETS, id); }
  function getCompanionAccessory(id) { return getIn(COMPANION_ACCESSORIES, id); }
  function findCatalogItem(id) {
    if (id === NO_TOPPER_ID) return NO_TOPPER;
    return Object.values(CATALOGS).find(catalog => catalog.some(item => item.id === id))?.find(item => item.id === id) || null;
  }
  function getCost(id) { const item = findCatalogItem(id); return item ? item.cost : null; }
  function categoryFor(id) {
    if (id === NO_TOPPER_ID) return 'topper';
    return Object.keys(CATALOGS).find(category => CATALOGS[category].some(item => item.id === id)) || null;
  }

  function sanitizeState(raw) {
    const state = {
      bank: 0,
      unlocked: Object.values(DEFAULTS),
      outfit: DEFAULT_OUTFIT_ID,
      tree: DEFAULT_TREE_ID,
      companion: DEFAULT_COMPANION_ID,
      topper: DEFAULT_TOPPER_ID,
      baubleSet: DEFAULT_BAUBLE_SET_ID,
      companionAccessory: DEFAULT_COMPANION_ACCESSORY_ID
    };
    if (!raw || typeof raw !== 'object') return state;

    const bank = Math.floor(Number(raw.bank));
    if (Number.isFinite(bank) && bank > 0) state.bank = bank;

    const unlocked = Array.isArray(raw.unlocked) ? raw.unlocked : [];
    for (const id of unlocked) {
      if (id !== NO_TOPPER_ID && findCatalogItem(id) && !state.unlocked.includes(id)) {
        state.unlocked.push(id);
      }
    }
    if (getOutfit(raw.outfit) && state.unlocked.includes(raw.outfit)) state.outfit = raw.outfit;
    if (getTree(raw.tree) && state.unlocked.includes(raw.tree)) state.tree = raw.tree;
    // Saves from before companions existed have no `companion` field; the
    // default black & white dog above is their companion.
    if (getCompanion(raw.companion) && state.unlocked.includes(raw.companion)) state.companion = raw.companion;
    for (const category of ['topper', 'baubleSet', 'companionAccessory']) {
      const candidate = raw[category];
      const freeEmptyTopper = category === 'topper' && candidate === NO_TOPPER_ID;
      if (categoryFor(candidate) === category && (state.unlocked.includes(candidate) || freeEmptyTopper)) {
        state[category] = candidate;
      }
    }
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

    let look = null;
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
        companion: state.companion,
        topper: state.topper,
        baubleSet: state.baubleSet,
        companionAccessory: state.companionAccessory
      }));
    }

    function isUnlocked(id) {
      return id === NO_TOPPER_ID || state.unlocked.includes(id);
    }

    function getBank() {
      return state.bank;
    }

    function getUnlocked() {
      return state.unlocked.slice();
    }

    // What to draw: the equipped look, plus anything being tried on (see withLook).
    function getEquipped() {
      return Object.assign({ outfit: state.outfit, tree: state.tree, companion: state.companion, topper: state.topper, baubleSet: state.baubleSet, companionAccessory: state.companionAccessory }, look);
    }

    // Runs `paint` as if the given items were equipped. Nothing is bought, equipped
    // or saved, and the real look is back as soon as it returns.
    function withLook(overrides, paint) {
      const previous = look;
      look = Object.assign({}, previous, overrides);
      try {
        return paint();
      } finally {
        look = previous;
      }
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
      state[categoryFor(id)] = id;
      persist();
      return { ok: true, bank: state.bank };
    }

    function equip(id) {
      const category = categoryFor(id);
      if (!category) return { ok: false, reason: 'unknown_item' };
      if (!isUnlocked(id)) return { ok: false, reason: 'not_unlocked' };
      state[category] = id;
      persist();
      return { ok: true };
    }

    return {
      getBank,
      getUnlocked,
      getEquipped,
      withLook,
      isUnlocked,
      credit,
      buy,
      equip
    };
  }

  return {
    STORAGE_KEY, OUTFITS, TREES, COMPANIONS, TOPPERS, BAUBLE_SETS, COMPANION_ACCESSORIES,
    NO_TOPPER_ID, NO_TOPPER, CATALOGS, DEFAULTS, DEFAULT_OUTFIT_ID, DEFAULT_TREE_ID, DEFAULT_COMPANION_ID,
    getOutfit, getTree, getCompanion, getTopper, getBaubleSet, getCompanionAccessory, getCost, createStore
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

function getTreeTopperSkin() {
  const equipped = cosmeticsStore.getEquipped().topper;
  // Null and the legacy `none` alias are also accepted for older/external saves.
  if (equipped === null || equipped === 'none') return null;
  return Cosmetics.getTopper(equipped) || Cosmetics.TOPPERS[0];
}

function getBaubleSetSkin() {
  return Cosmetics.getBaubleSet(cosmeticsStore.getEquipped().baubleSet) || Cosmetics.BAUBLE_SETS[0];
}

function getCompanionAccessorySkin() {
  return Cosmetics.getCompanionAccessory(cosmeticsStore.getEquipped().companionAccessory) || Cosmetics.COMPANION_ACCESSORIES[0];
}
