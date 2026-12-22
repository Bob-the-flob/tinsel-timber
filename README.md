# Tinsel Timber

A small, single-player holiday platform game built with HTML Canvas and the Web Audio API. The page structure lives in `index.html`, styles are in `css/game.css`, and the game code is organized into ordered classic scripts under `js/` (core, world generation, events, simulation, and rendering). Reusable scoring and end-state rules live in `game-logic.js` so they can also be tested outside a browser. The page includes a small fallback for those rules so gameplay still boots if the standalone rules script is unavailable.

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
- **Sound and music:** M or the sound button mutes both the sound effects and the music. Open **⚙️ Settings** from the main menu or the pause screen for three volume sliders — main volume, sound effects and music — saved on the device.
- Choose Easy, Normal, Hard, or Nightmare before starting. Higher difficulty increases hazard damage; Easy reduces it. **Nightmare** deals 1.6× hazard damage (Hard is 1.35×) and places half as many cocoa stands (2 instead of 4 per biome stretch) and shield stars (3 instead of 6, plus the one-off finale-hill shield) — so recovery is scarcer and mistakes are harder to absorb, without relying on damage numbers alone. Easy, Normal, and Hard placement is unchanged, and bauble counts (15 per stretch, 75 total) are the same on every difficulty so Nightmare stays equally rewarding. Because tree fullness and shields carry between campaign levels, Nightmare scarcity compounds over a full run. For a given seed and difficulty the cocoa/shield spots are a deterministic subset of the baseline layout, so seeded and daily routes replay identically.
- Collect candy cane hooks for extra midair jumps: each jump consumes one hook, and hooks stack without a limit. Each biome has 2–3 hooks (1–2 on Nightmare); unused hooks carry between campaign levels.
- Collect glowing shield stars to absorb one hit each, and collect baubles within five seconds to build score-boosting streaks.
- **Five city biomes with signature mechanics:** every level stretch is one of five biomes, and their backgrounds (sky, skyline, street) blend together across the borders.

  | Biome | Signature mechanic | Atmosphere |
  | --- | --- | --- |
  | **Market Mile** | Moving crowds, market stalls (their awnings are one-way platforms) and shoppers carrying presents | Warm, lively and welcoming |
  | **Old Town Crossings** | Narrow passages, passing trams (hop onto their roofs and ride) and cobblestone streets | Traditional European Christmas |
  | **Metro Dig** | Moving construction platforms, temporary barriers and timed machinery | Chaotic urban construction |
  | **Frostbite Boulevard** | Slippery ice, snowdrifts and gusts of wind | Cold, challenging winter storm |
  | **Home Stretch** (campaign over) | Neighbours helping, festive street celebrations and a final hill | Heartwarming, celebratory finale |
