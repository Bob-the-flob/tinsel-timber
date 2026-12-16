# Tinsel Timber

A small, single-player holiday platform game built with HTML Canvas and the Web Audio API. The game is implemented in `index.html`; reusable scoring and end-state rules live in `game-logic.js` so they can also be tested outside a browser. The page includes a small fallback for those rules so gameplay still boots if the companion script is unavailable.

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
- **Random street events:** roughly every 30–60 seconds the street briefly surprises you — Santa's sleigh drops golden baubles, a sudden blizzard blows you along, a dog walker's tangled leads snap at you, carollers heal you while you rest beside them, rooftops dump snow, a runaway sledge demands a well-timed jump, a delivery driver scatters presents, an escaped reindeer charges through, a snowplough leaves slowing snowbanks, and the Christmas lights doubling bauble value switch on. Each event shows a flashing warning banner and plays an audio cue first, then lasts only a few seconds. Seeded runs derive the whole event schedule from the seed, so the same seed replays the same events at the same points in the run.
- The campaign has five sequential levels: Market Mile, Old Town Crossings, Metro Dig, Frostbite Boulevard, and Home Stretch. Reach each glowing gate and continue from the level-clear screen.
- Choose a text seed and select **Generate Level** for a repeatable procedural route, or leave the seed blank for a random one. The seed is shown during play and on the results screen; the victory screen can also launch another random route.
- Tree fullness, baubles, shields, and score carry between campaign levels; losing all tree fullness restarts the current run.
- Your personal-best score is saved in this browser when storage is available.
- The route includes mandatory rests, hazards, crossings, and collectibles; the title screen summarizes these rules.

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
6. On victory, verify that the displayed score rows—including cocoa bonus points—sum to the final score and that a new best is saved.
7. While holding a movement key, switch away from the page and return; input should not remain stuck.
8. Generate a level with a fixed seed twice and confirm the obstacle layout repeats; leave the seed blank to verify a random seed is generated and displayed.
9. Play for a couple of minutes and confirm a street-event warning banner and sound cue appear roughly every 30–60 seconds before an event starts, and that the event banner counts down while it runs.
10. Generate the same seed twice and confirm the same street events trigger in the same order at the same times; try a different seed to confirm the schedule changes.
