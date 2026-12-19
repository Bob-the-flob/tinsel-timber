# Tinsel Timber

A small, single-player holiday platform game built with HTML Canvas and the Web Audio API. The page structure lives in `index.html`, styles are in `css/game.css`, and the game code is organized into ordered classic scripts under `js/` (core, world generation, events, simulation, and rendering). Reusable scoring and end-state rules live in `game-logic.js` so they can also be tested outside a browser. The page includes a small fallback for those rules so gameplay still boots if the companion script is unavailable.

The script tags in `index.html` intentionally load these files in dependency order; keep that order when changing the boot sequence. The DOM-free test harness loads those same script files.

## Orientation

The game works in landscape and portrait. In portrait, the view is drawn at a minimum logical width (`PORTRAIT_MIN_LOGICAL_WIDTH` in `js/core/setup.js`) and scaled to fit the screen, so the level remains readable on a phone. Landscape is drawn at 1:1.

## Run locally

No build step or package installation is needed. Open `index.html` in a current desktop or mobile browser, or serve this directory over HTTP (for example, `python3 -m http.server 8000`) and open `http://localhost:8000`.

The game uses Canvas 2D, `requestAnimationFrame`, and Web Audio. Audio may remain silent until the first user interaction because browsers require an interaction to start audio playback.

## Controls

- **Move:** A/D or Left/Right arrow keys.
- **Jump:** W, Up arrow, or Space; on touch devices, use the on-screen buttons. A swipe up on the game canvas also jumps.
- **Pause / resume:** P, Escape, or the pause button. Switching tabs or minimizing the window also pauses the run.
- **Sound effects:** M or the sound button.
- Choose Easy, Normal, or Hard before starting. Higher difficulty increases hazard damage; Easy reduces it.
- Collect glowing shield stars to absorb one hit each, and collect baubles within five seconds to build score-boosting streaks.
- **Five city biomes with signature mechanics:** every level stretch is one of five biomes, and their backgrounds (sky, skyline, street) blend together across the borders.

  | Biome | Signature mechanic | Atmosphere |
  | --- | --- | --- |
  | **Market Mile** | Moving crowds, market stalls (their awnings are one-way platforms) and shoppers carrying presents | Warm, lively and welcoming |
  | **Old Town Crossings** | Narrow passages, passing trams (hop onto their roofs and ride) and cobblestone streets | Traditional European Christmas |
  | **Metro Dig** | Moving construction platforms, temporary barriers and timed machinery | Chaotic urban construction |
  | **Frostbite Boulevard** | Slippery ice, snowdrifts and gusts of wind | Cold, challenging winter storm |
  | **Home Stretch** (campaign over) | Neighbours helping, festive street celebrations and a final hill | Heartwarming, celebratory finale |
- **Random street events:** roughly every 30–60 seconds the street briefly surprises you — Santa's sleigh drops golden baubles, a sudden blizzard blows you along, a dog walker's tangled leads snap at you, carollers heal you while you rest beside them, rooftops dump snow, a runaway sledge demands a well-timed jump, a delivery driver scatters presents, an escaped reindeer charges through, a snowplough leaves slowing snowbanks, and the Christmas lights doubling bauble value switch on. Each event shows a flashing warning banner and plays an audio cue first, then lasts only a few seconds. Seeded runs derive the whole event schedule from the seed, so the same seed replays the same events at the same points in the run.
- The campaign works as five sequential mini-levels — one biome each: Market Mile, Old Town Crossings, Metro Dig, Frostbite Boulevard, and Home Stretch. Reach each glowing gate and continue from the level-clear screen. Every level is procedurally generated from a fixed campaign seed and is roughly five times longer than the original release's levels.
- Choose a text seed and select **Generate Level** for a repeatable procedural route, or leave the seed blank for a random one. Seeded routes stitch together all five biomes (the four journey districts in a seeded shuffle, Home Stretch always last), each stretch at least 6,000px long with blended backgrounds at the borders. The seed is shown during play and on the results screen; the victory screen can also launch another random route.
- After the final level, a skippable homecoming scene shows the carriers getting the tree through the door, settling it in a cosy living room, hanging the baubles you collected, and switching on the lights before the existing score breakdown appears. The tree keeps its actual remaining fullness, so a near-bare tree can end up hilariously ornament-heavy.
- Each biome stretch hides 15 core baubles (75 in total) plus shield stars and cocoa stands. Collect every core bauble at 100% tree fullness for the Golden Star; optional route baubles are separate bonus-point pickups.
- Tree fullness, baubles, shields, score, and active festive timers carry between campaign levels; losing all tree fullness restarts the current run.
- Your personal-best score is saved in this browser when storage is available.
- **Wardrobe (cosmetic unlocks):** every bauble you collect is banked in a wardrobe jar when a run ends — win or lose. From the title screen, spend the jar on purely cosmetic carrier outfits (classic winter jackets, matching Christmas jumpers, Santa and elf costumes, reindeer onesies, elegant winter coats, ridiculous oversized scarves, high-visibility workwear) and tree varieties (traditional Norway spruce, Nordmann fir, blue spruce, snow-covered fir, a slightly wonky bargain tree, an extremely tall tree, a tiny but determined tree, and a luxury golden tree). The rarer the look, the higher its cost. Every skin keeps identical collision boxes and gameplay stats — they only change how the carriers and tree look — and unlocks, the equipped pair, and the jar are stored on this device.
- The route includes mandatory rests, hazards, crossings, and collectibles; the title screen summarizes these rules.