- **Adaptive music:** every track is procedural Web Audio (no audio files). The title screen has its own music-box theme, each biome plays its own soundtrack (Market Mile's bouncy stroll, Old Town's cobblestone waltz, Metro Dig's punchy construction beat, Frostbite's icy chimes and wind, and the Home Stretch celebration), the homecoming finale plays the glowing end-sequence theme, and the results screen plays a jaunty ornament tally. Approaching a biome border crossfades the music: the current track slowly fades out while the next one fades in across the same blend zone where the backgrounds blend. Pausing lowers the music, and game over fades it out. The music lives in `js/core/music.js`.
- **Random street events:** roughly every 30–60 seconds the street briefly surprises you — Santa's sleigh drops golden baubles, a sudden blizzard blows you along, a dog walker's tangled leads snap at you, carollers heal you while you rest beside them, rooftops dump snow, a runaway sledge demands a well-timed jump, a delivery driver scatters presents, an escaped reindeer charges through, a snowplough leaves slowing snowbanks, and the Christmas lights doubling bauble value switch on. Each event shows a flashing warning banner and plays an audio cue first, then lasts only a few seconds. Seeded runs derive the whole event schedule from the seed, so the same seed replays the same events at the same points in the run.
- The campaign works as five sequential mini-levels — one biome each: Market Mile, Old Town Crossings, Metro Dig, Frostbite Boulevard, and Home Stretch. Reach each glowing gate and continue from the level-clear screen. Every level is procedurally generated from a fixed campaign seed and is roughly five times longer than the original release's levels.
- **Daily challenge:** the title screen's **📅 Daily Challenge** button plays one shared route per UTC day — the seed is the date (for example `20/12/2026`), so every player gets the same layout, baubles and street events until the 00:00 UTC reset shown under the button. The date is captured when the run starts, so a run that crosses midnight still counts for the day it began. Your first clear each day adds a modest 10-bauble bonus to the wardrobe jar — there is no exclusive reward, and the same route can be replayed as often as you like once the bonus is claimed. Completion is tracked on this device (offline included), and the shared text and score image label the run as *Seed: 20/12/2026 daily challenge*.
- Choose a text seed and select **Generate Level** for a repeatable procedural route, or leave the seed blank for a random one. Seeded routes stitch together all five biomes (the four journey districts in a seeded shuffle, Home Stretch always last), each stretch at least 6,000px long with blended backgrounds at the borders. The seed is shown during play and on the results screen; the victory screen can also launch another random route.
- After the final level, a skippable homecoming scene shows the carriers (and their companion) getting the tree through the door, settling it in a cosy living room, hanging the baubles you collected, and switching on the lights before the existing score breakdown appears. The tree keeps its actual remaining fullness, so a near-bare tree can end up hilariously ornament-heavy.
- Each biome stretch hides 15 baubles (75 in total) plus shield stars and cocoa stands. Collect every bauble at 100% tree fullness for the Golden Star.
- Tree fullness, baubles, shields, and score carry between campaign levels; losing all tree fullness restarts the current run.
- Your personal-best score is saved in this browser when storage is available.
- **Wardrobe (cosmetic unlocks):** every bauble you collect is banked in a wardrobe jar when a run ends — win or lose. From the title screen, spend the jar on purely cosmetic carrier outfits, tree varieties, companion pals, tree toppers, bauble sets, and companion accessories, with **eight choices in every category**, plus a free **No Tree Topper** option. Silly unlocks (including the traffic-cone topper) sit inside those existing cosmetic slots rather than a novelty category. The rarer the look, the higher its cost. Unlocks, all equipped slots, and the jar are stored on this device; older saves keep their existing looks and gain sensible free defaults for the new slots. Earning the Golden Star turns the equipped topper gold on the results and homecoming trees; if no topper is equipped, a golden star is added instead.
- **Resting banter & breath puffs:** during the mandatory 1.5s rest the carriers occasionally trade a quip that reacts to the moment — a badly stripped tree (“It’s… very airy now.”), the biome you're in (Metro Dig holes, the Home Stretch hill, Frostbite ice…), or a Traffic Warden closing in (“Act casual.”). There are 50 such contextual lines, in English and French in `js/core/i18n.js`, picked with the same seeded rest RNG as the animations so seeded runs replay the same dialogue. Both carriers and your pal puff tiny white breath clouds while resting, and again on hard landings — purely cosmetic, with no effect on timing, physics, or scoring.
- **Warm lit windows that notice you passing:** a few apartment windows in the skyline hold tiny, quiet stories — someone wrapping presents at a table (sheet smoothed, flaps folded, tape pressed on, finished gift slid onto the stack, then a new colour next loop), a cat on the sill that grooms and slow-blinks until you pass beneath and then sits up tracking you with pricked ears and a flicking tail, curtains that part as someone rises to watch you go by, a kid who pops up from below the sill, waves at your tree and bounces as you pass underneath, someone who rubs a patch in the frost, finger-draws a heart above it and waves to you through the gap (Frostbite Boulevard only), a dog who thumps its tail on the sill until it spots you, then barks without a sound and jumps up with its paws on the glass, someone decorating their own tree who turns round, sees yours and points it out to a friend, a couple slow-dancing until one twirls under the other's raised arm as you pass, and a baker who fetches a steaming tray from the oven and proudly holds a gingerbread figure up to the glass. They are densest in Frostbite Boulevard (where the panes are frosty at the corners) and sparsest in Metro Dig, are never the same twice in a row, are placed by a seeded stream so the same seed replays the same windows, and are pure background life: no hitboxes, no collectibles, no popups, and nothing the simulation ever reads or changes.
- **Companion pals:** you start with a black and white dog who trots along behind the carriers and follows their turns and jumps. Spend banked baubles on a ginger cat, snow rabbit, dachshund, penguin chick, baby reindeer, red fox, or golden retriever; buying a pal equips it, and you can swap between unlocked pals in the Wardrobe. Your pal appears in the homecoming and score image too. Companions have **no hitboxes or gameplay effects**: they don't interact with hazards (including hostile dogs), collect baubles, alter movement, damage the tree, or affect scoring or seeded layouts.
- **Language switch:** the title screen has a **🇫🇷 Français / 🇬🇧 English** button that translates the menu, wardrobe, pause, level-clear, game-over and victory screens along with the in-game HUD, signs and event banners. The choice is remembered on this device, and the button also appears on the pause, wardrobe and victory screens so it can be changed without leaving a run. Gameplay, physics, scoring and seeded level layouts are identical in both languages, and biome/seed names stay as they are so a seed still means the same route everywhere.
- **Back to main menu:** the pause, level-clear, game-over and victory screens (including the homecoming finale and its results, plus the wardrobe) each have a **⌂ Back to Main Menu** button, so there is always a way home without starting another run.
- The route includes mandatory rests, hazards, crossings, and collectibles; the title screen summarizes these rules.

## Tests

Requires Node.js 18 or newer. Run the DOM-free rules tests with:

```sh
node --test
```

## Manual smoke-check checklist

