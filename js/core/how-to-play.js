// 15. HOW TO PLAY — the full rules, one tap from the title and pause screens.
    // ----------------------------------------------------------------------------
    // The words live in i18n.js. The pictures are painted with the same functions
    // that draw the game, so a hazard here looks exactly like the one on the street.
    const HOW_TO_ICON_GROUND = 88; // street level inside the 128×104 icon

    // Each painter draws around x = 0 with the street at y = 0; `scale` shrinks the
    // larger set pieces to fit.
    const HOW_TO_ICONS = Object.freeze({
      rest: {
        paint: c => drawPlayerAndTree(c, {
          ...player,
          w: PLAYER_WIDTH,
          h: PLAYER_HEIGHT,
          x: -PLAYER_WIDTH / 2,
          y: -PLAYER_HEIGHT,
          facing: 1,
          onGround: true,
          isResting: true,
          restTimer: REST_DURATION,
          walkCycle: 0,
          treeFullness: 100,
          invulnTimer: 0,
          shieldCharges: 0,
          candyCaneFlickTimer: 0
        })
      },
      crossing: {
        scale: 0.52,
        paint: c => drawRoadCrossing25D(c, { x: -92, w: 200, timer: 0, greenDuration: 1 }, 0)
      },
      trench: {
        paint: c => {
          c.fillStyle = '#090d16';
          c.fillRect(-26, -4, 52, 30);
          drawConstructionBarrier(c, -56, 0);
          drawConstructionBarrier(c, 30, 0);
        }
      },
      dog: {
        scale: 1.25,
        paint: c => {
          drawDog(c, { x: -44, w: 36, h: 24, dir: 1, state: 'CHASE', barkTimer: 0 }, 0);
          drawPedestrian(c, { x: 14, h: 52, step: 0, coat: '#475569', scarf: '#f43f5e', carrying: 'present' }, 0);
        }
      },
      tram: {
        scale: 0.42,
        paint: c => drawTram(c, { x: -125, w: 250, h: 96, dir: 1 }, 0)
      },
      machinery: {
        scale: 0.95,
        paint: c => drawBarrierCart(c, { x: -37, minX: 0 }, 0)
      },
      ice: {
        paint: c => {
          drawSnowdrift(c, { x: -62, w: 74 }, 0);
          c.fillStyle = '#7dd3fc';
          c.fillRect(16, -4, 46, 9);
          c.fillStyle = '#e0f2fe';
          c.fillRect(22, -3, 34, 3);
        }
      },
      bauble: {
        paint: c => {
          drawBauble(c, -34, -30, 14, BAUBLE_COLORS[0]);
          drawBauble(c, 0, -48, 14, BAUBLE_COLORS[1]);
          drawBauble(c, 34, -30, 14, BAUBLE_COLORS[2]);
        }
      },
      cocoa: {
        scale: 0.85,
        paint: c => drawCocoaStand(c, { x: -32, used: false }, 0)
      },
      shield: { scale: 1.6, paint: c => drawShieldPickup(c, 0, -26, 16) },
      cane: { paint: c => drawCandyCane(c, 0, -38, 1.7) },
      gate: { scale: 0.52, paint: c => drawLevelGate(c, 0, 0, LEVELS[0], 0) },
      event: { scale: 0.95, paint: c => drawSantaSleigh(c, { x: 4, y: -34 }) },
      wardrobe: {
        scale: 1.4,
        paint: c => drawCompanion(c, { x: 0, y: 0, dir: 1, step: 1, time: 0, moving: false }, getCompanionSkin().render)
      },
      seeds: { scale: 0.34, paint: c => drawDestinationHouse(c, -110, 0) }
    });

    function renderHowToPlayIcons() {
      for (const id of Object.keys(HOW_TO_ICONS)) {
        const icon = document.getElementById(`howToIcon-${id}`);
        const c = icon && icon.getContext('2d');
        if (!c) continue;
        const { paint, scale = 1 } = HOW_TO_ICONS[id];
        c.clearRect(0, 0, icon.width, icon.height);
        c.save();
        c.scale(2, 2); // the bitmap is drawn at 2× for sharp edges
        c.fillStyle = '#cbd5e1';
        c.fillRect(0, HOW_TO_ICON_GROUND, icon.width / 2, 16);
        c.translate(icon.width / 4, HOW_TO_ICON_GROUND);
        c.scale(scale, scale);
        paint(c);
        c.restore();
      }
    }

    let howToPlayOpenerId = 'howToPlayBtn';

    function isHowToPlayOpen() {
      return !document.getElementById('howToPlayOverlay').classList.contains('hidden');
    }

    // Like Settings, the panel sits on top of whichever screen opened it.
    function openHowToPlay(openerId) {
      sfx.unlock();
      howToPlayOpenerId = openerId;
      renderHowToPlayIcons();
      const overlay = document.getElementById('howToPlayOverlay');
      overlay.classList.remove('hidden');
      document.getElementById('howToPlayCard').scrollTop = 0;
      document.getElementById('howToPlayTitle').focus();
    }

    function closeHowToPlay() {
      document.getElementById('howToPlayOverlay').classList.add('hidden');
      document.getElementById(howToPlayOpenerId).focus();
    }

    for (const openerId of ['howToPlayBtn', 'pauseHowToPlayBtn']) {
      document.getElementById(openerId).addEventListener('click', () => openHowToPlay(openerId));
    }
    document.getElementById('howToPlayCloseBtn').addEventListener('click', closeHowToPlay);