## Festive adventure systems

These systems are entirely additive: the five biomes, ten street events, original hazards, 75 core baubles, shield stars, scoring rules, wardrobe, controls, and homecoming all remain in place. Seeded generation includes the new routes, pickups, surfaces, actors, and rest spots, so a seed replays the whole layout.

### Rare festive power-ups

Pickups activate automatically on contact. Active timers appear in the top-right HUD and freeze while paused or on a level-transition overlay. Every rooftop route contains one, with a smaller number of additional street pickups.

| Pickup | Effect |
| --- | --- |
| 🧤 **Grippy Gloves** · 15s | Prevents ice and black-ice slipping and reduces damage knockback to 45%. |
| 🥾 **Winter Boots** · 15s | Increases jump velocity by 16% and improves movement through snowbanks and deep snow. |
| 🧲 **Festive Magnet** · 10s | Pulls nearby core and event baubles toward the carriers. |
| 🧣 **Woolly Scarf** · 20s | Blocks blizzard and Frostbite wind push without hiding the weather visuals. |
| 🎀 **Tree Netting** · 15s | Halves tree damage; shield stars still absorb a whole hit first. |
| 🍪 **Gingerbread Man** · instant | Restores 10% tree fullness, or awards 75 points at full fullness. |
| 🔔 **Christmas Bell** · 8s | Distracts nearby patrol and dog-walker dogs so they cannot chase or bite. |
| ⭐ **Golden Bauble** · 10s | Doubles core bauble value. It stacks with Christmas Lights for triple value. |
| 🥕 **Reindeer Carrot** · held | Waits in the HUD until a reindeer approaches, then distracts it for 3.5 seconds. |

### Optional rooftop routes

Each biome has one signed fork. **Jump near the fork to opt into its illuminated planks**; stay low to keep the original street. Route planks are intangible until that choice, so they do not alter ordinary street jumps or the existing stall, tram, scaffold, and hill platforms.

The elevated option has four small jumps, a patrolling rooftop snowball, four **200-point bonus baubles**, one power-up, and a **100-point completion bonus** for actually reaching the upper planks—arming a fork and staying on the street does not count. These route baubles are separate from the original 75 collectible ornaments: they award bonus points but do not change the wardrobe jar, HUD ornament total, or Golden Star requirement. Bonus points appear in the **Cocoa, Routes & Festive Bonus** score row.

### Rest destinations and winter street life

Where the mandatory rest happens now matters. Each location can help once per rest:

| Location | Rest bonus |
| --- | --- |
| 🪑 Park bench | Restore 3% tree fullness (50 points at full fullness). |
| 🔥 Outdoor fire | Gain 8 seconds of woolly-scarf wind protection. |
| 🏮 Streetlamp | Reveal three nearby 75-point bonus baubles for 12 seconds. |
| 🎄 Christmas tree display | Restore 5% tree fullness (75 points at full fullness). |
| ☕ Cocoa stand | The original +15% / 100-point pickup becomes +20% / 150 points when collected during a rest on the pavement. |

New local surfaces add **black ice**, **slush**, **deep snow**, **loose cobblestone bumps**, and signed **uphill/downhill** sections alongside the original ice and snowdrifts. New moving street life includes suitcase shoppers, present-carrying cyclists, pavement skiers, growing rolling snowballs, darting cats, and another duo carrying an enormous tree in the opposite direction. They use the existing difficulty and damage rules rather than introducing a combat system.

## Tests

Requires Node.js 18 or newer. Run the DOM-free rules tests with:

```sh
node --test
```

## Manual smoke-check checklist