1. Open the start screen and start a run; check that the canvas resizes with the browser window.
1. Start the daily challenge: the run's seed should be today's UTC date, the title screen should show it with the 00:00 UTC reset hint, and finishing it should add exactly one 10-bauble bonus to the jar for the day.
2. Test movement and jumping with keyboard and, on a touch device, with the on-screen controls.
3. Pause and resume with P, Escape, and the pause button; switch tabs and return to confirm the run auto-pauses.
4. Start runs at each difficulty and verify hazards remove less/more tree fullness as expected. On Nightmare, also verify hazards remove 1.6× base damage, only 2 cocoa stands and 3 shield stars appear per biome stretch (plus the finale-hill shield), baubles still total 75, and the same seed replays the same Nightmare layout.
5. Toggle sound, complete or fail a run, and check that only the relevant end screen appears.
6. Switch the menu to French and step through the menu, a paused run, the wardrobe, a level-clear screen and both end screens; every label, HUD line, sign and event banner should read French, and switching back should restore English. Reload afterwards to confirm the choice persisted.
7. From each of the pause, level-clear, game-over and victory screens, use **Back to Main Menu** and confirm the title screen returns with no leftover overlay or animation.
8. On victory, verify that the displayed score rows—including cocoa bonus points—sum to the final score and that a new best is saved.
9. While holding a movement key, switch away from the page and return; input should not remain stuck.
10. Generate a level with a fixed seed twice and confirm the obstacle layout repeats; leave the seed blank to verify a random seed is generated and displayed.
11. Play through a seeded route and confirm the sky, skyline and street blend smoothly into new colours at each biome border, with a floating name banner announcing each new biome.
12. In Metro Dig, ride a moving construction platform and dodge a slam press and a rolling barrier cart; in Market Mile and Old Town, jump onto a stall awning and onto a passing tram's roof (both are one-way platforms — the tram roof carries you along); in Frostbite, let a wind gust push you across an icy patch; on the Home Stretch, climb the final hill past cheering neighbours to the house.
13. Play for a couple of minutes and confirm a street-event warning banner and sound cue appear roughly every 30–60 seconds before an event starts, and that the event banner counts down while it runs.
14. Generate the same seed twice and confirm the same street events trigger in the same order at the same times; try a different seed to confirm the schedule changes.
15. Complete the final level and watch the homecoming: approach, opening door, tree manoeuvre, warm room transition, collected baubles arriving, lights switching on, flourish, then the original score breakdown. Use **Skip scene · Show results** and confirm the breakdown still appears immediately.
16. Repeat with low tree fullness and many baubles; the final tree should retain the sparse foliage, show every collected ornament, and keep the score breakdown accurate. On a PWA install, publish a changed shell and verify it checks on launch/foreground and updates at the title screen without interrupting a run.
17. Open the Wardrobe from the title screen, finish a run to bank its baubles, buy an outfit, a tree variety, a companion, a tree topper, a bauble set and a companion accessory, equip them, and reload the page: every unlock/equipped slot and the jar should persist on the device. Confirm toppers/baubles/accessories appear on the carried tree, homecoming tree, companion and share image while hitboxes, physics, damage, and scoring stay exactly the same.
18. With the default black and white dog, walk left and right, jump onto a platform, pause and resume, and restart: the small pal should trot behind the carriers, hop after them, freeze on pause, and reappear at the start after a restart. Buy a different pal, swap back, switch the Wardrobe to French, and complete a run: check the new pal appears in the finale and share card, without acting like a hostile dog or collecting anything.
19. Listen to the music: the title theme plays on the menu; a run starts the Market Mile track; walking towards each biome border should fade the old track out and the new one in over the blend zone; pause ducks the music and resume brings it back; M mutes it; the homecoming plays the end-sequence theme and the results screen the score theme.
20. Rest several times (every 10s) at high and low tree fullness, in Metro Dig and on the Home Stretch, and with a Traffic Warden nearby: the speech bubbles should sometimes react to the situation, both carriers and the pal should puff little white breath clouds during the rest, and a hard landing from a height should puff again while a small hop lands quietly. Switch to French and confirm the contextual lines translate while the same seed replays the same lines.
21. Open **⚙️ Settings** from the main menu, then from the pause screen: both should show the same three sliders (main volume, sound effects, music). Drag each one and confirm it changes only its own channel, survives a reload, and that Escape closes the panel first (without resuming a paused run). The top-right corner should keep only the mute button next to the pause button.
22. Walk a route and watch the skyline's warm windows: a wrapper should fold and tape a present, slide it aside and start the next; a cat should sit on its sill, turn its head to follow you past, then groom again once you are gone; curtains should part and a watcher rise as you approach, then fall closed behind you; a kid should pop up and wave at the tree as you pass underneath; a hand should clear a patch in a frosty pane, draw a heart, then show a face and wave (in Frostbite only); a dog should thump its tail, then bark and jump up at the glass, and drop back down once you have passed; someone decorating a tree should turn to you, then point you out to a friend, first with one arm and then with the other as you go by, and return to the tree afterwards; a dancing couple should sway, then twirl as you pass; and a baker should bring out a tray and hold a gingerbread figure up to you. Stop under a window and check that its scene keeps moving. Frostbite windows should be frosty and noticeably more frequent than in Metro Dig, and neighbouring windows should never show the same scene. Confirm none of them can be landed on, collected or triggered — they are scenery only — and that the same seed shows the same windows in the same homes.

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