1. Open the start screen and start a run; check that the canvas resizes with the browser window.
2. Test movement and jumping with keyboard and, on a touch device, with the on-screen controls.
3. Pause and resume with P, Escape, and the pause button; switch tabs and return to confirm the run auto-pauses.
4. Start runs at each difficulty and verify hazards remove less/more tree fullness as expected.
5. Toggle sound, complete or fail a run, and check that only the relevant end screen appears.
6. On victory, verify that the displayed score rows—including cocoa, route, and festive bonus points—sum to the final score and that a new best is saved.
7. While holding a movement key, switch away from the page and return; input should not remain stuck.
8. Generate a level with a fixed seed twice and confirm the obstacle layout repeats; leave the seed blank to verify a random seed is generated and displayed.
9. Play through a seeded route and confirm the sky, skyline and street blend smoothly into new colours at each biome border, with a floating name banner announcing each new biome.
10. In Metro Dig, ride a moving construction platform and dodge a slam press and a rolling barrier cart; in Market Mile and Old Town, jump onto a stall awning and onto a passing tram's roof (both are one-way platforms — the tram roof carries you along); in Frostbite, let a wind gust push you across an icy patch; on the Home Stretch, climb the final hill past cheering neighbours to the house.
11. Play for a couple of minutes and confirm a street-event warning banner and sound cue appear roughly every 30–60 seconds before an event starts, and that the event banner counts down while it runs.
12. Generate the same seed twice and confirm the same street events trigger in the same order at the same times; try a different seed to confirm the schedule changes.
13. Complete the final level and watch the homecoming: approach, opening door, tree manoeuvre, warm room transition, collected baubles arriving, lights switching on, flourish, then the original score breakdown. Use **Skip scene · Show results** and confirm the breakdown still appears immediately.
14. Repeat with low tree fullness and many baubles; the final tree should retain the sparse foliage, show every collected ornament, and keep the score breakdown accurate. On a PWA install, publish a changed shell and verify it checks on launch/foreground and updates at the title screen without interrupting a run.
15. Open the Wardrobe from the title screen, finish a run to bank its baubles, buy an outfit and a tree variety, equip them, and reload the page: the unlocks, equipped skins, and jar should persist on the device while hitboxes, physics, damage, and scoring stay exactly the same.
16. Collect each festive power-up and confirm its HUD timer and effect. Pause midway through a timer, verify that it freezes, and hold a carrot until an escaped reindeer approaches.
17. Approach a signed fork while staying low and confirm that the original street and platforms behave normally. Jump at the fork, traverse the lit planks, collect their bonus baubles and power-up, and confirm the +100 completion bonus without changing the 75-core-bauble total.
18. Cross black ice, slush, deep snow, cobbles, and both slope signs; meet each new street actor and verify that jumping and the existing shields/difficulty rules still work.
19. Trigger mandatory rests beside a bench, fire, lamp, tree display, and cocoa stand. Confirm that each bonus happens once per rest and that lamp-revealed baubles expire after 12 seconds.
20. Generate the same seed twice and compare the new fork positions, pickup types, surfaces, actors, and rest spots as well as the original layout and street-event schedule.

## Installable PWA / offline play

Tinsel Timber can be installed like an app and played offline after its first successful load. The PWA setup is deliberately build-free:

- `manifest.webmanifest` provides the app name, standalone window settings, theme color, and install icons.
- `service-worker.js` pre-caches the game shell and serves it offline. No version bump is needed for updates: on each launch and whenever the app returns to the foreground, the worker re-fetches every shell file, refreshes its cache if any file changed, and tells open pages to reload.
- `js/core/pwa.js` registers the worker on supported secure origins, checks for updates on launch and when the app returns to the foreground, and applies an installed update automatically at the title screen. It defers a reload during an active run so progress is not interrupted; players do not need to find or install updates manually.
- A changed shell is applied at the next safe point (the title screen), never mid-run. `updateViaCache: 'none'` avoids a stale browser-cached worker script delaying an update check.
- `manifest.webmanifest` sets `orientation: any`, so the installed app works in both landscape and portrait.
- The install button still appears when the browser offers its install prompt.
- `icons/` contains the 192px, 512px, and maskable app icons.

### Test it locally

Service workers do **not** work from a `file://` URL. Serve the project over `localhost` instead, for example:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`. To test offline behavior, load the game once, wait for the service worker to install, then use the browser's developer tools to switch the network to offline and reload. To install, use the browser's **Install app** / **Add to Home Screen** action; supported browsers also show the in-game **Install Tinsel Timber** button. On iOS, use Safari's Share menu → **Add to Home Screen**. For a public deployment, serve the site over HTTPS (GitHub Pages does this automatically for a configured site).

`node --test` includes a static PWA check for the manifest, worker shell paths, and icon dimensions.
