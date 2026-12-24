// 1B. LANGUAGE / INTERNATIONALISATION (English ⇄ French)
// ----------------------------------------------------------------------------
// The game ships in English and French. The choice is stored on this device
// (localStorage with an in-memory fallback) and defaults to the browser
// language when it is French, otherwise English. Static menu text is applied
// from the dictionary below; dynamic and canvas text goes through tr() at
// the call site so a language switch takes effect immediately, even mid-run
// (the next frame re-draws the HUD in the new language). Gameplay rules,
// physics, scoring and seeded generation never depend on language: biome,
// event and cosmetic ids stay English internally and are only translated
// for display.
const I18N_STORAGE_KEY = 'ttLanguage';
const I18N_SUPPORTED = Object.freeze(['en', 'fr']);

const I18N_STRINGS = Object.freeze({
  en: Object.freeze({
    'document.title': 'Tinsel Timber — Holiday Platformer',
    'canvas.ariaLabel': 'Tinsel Timber game. Use A and D or the arrow keys to move, W, Up, or Space to jump, and M to toggle sound. On touchscreens, use the on-screen controls or swipe up to jump.',
    'canvas.instructions': 'Carry the tree to the house while avoiding hazards and collecting baubles. Every ten seconds, the carriers rest for one and a half seconds. Avoid jumping in crosswalks; wait for pedestrian green lights. Shield stars block one hit each. Candy canes stack and each grants one extra jump in midair. Collecting baubles within five seconds builds a score streak. Every thirty to sixty seconds an unusual street event — from Santa\'s sleigh to a sudden blizzard — briefly changes the rules; watch for the warning banner. Five city biomes each bring their own hazards: market crowds, passing trams, timed machinery, icy gusts and a final hill. Seeded runs replay the same events.',
    'pauseBtn': '⏸ Pause',
    'pauseBtn.ariaLabel': 'Pause game (P)',
    'mute.on': '🔊 SFX: ON',
    'mute.off': '🔇 SFX: OFF',
    'settings.btn': '⚙️ Settings',
    'settings.title': 'SETTINGS',
    'settings.hint': 'Your choices are saved on this device.',
    'settings.mainVolume': '🔊 Main volume',
    'settings.sfxVolume': '💥 Sound effects',
    'settings.musicVolume': '🎵 Music',
    'settings.sound': 'Sound',
    'settings.mute': '🔇 Mute everything',
    'settings.game': 'Game',
    'settings.reduceShake': '📳 Reduce screen shake',
    'settings.hideCampaign': '🏁 Hide the campaign',
    'settings.hideCampaignHint': 'Finished with it? This removes the campaign from the title screen and puts random levels first.',
    'settings.language': '🌍 Language',
    'settings.closeBtn': '✓ Done',
    'touch.left': 'Move Left',
    'touch.right': 'Move Right',
    'touch.jump': 'Jump',
    'start.title': 'TINSEL TIMBER',
    'start.subtitle': 'Carry your Christmas tree home through five snowy city levels.',
    'start.subtitleNoCampaign': 'Carry your Christmas tree home through the snowy city.',
    'start.goalTree': '🎄 Get the tree home before it loses all its needles.',
    'start.goalRest': '😮‍💨 You must rest every 10 seconds, so don’t get caught mid-jump.',
    'start.goalCross': '🚦 Cross on green, and never jump on a crossing.',
    'howTo.btn': '❓ How to Play',
    'howTo.title': 'HOW TO PLAY',
    'howTo.controls': '🎮 Controls',
    'howTo.dangers': '⚠️ Dangers',
    'howTo.pickups': '🔮 Pickups',
    'howTo.extras': '✨ Extras',
    'howTo.closeBtn': '✓ Got it',
    'tutorial.move': '← → to move. Home is to the right!',
    'tutorial.move.touch': 'Hold ▶ to move towards home',
    'tutorial.jump': 'Space to jump over the pit',
    'tutorial.jump.touch': 'Tap ▲ to jump over the pit',
    'tutorial.rest': 'Rest coming: get on solid ground!',
    'tutorial.crossing': 'Wait for green, then walk. Don’t jump!',
    'tutorial.cane': 'Candy cane! Jump again in mid-air to use it',
    'tutorial.hit': 'Tree at 0% = run over. Cocoa stands restore it',
    'tutorial.hit.helpless': 'Tree at 0% = run over. Nothing restores it in Midnight mode',
    'start.bestScores': 'Best scores: {list}',
    'start.best.campaign': 'Campaign {score}',
    'start.best.daily': 'Daily {score}',
    'start.best.seeded': 'Seeded {score}',
    'start.best.remix': 'Remix {score}',
    'start.bestNone': 'Finish a run to set your first best score.',
    'difficulty.label': 'Challenge',
    'difficulty.easy': 'Noon — gentler damage',
    'difficulty.normal': 'Afternoon — balanced',
    'difficulty.hard': 'Dusk — more damage',
    'difficulty.nightmare': 'Nightfall — 1.6× damage, half the cocoa & shields',
    'difficulty.helpless': 'Midnight — no help, Dusk damage, 2× if you finish',
    'start.startBtn': '▶ Start 5-Level Campaign',
    'start.remixBtn': '🔀 Remix Campaign',
    'start.featsBtn': '🏅 Feats · {done}/{total}',
    'start.wardrobeBtn': '🧥 Wardrobe · 🔮 {bank}',
    'start.installBtn': '⬇ Install Tinsel Timber',
    'language.toFrench': '🇫🇷 Français',
    'language.toEnglish': '🇬🇧 English',
    'language.ariaToFrench': 'Switch language to French',
    'language.ariaToEnglish': 'Switch language to English',
    'start.seededLabel': 'Or generate a new seeded level',
    'start.seededLabelFeatured': 'Play a random or seeded level',
    'start.seedPlaceholder': 'Enter a seed, or leave blank for random',
    'start.dailyBtn': '📅 Daily Challenge · {date}',
    'start.dailyBtnDone': '✅ Daily Challenge · {date} done',
    'start.dailyHint': '📅 Daily Challenge: one shared route and special effect per UTC day, changing at 00:00 UTC. First clear of the day adds {bonus} baubles to the wardrobe jar — no exclusive rewards.',
    'start.generateBtn': '🎲 Generate Level',
    'start.seedHint': 'The same seed always gives the same route and street events.',
    'wardrobe.title': 'WARDROBE',
    'wardrobe.bankOne': '🔮 1 bauble in your jar',
    'wardrobe.bankMany': '🔮 {bank} baubles in your jar',
    'wardrobe.hint': 'Baubles go in your jar whenever a run ends, even if you lose or quit. Everything here is just for looks and never changes how the game plays. Saved on this device.',
    'wardrobe.outfitsTitle': '🧥 Carrier Outfits',
    'wardrobe.treesTitle': '🎄 Tree Varieties',
    'wardrobe.companionsTitle': '🐾 Companion Pals',
    'wardrobe.topperTitle': '🌟 Tree Toppers',
    'wardrobe.baubleSetTitle': '🔔 Bauble Sets',
    'wardrobe.companionAccessoryTitle': '🎀 Companion Accessories',
    'wardrobe.companionsHint': 'A little friend trots along behind you. No hitbox, no bonuses — just company.',
    'wardrobe.doneBtn': '✓ Done',
    'wardrobe.actionWorn': '✓ Worn',
    'wardrobe.actionWear': 'Wear',
    'wardrobe.actionFollowing': '✓ Following',
    'wardrobe.actionFollow': 'Follow me',
    'wardrobe.actionBuy': 'Buy · 🔮 {cost}',
    'wardrobe.actionNeed': 'Need 🔮 {count} more',
    'wardrobe.try': 'Try it',
    'wardrobe.trying': '✓ Trying',
    'wardrobe.tryLabel': 'Try {name}',
    'wardrobe.tryHint': 'Tap a picture to try it on before you buy.',
    'wardrobe.tryingList': 'Trying: {names}',
    'wardrobe.tryClear': 'Take off',
    'wardrobe.tab.outfit': '🧥 Outfits',
    'wardrobe.tab.tree': '🎄 Trees',
    'wardrobe.tab.topper': '🌟 Toppers',
    'wardrobe.tab.baubleSet': '🔔 Baubles',
    'wardrobe.tab.companion': '🐾 Pals',
    'wardrobe.tab.companionAccessory': '🎀 Pal Extras',
    'wardrobe.msgInsufficient': 'Not enough baubles for {name} — collect more on your next run!',
    'wardrobe.msgUnknown': 'That cosmetic could not be found.',
    'rarity.Free': 'Free',
    'rarity.Common': 'Common',
    'rarity.Uncommon': 'Uncommon',
    'rarity.Rare': 'Rare',
    'rarity.Epic': 'Epic',
    'rarity.Legendary': 'Legendary',
    'pause.title': 'PAUSED',
    'pause.summary': '{levelSummary}. Challenge: {difficulty}. Your run is waiting right here.',
    'pause.levelSeeded': 'Seeded level {seed}',
    'pause.levelDaily': 'Daily challenge {date}',
    'pause.levelCampaign': 'Level {current} of {total}: {name}',
    'pause.levelRemix': 'Remix seed {seed} · Level {current} of {total}: {name}',
    'pause.resumeBtn': '▶ Resume',
    'pause.restartBtn': '↻ Restart Run',
    'pause.menuBtn': '⌂ Back to Main Menu',
    'pause.statTree': '🌲 Tree',
    'pause.statBaubles': '🔮 Baubles',
    'pause.statTime': '⏱️ Time',
    'runExit.endTitle': 'END THIS RUN?',
    'runExit.restartTitle': 'START OVER?',
    'runExit.textNone': 'You won’t be able to come back to this run.',
    'runExit.textOne': 'Your 1 bauble goes in the wardrobe jar, but you won’t be able to come back to this run.',
    'runExit.textMany': 'Your {count} baubles go in the wardrobe jar, but you won’t be able to come back to this run.',
    'runExit.cancelBtn': '▶ Keep Playing',
    'runExit.endBtn': '⌂ End Run',
    'levelComplete.badge': 'LEVEL {current} / {total} COMPLETE',
    'levelComplete.title': '{name} CLEARED!',
    'levelComplete.carryover': 'Tree: {fullness}% · Baubles: {baubles}/{total} · Shields: {shields}. Your progress carries on.',
    'levelComplete.danger': '⚠️ Up next: {danger}',
    'danger.market': 'stalls and shoppers crowd the street, with present-carriers weaving through.',
    'danger.oldtown': 'trams run along the street. Jump onto their roofs and ride them.',
    'danger.metro': 'presses slam down on a steady beat. Wait for one to rise, then run under.',
    'danger.frostbite': 'ice makes you slide and gusts push you. Slow down before every pit.',
    'danger.home': 'busy streets and crossings again, then one last hill to climb.',
    'levelComplete.continueBtn': '▶ Continue to Level {next}: {name}',
    'gameOver.title': 'TREE COMPLETELY STRIPPED!',
    'gameOver.reason': 'Your tree lost all its branches ({reason})—all you\'re carrying is a bare wooden stick!',
    'gameOver.bankedOne': '🔮 {banked} bauble banked for the wardrobe · jar: {total}',
    'gameOver.bankedMany': '🔮 {banked} baubles banked for the wardrobe · jar: {total}',
    'gameOver.bankNone': 'No baubles to bank this time · wardrobe jar: {total}',
    'gameOver.tip': '💡 {tip}',
    'gameOver.retryBtn': '↻ Try Again',
    'victory.titleCampaign': 'ALL FIVE LEVELS CLEARED!',
    'victory.titleSeeded': 'SEEDED LEVEL COMPLETE!',
    'victory.titleHome': 'HOME SWEET HOLIDAY HOME!',
    'victory.subtitleCampaign': 'You made it all the way home with your Christmas tree. Great carrying!',
    'victory.subtitleRemix': 'Remix seed {seed} brought you home. Try another remix for a new order of neighbourhoods.',
    'victory.subtitleSeeded': 'Seed {seed} brought you home. Try another seed for a different route.',
    'victory.titleDaily': 'DAILY CHALLENGE COMPLETE!',
    'victory.subtitleDaily': '{date} daily challenge cleared. It resets at 00:00 UTC — replay any time for fun.',
    'victory.subtitlePastDaily': '{date} daily challenge cleared. That day has ended, so it gives no bonus and its score does not change.',
    'victory.dailyBonus': '🎁 Daily challenge bonus: +{bonus} baubles for the wardrobe jar.',
    'victory.dailyBonusClaimed': 'Daily bonus for {date} already claimed — the jar bonus is once a day, but you can replay any time.',
    'victory.skipBtn': 'Skip scene · Show results',
    'victory.perfectBadge': '⭐ Master Tree Carrier — Golden Star Awarded! ⭐',
    'victory.newRecord': '🏆 NEW PERSONAL BEST! 🏆',
    'victory.statTree': '🌲 Tree Fullness',
    'victory.statBaubles': '🔮 Collected Baubles',
    'victory.statTime': '⏱️ Time Bonus',
    'victory.statExtra': '☕ Cocoa & Pine Bonus',
    'victory.statCombo': '✨ Bauble Streak Bonus',
    'victory.statStar': '⭐ Perfect Tree Star Bonus',
    'victory.statFinish': '💪 Midnight Finish Bonus (×{multiplier})',
    'victory.bankedMultiplied': '💪 Midnight finish: {collected} × {multiplier} = {banked} baubles banked for the wardrobe · jar: {total}',
    'victory.statBest.campaign': '🏆 Best Campaign Score',
    'victory.statBest.remix': '🏆 Best Remix Score',
    'victory.statBest.daily': '🏆 Best Daily Score',
    'victory.statBest.seeded': '🏆 Best Seeded Score',
    'victory.statTotal': 'FINAL SCORE',
    'victory.playAgainBtn': '🎄 Play Again',
    'victory.newSeededBtn': '🎲 New Random Level',
    'share.shareBtn': '↗ Share score',
    'share.imageBtn': '🖼️ Share score image',
    'share.intro': 'I scored in Tinsel Timber!',
    'share.score': 'Score',
    'share.difficulty': 'Difficulty',
    'share.seed': 'Seed',
    'share.campaign': 'Campaign',
    'share.remixSeed': 'Remix campaign {seed}',
    'share.baubles': 'Baubles',
    'share.star': 'Golden star',
    'share.starYes': 'Awarded!',
    'share.starNo': 'Not this time',
    'share.challengeSeed': 'Can you do better? Play the same seed: {seed}!',
    'share.challengeCampaign': 'Can you do better? Take on the campaign and beat my score!',
    'share.challengeRemix': 'Can you do better? Play the same remix campaign: {seed}!',
    'share.shared': 'Ready to share — happy carrying!',
    'share.unsupported': 'Native sharing is not supported in this browser.',
    'share.downloaded': 'Score image downloaded. Share it with your friends!',
    'share.imageFailed': 'Could not create the score image on this device.',
    'share.cardTitle': 'TINSEL TIMBER · MY RUN',
    'share.outfit': 'Outfit',
    'share.tree': 'Tree',
    'share.companion': 'Companion',
    'share.link': 'Link',
    'share.cardFooterSeed': 'Can you do better? Play the same seed and beat this score!',
    'share.cardFooterCampaign': 'Can you do better? Beat this campaign score!',
    'share.dailySeed': '{date} daily challenge',
    'share.challengeDaily': 'Can you beat me on this daily challenge? Play the same route: {seed}!',
    'share.cardFooterDaily': 'Can you beat me on this daily challenge? Play the same route and beat this score!',
    'share.copied': 'Score and link copied — paste them to a friend!',
    'share.scan': 'Scan to play this run',
    'challenge.title': 'YOU’VE BEEN CHALLENGED!',
    'challenge.campaign': '🎄 The five-level campaign',
    'challenge.remix': '🔀 Remix campaign: {seed}',
    'challenge.seeded': '🎲 Seeded level: {seed}',
    'challenge.daily': '📅 Daily challenge: {seed}',
    'challenge.pastDaily': '📅 Past daily challenge: {seed}',
    'challenge.score': 'Score to beat: {score}',
    'challenge.scoreOn': 'Score to beat: {score} ({difficulty})',
    'challenge.pastHint': 'Same route as on that day. The bonus and the calendar score only count on the day itself.',
    'challenge.playBtn': '▶ Play this run',
    'victory.captionApproach': 'The carriers reach a warmly lit home…',
    'victory.captionDoor': 'The front door swings open. Easy now—mind the branches!',
    'victory.captionManoeuvre': 'A little left… no, the other left!',
    'victory.captionRoom': 'At last, a little room to breathe.',
    'victory.captionDecorate': 'Let’s make this tree feel at home.',
    'victory.captionSparseMany': 'All those baubles… and one very determined twig.',
    'victory.captionNoBaubles': 'Next year, let’s bring more than the trunk.',
    'victory.captionBaubles': 'Every bauble finds a branch—somewhere.',
    'victory.captionSparseLights': 'The ornaments are doing most of the decorating. Magnificently.',
    'victory.captionSparse': 'A little tree, a lot of holiday spirit.',
    'victory.captionShowstopper': 'Now that is a showstopper. Merry Christmas!',
    'victory.captionLights': 'And… lights on! Merry Christmas!',
    'victory.canvasWelcome': 'WELCOME',
    'victory.canvasHome': 'HOME SWEET HOME',
    'victory.canvasSqueeze': 'SQUEEZE!',
    'hud.tree': '🎄 TREE: {fullness}%',
    'hud.streak': '✨ STREAK x{combo}',
    'hud.streakNone': '✨ STREAK —',
    'hud.rest': '😮‍💨 REST: {time}s',
    'hud.restIn': '💪 REST IN: {time}s',
    'hud.level': 'LEVEL {current}/{total} · {name} · {pct}%',
    'hud.seed': 'SEED {seed} · {name} · {pct}%',
    'hud.eventWarning': '⚠ {emoji} {name} — {time}s',
    'hud.eventActive': '{emoji} {name} · {time}s',
    'world.marketSign': '🎄 FIR TREE MARKET 🎄',
    'world.cocoaServed': 'SERVED',
    'world.cocoaAvailable': '☕ COCOA +15%',
    'world.walk': '🟢 WALK (NO JUMP!)',
    'world.stop': '🔴 STOP — CARS!',
    'world.levelGate': 'LEVEL {current} / {total}',
    'world.homeBanner': '🏠 HOME SWEET HOME! 🏠',
    'world.noJumping': '📣 NO JUMPING!',
    'world.woof': 'WOOF!',
    'world.resting': 'RESTING {time}s',
    'world.restIn': 'REST IN {time}s!',
    'event.santa.name': 'SANTA\'S SLEIGH',
    'event.santa.hint': 'Grab the golden baubles!',
    'event.blizzard.name': 'SUDDEN BLIZZARD',
    'event.blizzard.hint': 'The wind pushes you along!',
    'event.dogwalker.name': 'DOG WALKER',
    'event.dogwalker.hint': 'Three dogs on tangled leads!',
    'event.carolers.name': 'CHRISTMAS CAROLERS',
    'event.carolers.hint': 'Rest beside them to heal!',
    'event.snowfall.name': 'ROOFTOP SNOWFALL',
    'event.snowfall.hint': 'Mind the falling snow!',
    'event.sledge.name': 'RUNAWAY SLEDGE',
    'event.sledge.hint': 'Jump over it!',
    'event.delivery.name': 'DELIVERY DISASTER',
    'event.delivery.hint': 'Presents everywhere!',
    'event.reindeer.name': 'ESCAPED REINDEER',
    'event.reindeer.hint': 'Dodge the charge!',
    'event.snowplough.name': 'SNOWPLOUGH',
    'event.snowplough.hint': 'Snowbanks slow your steps!',
    'event.lights.name': 'CHRISTMAS LIGHTS SWITCH-ON',
    'event.lights.hint': 'Baubles are worth double!',
    'street.threeDogs': '🐕 THREE DOGS!',
    'street.dropping': '🎁 DROPPING!',
    'float.resting': '😮‍💨 RESTING (1.5s)!',
    'float.lifted': '💪 LIFTED! LET\'S GO!',
    'float.cocoaHeal': '☕ COCOA BOOST! +{healed}% TREE',
    'float.cocoaPoints': '☕ WARM COCOA! +100 PTS',
    'float.cheerHeal': '🎉 NEIGHBOURS CHEER! +{healed}% TREE',
    'float.cheerPoints': '🎉 NEIGHBOURS CHEER! +50 PTS',
    'float.baubleCombo': ' • STREAK x{combo} +{points}',
    'float.baubleDouble': ' • ✨DOUBLE',
    'float.candyCane': '+1 AIR JUMP ({count})',
    'float.shield': '+1 SHIELD ({count})',
    'float.shieldBlock': '🛡 SHIELD BLOCK!',
    'float.biome': '📍 {name}',
    'float.noJumping': '🚨 NO JUMPING ON CROSSING! 🚨',
    'float.eventIncoming': '⚠ {emoji} {name} INCOMING!',
    'float.lightsOn': '✨ LIGHTS ON — BAUBLES DOUBLE!',
    'float.goldenBauble': '+300 GOLDEN BAUBLE!',
    'float.carols': '🎶 CAROLS +{healed}% TREE',
    'float.gift': '+150 GIFT PRESENT!',
    'float.plough': '🚜 WHOA — SNOWPLOUGH!',
    'biome.market': 'Market Mile',
    'biome.oldtown': 'Old Town Crossings',
    'biome.metro': 'Metro Dig',
    'biome.frostbite': 'Frostbite Boulevard',
    'biome.home': 'Home Stretch',
    'biome.seeded': 'Seeded Level',
    'biome.market.clear': 'The first neighborhood is behind you. Keep the tree steady as the route opens into Old Town.',
    'biome.oldtown.clear': 'You made it through the traffic and roadworks. The metro dig is next.',
    'biome.metro.clear': 'The toughest trench is behind you. Stay nimble along Frostbite Boulevard.',
    'biome.frostbite.clear': 'The city lights are getting warmer. One last neighborhood stands between you and home.',
    'biome.home.clear': 'Bring the tree home!',
    'biome.seededClear': 'Seed {seed} cleared! Try another seed to rearrange the route.',
    'roadmap.level': 'Level {n}',
    'roadmap.levelCleared': '✓ Level {n}',
    'roadmap.levelFurthest': '📍 Level {n}',
    'roadmap.market.desc': 'Market stalls & moving crowds',
    'roadmap.oldtown.desc': 'Passing trams & narrow passages',
    'roadmap.metro.desc': 'Moving platforms & timed machinery',
    'roadmap.frostbite.desc': 'Slippery ice, snowdrifts & gusts',
    'roadmap.home.desc': 'Neighbours, celebrations & the final hill',
    'color.Ruby': 'Ruby',
    'color.Gold': 'Gold',
    'color.Sapphire': 'Sapphire',
    'color.Amethyst': 'Amethyst',
    'color.Emerald': 'Emerald',
    'difficultyName.Easy': 'Noon',
    'difficultyName.Normal': 'Afternoon',
    'difficultyName.Hard': 'Dusk',
    'difficultyName.Nightmare': 'Nightfall',
    'difficultyName.Helpless': 'Midnight',
    'start.dailyEffect': 'Today’s effect: {summary}',
    'start.calendarBtn': '🗓️ Calendar',
    'start.customBtn': '🎛️ Custom Challenge',
    'effect.summary': '{label} — {text}',
    'effect.cancelled': 'no effect in Midnight mode, which gives no help.',
    'calendar.title': 'DAILY CALENDAR',
    'calendar.hint': 'Your best score on each daily challenge. Pick a day to play it.',
    'calendar.prev': 'Previous month',
    'calendar.next': 'Next month',
    'calendar.day': '📅 {date}',
    'calendar.today': '📅 {date} · today',
    'calendar.best': '🏆 Best score: {score} ({difficulty})',
    'calendar.noBest': 'No score saved for this day.',
    'calendar.pastHint': 'This day is over, so playing it again does not change its score.',
    'calendar.allTime': '🏆 Best daily score of all: {score}',
    'calendar.playBtn': '▶ Play this day',
    'custom.title': 'CUSTOM CHALLENGE',
    'custom.hint': 'Pick up to {limit} effects, then play or send the challenge to a friend. Custom runs do not count towards your records and add no baubles to your jar.',
    'custom.route': 'Route',
    'custom.routeCampaign': 'Five-level campaign',
    'custom.routeSeeded': 'Seeded level',
    'custom.section.movement': '🏃 Movement',
    'custom.section.pickups': '🔮 Pickups',
    'custom.section.tree': '🎄 Tree',
    'custom.section.street': '🚦 Street',
    'custom.section.route': '🗺️ Route and weather',
    'custom.count': '{count} / {limit} effects',
    'custom.countNone': 'Pick at least one effect',
    'custom.blocked': 'Cannot be combined with “{name}”.',
    'custom.playBtn': '▶ Play',
    'custom.shareBtn': '↗ Send to a friend',
    'custom.shareText': 'Try my custom challenge in Tinsel Timber: {effects}',
    'custom.copied': 'Link copied — paste it to a friend!',
    'custom.noRecords': 'Custom challenge: no records and no baubles for the jar.',
    'pause.levelCustom': 'Custom challenge · {level}',
    'levelComplete.oneArea': 'This stretch is behind you. Keep the tree steady.',
    'levelComplete.remixNext': 'This stretch is behind you. {name} is next — keep the tree steady.',
    'hud.noRest': '💪 NO REST NEEDED',
    'victory.titleCustom': 'CUSTOM CHALLENGE COMPLETE!',
    'victory.subtitleCustom': 'You brought the tree home. Send the challenge to a friend and see who does better.',
    'victory.dayBest': 'Your best score of the day: {score}.',
    'victory.statExtraGolden': '🏅 Golden Bauble & Cocoa Bonus',
    'share.effects': 'Effects',
    'share.custom': 'Custom challenge ({run})',
    'share.challengeCustom': 'Can you do better? Play the same custom challenge!',
    'share.cardFooterCustom': 'Can you do better? Play the same custom challenge and beat this score!',
    'challenge.customCampaign': '🎛️ Custom challenge on the five-level campaign',
    'challenge.customSeeded': '🎛️ Custom challenge on seeded level: {seed}',
    'challenge.customRemix': '🎛️ Custom challenge on remix campaign: {seed}',
    'feats.title': '🏅 FEATS',
    'feats.hint': 'One-time goals for your runs. Each one pays baubles into the wardrobe jar once, the first time you earn it. Custom challenges do not count.',
    'feats.closeBtn': '⌂ Back to Main Menu',
    'feats.earned': '🏅 Feat earned: {name} (+{reward} 🔮)',
    'feats.done': '✓ Done',
    'feats.reward': '+{reward} 🔮',
    'feats.homeSafe.name': 'Safe & sound',
    'feats.homeSafe.text': 'Bring the tree home with at least 80% of its needles.',
    'feats.bauble60.name': 'Shiny haul',
    'feats.bauble60.text': 'Collect at least 60 baubles in one run and bring the tree home.',
    'feats.streak10.name': 'Streak star',
    'feats.streak10.text': 'Build a bauble streak of 10 in one run.',
    'feats.untouched.name': 'Untouched',
    'feats.untouched.text': 'Bring the tree home without taking a single hit. Shields may block for you.',
    'feats.nightOwl.name': 'Night owl',
    'feats.nightOwl.text': 'Bring the tree home at Nightfall or Midnight.',
    'feats.goldenStar.name': 'Golden star',
    'feats.goldenStar.text': 'Finish with a perfect tree and every bauble.',
    'feats.bank40.name': 'So close',
    'feats.bank40.text': 'Lose the tree with at least 40 baubles collected.'
  }),
  fr: Object.freeze({
    'document.title': 'Tinsel Timber — Plateforme des Fêtes',
    'canvas.ariaLabel': 'Jeu Tinsel Timber. Utilisez A et D ou les flèches pour bouger, W, Haut ou Espace pour sauter, et M pour activer ou couper le son. Sur écran tactile, utilisez les contrôles à l’écran ou glissez vers le haut pour sauter.',
    'canvas.instructions': 'Portez le sapin jusqu’à la maison en évitant les dangers et en collectant des boules. Toutes les dix secondes, les porteurs se reposent une seconde et demie. Évitez de sauter sur les passages piétons ; attendez le feu vert pour piétons. Les étoiles boucliers bloquent un coup chacune. Les sucres d’orge se cumulent et chacun permet un saut supplémentaire en l’air. Collecter des boules à moins de cinq secondes d’intervalle crée une série de points. Toutes les trente à soixante secondes, un événement de rue inhabituel — du traîneau du Père Noël à un blizzard soudain — change brièvement les règles ; surveillez la bannière d’avertissement. Cinq biomes urbains apportent chacun leurs dangers : foules du marché, trams qui passent, machines chronométrées, rafales glaciales et une dernière colline. Les parties à graine rejouent les mêmes événements.',
    'pauseBtn': '⏸ Pause',
    'pauseBtn.ariaLabel': 'Mettre le jeu en pause (P)',
    'mute.on': '🔊 Effets : OUI',
    'mute.off': '🔇 Effets : NON',
    'settings.btn': '⚙️ Réglages',
    'settings.title': 'RÉGLAGES',
    'settings.hint': 'Vos choix sont enregistrés sur cet appareil.',
    'settings.mainVolume': '🔊 Volume principal',
    'settings.sfxVolume': '💥 Effets sonores',
    'settings.musicVolume': '🎵 Musique',
    'settings.sound': 'Son',
    'settings.mute': '🔇 Couper tous les sons',
    'settings.game': 'Jeu',
    'settings.reduceShake': '📳 Réduire les secousses de l’écran',
    'settings.hideCampaign': '🏁 Masquer la campagne',
    'settings.hideCampaignHint': 'Vous l’avez terminée ? Ceci retire la campagne de l’écran-titre et met les niveaux aléatoires en premier.',
    'settings.language': '🌍 Langue',
    'settings.closeBtn': '✓ Terminé',
    'touch.left': 'Aller à gauche',
    'touch.right': 'Aller à droite',
    'touch.jump': 'Sauter',
    'start.title': 'TINSEL TIMBER',
    'start.subtitle': 'Ramenez votre sapin de Noël à la maison à travers cinq niveaux enneigés.',
    'start.subtitleNoCampaign': 'Ramenez votre sapin de Noël à la maison à travers la ville enneigée.',
    'start.goalTree': '🎄 Rapportez le sapin avant qu’il ne perde toutes ses aiguilles.',
    'start.goalRest': '😮‍💨 Repos obligatoire toutes les 10 secondes : ne soyez pas en plein saut.',
    'start.goalCross': '🚦 Traversez au vert, et ne sautez jamais sur un passage piéton.',
    'howTo.btn': '❓ Comment jouer',
    'howTo.title': 'COMMENT JOUER',
    'howTo.controls': '🎮 Commandes',
    'howTo.dangers': '⚠️ Dangers',
    'howTo.pickups': '🔮 Objets à ramasser',
    'howTo.extras': '✨ Et aussi',
    'howTo.closeBtn': '✓ Compris',
    'tutorial.move': '← → pour bouger. La maison est à droite !',
    'tutorial.move.touch': 'Maintenez ▶ pour avancer vers la maison',
    'tutorial.jump': 'Espace pour sauter par-dessus la tranchée',
    'tutorial.jump.touch': 'Touchez ▲ pour sauter par-dessus la tranchée',
    'tutorial.rest': 'Repos imminent : restez sur la terre ferme !',
    'tutorial.crossing': 'Attendez le vert, puis marchez. Ne sautez pas !',
    'tutorial.cane': 'Sucre d’orge ! Sautez à nouveau en l’air pour l’utiliser',
    'tutorial.hit': 'Arbre à 0 % = partie perdue. Le cacao le regarnit',
    'tutorial.hit.helpless': 'Arbre à 0 % = partie perdue. Rien ne le regarnit en mode Minuit',
    'start.bestScores': 'Records : {list}',
    'start.best.campaign': 'Campagne {score}',
    'start.best.daily': 'Défi du jour {score}',
    'start.best.seeded': 'À graine {score}',
    'start.best.remix': 'Remix {score}',
    'start.bestNone': 'Terminez une partie pour établir votre premier record.',
    'difficulty.label': 'Défi',
    'difficulty.easy': 'Midi — dégâts réduits',
    'difficulty.normal': 'Après-midi — équilibré',
    'difficulty.hard': 'Crépuscule — dégâts augmentés',
    'difficulty.nightmare': 'Tombée de la nuit — dégâts ×1,6, cacao et boucliers divisés par deux',
    'difficulty.helpless': 'Minuit — aucune aide, dégâts du mode Crépuscule, ×2 à l’arrivée',
    'start.startBtn': '▶ Démarrer la campagne (5 niveaux)',
    'start.remixBtn': '🔀 Campagne remix',
    'start.featsBtn': '🏅 Défis · {done}/{total}',
    'start.wardrobeBtn': '🧥 Garde-robe · 🔮 {bank}',
    'start.installBtn': '⬇ Installer Tinsel Timber',
    'language.toFrench': '🇫🇷 Français',
    'language.toEnglish': '🇬🇧 English',
    'language.ariaToFrench': 'Passer en français',
    'language.ariaToEnglish': 'Switch to English',
    'start.seededLabel': 'Ou générer un nouveau niveau à graine',
    'start.seededLabelFeatured': 'Jouer un niveau aléatoire ou à graine',
    'start.seedPlaceholder': 'Entrez une graine, ou laissez vide pour aléatoire',
    'start.dailyBtn': '📅 Défi du jour · {date}',
    'start.dailyBtnDone': '✅ Défi du jour · {date} réussi',
    'start.dailyHint': '📅 Défi du jour : un parcours et un effet spécial communs par jour UTC, renouvelés à 00:00 UTC. La première réussite du jour ajoute {bonus} boules au bocal — aucun bonus exclusif.',
    'start.generateBtn': '🎲 Générer le niveau',
    'start.seedHint': 'La même graine donne toujours le même parcours et les mêmes événements de rue.',
    'wardrobe.title': 'GARDE-ROBE',
    'wardrobe.bankOne': '🔮 1 boule dans votre bocal',
    'wardrobe.bankMany': '🔮 {bank} boules dans votre bocal',
    'wardrobe.hint': 'Vos boules vont dans le bocal à la fin de chaque partie, même si vous perdez ou abandonnez. Tout ici est purement décoratif et ne change rien au jeu. Enregistré sur cet appareil.',
    'wardrobe.outfitsTitle': '🧥 Tenues des porteurs',
    'wardrobe.treesTitle': '🎄 Variétés d’arbres',
    'wardrobe.companionsTitle': '🐾 Petits compagnons',
    'wardrobe.topperTitle': '🌟 Pointes de sapin',
    'wardrobe.baubleSetTitle': '🔔 Lots de décorations',
    'wardrobe.companionAccessoryTitle': '🎀 Accessoires des compagnons',
    'wardrobe.companionsHint': 'Un petit ami trottine derrière vous. Ni collision ni bonus — juste de la compagnie.',
    'wardrobe.doneBtn': '✓ Terminé',
    'wardrobe.actionWorn': '✓ Porté',
    'wardrobe.actionWear': 'Porter',
    'wardrobe.actionFollowing': '✓ Vous suit',
    'wardrobe.actionFollow': 'Me suivre',
    'wardrobe.actionBuy': 'Acheter · 🔮 {cost}',
    'wardrobe.actionNeed': 'Encore 🔮 {count}',
    'wardrobe.try': 'Essayer',
    'wardrobe.trying': '✓ À l’essai',
    'wardrobe.tryLabel': 'Essayer {name}',
    'wardrobe.tryHint': 'Touchez une image pour l’essayer avant d’acheter.',
    'wardrobe.tryingList': 'À l’essai : {names}',
    'wardrobe.tryClear': 'Retirer',
    'wardrobe.tab.outfit': '🧥 Tenues',
    'wardrobe.tab.tree': '🎄 Sapins',
    'wardrobe.tab.topper': '🌟 Pointes',
    'wardrobe.tab.baubleSet': '🔔 Boules',
    'wardrobe.tab.companion': '🐾 Animaux',
    'wardrobe.tab.companionAccessory': '🎀 Accessoires',
    'wardrobe.msgInsufficient': 'Pas assez de boules pour {name} — collectez-en plus lors de votre prochaine partie !',
    'wardrobe.msgUnknown': 'Cet accessoire est introuvable.',
    'rarity.Free': 'Gratuit',
    'rarity.Common': 'Commun',
    'rarity.Uncommon': 'Peu commun',
    'rarity.Rare': 'Rare',
    'rarity.Epic': 'Épique',
    'rarity.Legendary': 'Légendaire',
    'pause.title': 'PAUSE',
    'pause.summary': '{levelSummary}. Défi : {difficulty}. Votre partie vous attend ici.',
    'pause.levelSeeded': 'Niveau à graine {seed}',
    'pause.levelDaily': 'Défi du jour {date}',
    'pause.levelCampaign': 'Niveau {current} sur {total} : {name}',
    'pause.levelRemix': 'Graine remix {seed} · Niveau {current} sur {total} : {name}',
    'pause.resumeBtn': '▶ Reprendre',
    'pause.restartBtn': '↻ Recommencer la partie',
    'pause.menuBtn': '⌂ Retour au menu principal',
    'pause.statTree': '🌲 Sapin',
    'pause.statBaubles': '🔮 Boules',
    'pause.statTime': '⏱️ Temps',
    'runExit.endTitle': 'ARRÊTER LA PARTIE ?',
    'runExit.restartTitle': 'RECOMMENCER ?',
    'runExit.textNone': 'Vous ne pourrez pas revenir à cette partie.',
    'runExit.textOne': 'Votre boule ira dans le bocal, mais vous ne pourrez pas revenir à cette partie.',
    'runExit.textMany': 'Vos {count} boules iront dans le bocal, mais vous ne pourrez pas revenir à cette partie.',
    'runExit.cancelBtn': '▶ Continuer à jouer',
    'runExit.endBtn': '⌂ Arrêter la partie',
    'levelComplete.badge': 'NIVEAU {current} / {total} TERMINÉ',
    'levelComplete.title': '{name} TERMINÉ !',
    'levelComplete.carryover': 'Arbre : {fullness}% · Boules : {baubles}/{total} · Boucliers : {shields}. Votre progression continue.',
    'levelComplete.danger': '⚠️ À venir : {danger}',
    'danger.market': 'les étals et les acheteurs encombrent la rue, et les porteurs de cadeaux se faufilent partout.',
    'danger.oldtown': 'des trams circulent dans la rue. Sautez sur leur toit et voyagez avec eux.',
    'danger.metro': 'des presses frappent à un rythme régulier. Attendez qu’elles remontent, puis passez dessous.',
    'danger.frostbite': 'la glace vous fait glisser et les rafales vous poussent. Ralentissez avant chaque trou.',
    'danger.home': 'encore des rues animées et des passages piétons, puis une dernière colline à gravir.',
    'levelComplete.continueBtn': '▶ Continuer au niveau {next} : {name}',
    'gameOver.title': 'ARBRE COMPLÈTEMENT DÉPLUMÉ !',
    'gameOver.reason': 'Votre arbre a perdu toutes ses branches ({reason}) — il ne vous reste qu’un bâton de bois nu !',
    'gameOver.bankedOne': '🔮 {banked} boule mise à la garde-robe · bocal : {total}',
    'gameOver.bankedMany': '🔮 {banked} boules mises à la garde-robe · bocal : {total}',
    'gameOver.bankNone': 'Aucune boule à mettre de côté cette fois · bocal : {total}',
    'gameOver.tip': '💡 {tip}',
    'gameOver.retryBtn': '↻ Réessayer',
    'victory.titleCampaign': 'LES CINQ NIVEAUX SONT TERMINÉS !',
    'victory.titleSeeded': 'NIVEAU À GRAINE TERMINÉ !',
    'victory.titleHome': 'DOUX FOYER DES FÊTES !',
    'victory.subtitleCampaign': 'Vous êtes rentré chez vous avec votre sapin de Noël. Beau portage !',
    'victory.subtitleRemix': 'La graine remix {seed} vous a ramené chez vous. Essayez un autre remix pour un nouvel ordre de quartiers.',
    'victory.subtitleSeeded': 'La graine {seed} vous a ramené chez vous. Essayez une autre graine pour un autre parcours.',
    'victory.titleDaily': 'DÉFI DU JOUR TERMINÉ !',
    'victory.subtitleDaily': 'Défi du jour {date} réussi. Il change à 00:00 UTC — rejouez quand vous voulez.',
    'victory.subtitlePastDaily': 'Défi du jour {date} réussi. Ce jour est terminé : ni bonus, ni changement de score.',
    'victory.dailyBonus': '🎁 Bonus du défi du jour : +{bonus} boules pour le bocal de la garde-robe.',
    'victory.dailyBonusClaimed': 'Bonus du {date} déjà récupéré — c’est une fois par jour, mais vous pouvez rejouer quand vous voulez.',
    'victory.skipBtn': 'Passer la scène · Voir les résultats',
    'victory.perfectBadge': '⭐ Porteur d’arbre maître — Étoile d’or décernée ! ⭐',
    'victory.newRecord': '🏆 NOUVEAU RECORD PERSONNEL ! 🏆',
    'victory.statTree': '🌲 Pleinitude de l’arbre',
    'victory.statBaubles': '🔮 Boules collectées',
    'victory.statTime': '⏱️ Bonus de temps',
    'victory.statExtra': '☕ Bonus Cacao & Pin',
    'victory.statCombo': '✨ Bonus de série de boules',
    'victory.statStar': '⭐ Bonus étoile d’arbre parfait',
    'victory.statFinish': '💪 Bonus d’arrivée Minuit (×{multiplier})',
    'victory.bankedMultiplied': '💪 Arrivée Minuit : {collected} × {multiplier} = {banked} boules mises à la garde-robe · bocal : {total}',
    'victory.statBest.campaign': '🏆 Record en campagne',
    'victory.statBest.remix': '🏆 Record remix',
    'victory.statBest.daily': '🏆 Record du défi du jour',
    'victory.statBest.seeded': '🏆 Record à graine',
    'victory.statTotal': 'SCORE FINAL',
    'victory.playAgainBtn': '🎄 Rejouer',
    'victory.newSeededBtn': '🎲 Nouveau niveau aléatoire',
    'share.shareBtn': '↗ Partager le score',
    'share.imageBtn': '🖼️ Partager l’image',
    'share.intro': 'Mon score sur Tinsel Timber !',
    'share.score': 'Score',
    'share.difficulty': 'Difficulté',
    'share.seed': 'Graine',
    'share.campaign': 'Campagne',
    'share.remixSeed': 'Campagne remix {seed}',
    'share.baubles': 'Boules',
    'share.star': 'Étoile dorée',
    'share.starYes': 'Obtenue !',
    'share.starNo': 'Pas cette fois',
    'share.challengeSeed': 'Tu peux faire mieux ? Essaie la même graine : {seed} !',
    'share.challengeCampaign': 'Tu peux faire mieux ? Termine la campagne et bats mon score !',
    'share.challengeRemix': 'Tu peux faire mieux ? Joue la même campagne remix : {seed} !',
    'share.shared': 'Prêt à partager — bon transport !',
    'share.unsupported': 'Le partage natif n’est pas pris en charge par ce navigateur.',
    'share.downloaded': 'Image téléchargée. Partage-la avec tes amis !',
    'share.imageFailed': 'Impossible de créer l’image de score sur cet appareil.',
    'share.cardTitle': 'TINSEL TIMBER · MA PARTIE',
    'share.outfit': 'Tenue',
    'share.tree': 'Sapin',
    'share.companion': 'Compagnon',
    'share.link': 'Lien',
    'share.cardFooterSeed': 'Tu peux faire mieux ? Essaie la même graine et bats ce score !',
    'share.cardFooterCampaign': 'Tu peux faire mieux ? Bats ce score de campagne !',
    'share.dailySeed': 'défi du jour {date}',
    'share.challengeDaily': 'Tu peux me battre sur ce défi du jour ? Joue le même parcours : {seed} !',
    'share.cardFooterDaily': 'Tu peux me battre sur ce défi du jour ? Joue le même parcours et bats ce score !',
    'share.copied': 'Score et lien copiés — colle-les à un ami !',
    'share.scan': 'Scanne pour jouer ce parcours',
    'challenge.title': 'ON VOUS LANCE UN DÉFI !',
    'challenge.campaign': '🎄 La campagne en cinq niveaux',
    'challenge.remix': '🔀 Campagne remix : {seed}',
    'challenge.seeded': '🎲 Niveau à graine : {seed}',
    'challenge.daily': '📅 Défi du jour : {seed}',
    'challenge.pastDaily': '📅 Ancien défi du jour : {seed}',
    'challenge.score': 'Score à battre : {score}',
    'challenge.scoreOn': 'Score à battre : {score} ({difficulty})',
    'challenge.pastHint': 'Même parcours que ce jour-là. Le bonus et le score du calendrier ne comptent que le jour même.',
    'challenge.playBtn': '▶ Jouer ce parcours',
    'victory.captionApproach': 'Les porteurs arrivent devant une maison chaleureusement éclairée…',
    'victory.captionDoor': 'La porte d’entrée s’ouvre. Doucement — attention aux branches !',
    'victory.captionManoeuvre': 'Un peu à gauche… non, l’autre gauche !',
    'victory.captionRoom': 'Enfin, un peu de place pour respirer.',
    'victory.captionDecorate': 'Faisons en sorte que ce sapin se sente chez lui.',
    'victory.captionSparseMany': 'Toutes ces boules… et une brindille très déterminée.',
    'victory.captionNoBaubles': 'L’année prochaine, apportons plus que le tronc.',
    'victory.captionBaubles': 'Chaque boule trouve une branche — quelque part.',
    'victory.captionSparseLights': 'Les décorations font l’essentiel du travail. Magnifiquement.',
    'victory.captionSparse': 'Un petit arbre, beaucoup d’esprit de fête.',
    'victory.captionShowstopper': 'Voilà un sapin spectaculaire. Joyeux Noël !',
    'victory.captionLights': 'Et… les lumières s’allument ! Joyeux Noël !',
    'victory.canvasWelcome': 'BIENVENUE',
    'victory.canvasHome': 'DOUX FOYER',
    'victory.canvasSqueeze': 'SERREZ !',
    'hud.tree': '🎄 ARBRE : {fullness}%',
    'hud.streak': '✨ SÉRIE x{combo}',
    'hud.streakNone': '✨ SÉRIE —',
    'hud.rest': '😮‍💨 REPOS : {time}s',
    'hud.restIn': '💪 REPOS DANS : {time}s',
    'hud.level': 'NIVEAU {current}/{total} · {name} · {pct}%',
    'hud.seed': 'GRAINE {seed} · {name} · {pct}%',
    'hud.eventWarning': '⚠ {emoji} {name} — {time}s',
    'hud.eventActive': '{emoji} {name} · {time}s',
    'world.marketSign': '🎄 MARCHÉ AUX SAPINS 🎄',
    'world.cocoaServed': 'SERVI',
    'world.cocoaAvailable': '☕ CACAO +15%',
    'world.walk': '🟢 MARCHEZ (SANS SAUTER !)',
    'world.stop': '🔴 STOP — VOITURES !',
    'world.levelGate': 'NIVEAU {current} / {total}',
    'world.homeBanner': '🏠 DOUX FOYER ! 🏠',
    'world.noJumping': '📣 SAUT INTERDIT !',
    'world.woof': 'OUAF !',
    'world.resting': 'REPOS {time}s',
    'world.restIn': 'REPOS DANS {time}s !',
    'event.santa.name': 'TRAÎNEAU DU PÈRE NOËL',
    'event.santa.hint': 'Attrapez les boules dorées !',
    'event.blizzard.name': 'BLIZZARD SOUDAIN',
    'event.blizzard.hint': 'Le vent vous pousse !',
    'event.dogwalker.name': 'PROMENEUR DE CHIENS',
    'event.dogwalker.hint': 'Trois chiens en laisse emmêlée !',
    'event.carolers.name': 'CHANTEURS DE NOËL',
    'event.carolers.hint': 'Reposez-vous à côté d’eux pour guérir !',
    'event.snowfall.name': 'CHUTE DE NEIGE DES TOITS',
    'event.snowfall.hint': 'Attention à la neige qui tombe !',
    'event.sledge.name': 'LUGE EMBALLÉE',
    'event.sledge.hint': 'Sautez par-dessus !',
    'event.delivery.name': 'DÉSastre DE LIVRAISON',
    'event.delivery.hint': 'Des cadeaux partout !',
    'event.reindeer.name': 'RENNE ÉCHAPPÉ',
    'event.reindeer.hint': 'Esquivez la charge !',
    'event.snowplough.name': 'DÉNEIGEUSE',
    'event.snowplough.hint': 'Les congères ralentissent vos pas !',
    'event.lights.name': 'LUMIÈRES DE NOËL ALLUMÉES',
    'event.lights.hint': 'Les boules valent double !',
    'street.threeDogs': '🐕 TROIS CHIENS !',
    'street.dropping': '🎁 LARGAGE !',
    'float.resting': '😮‍💨 REPOS (1,5 s) !',
    'float.lifted': '💪 SOULEVÉ ! ALLONS-Y !',
    'float.cocoaHeal': '☕ BOOST CACAO ! +{healed}% D’ARBRE',
    'float.cocoaPoints': '☕ CACAO CHAUD ! +100 PTS',
    'float.cheerHeal': '🎉 VOISINS ENCOURAGENT ! +{healed}% D’ARBRE',
    'float.cheerPoints': '🎉 VOISINS ENCOURAGENT ! +50 PTS',
    'float.baubleCombo': ' • SÉRIE x{combo} +{points}',
    'float.baubleDouble': ' • ✨DOUBLE',
    'float.candyCane': '+1 SAUT EN L’AIR ({count})',
    'float.shield': '+1 BOUCLIER ({count})',
    'float.shieldBlock': '🛡 BOUCLIER BLOQUÉ !',
    'float.biome': '📍 {name}',
    'float.noJumping': '🚨 SAUT INTERDIT SUR LE PASSAGE ! 🚨',
    'float.eventIncoming': '⚠ {emoji} {name} ARRIVE !',
    'float.lightsOn': '✨ LUMIÈRES ALLUMÉES — BOULES DOUBLÉES !',
    'float.goldenBauble': '+300 BOULE DORÉE !',
    'float.carols': '🎶 CHANTS +{healed}% D’ARBRE',
    'float.gift': '+150 CADEAU !',
    'float.plough': '🚜 OUPS — DÉNEIGEUSE !',
    'biome.market': 'Market Mile',
    'biome.oldtown': 'Old Town Crossings',
    'biome.metro': 'Metro Dig',
    'biome.frostbite': 'Frostbite Boulevard',
    'biome.home': 'Home Stretch',
    'biome.seeded': 'Niveau à graine',
    'biome.market.clear': 'Le premier quartier est derrière vous. Gardez le sapin stable, le parcours s’ouvre vers Old Town.',
    'biome.oldtown.clear': 'Vous avez traversé la circulation et les travaux. La fouille du métro est la suivante.',
    'biome.metro.clear': 'La tranchée la plus difficile est derrière vous. Restez agile sur Frostbite Boulevard.',
    'biome.frostbite.clear': 'Les lumières de la ville se réchauffent. Un dernier quartier vous sépare de la maison.',
    'biome.home.clear': 'Ramenez le sapin à la maison !',
    'biome.seededClear': 'Graine {seed} terminée ! Essayez une autre graine pour réorganiser le parcours.',
    'roadmap.level': 'Niveau {n}',
    'roadmap.levelCleared': '✓ Niveau {n}',
    'roadmap.levelFurthest': '📍 Niveau {n}',
    'roadmap.market.desc': 'Étals du marché et foules en mouvement',
    'roadmap.oldtown.desc': 'Trams qui passent et passages étroits',
    'roadmap.metro.desc': 'Plateformes mobiles et machines chronométrées',
    'roadmap.frostbite.desc': 'Glace glissante, congères et rafales',
    'roadmap.home.desc': 'Voisins, célébrations et la dernière colline',
    'color.Ruby': 'Rubis',
    'color.Gold': 'Or',
    'color.Sapphire': 'Saphir',
    'color.Amethyst': 'Améthyste',
    'color.Emerald': 'Émeraude',
    'difficultyName.Easy': 'Midi',
    'difficultyName.Normal': 'Après-midi',
    'difficultyName.Hard': 'Crépuscule',
    'difficultyName.Nightmare': 'Tombée de la nuit',
    'difficultyName.Helpless': 'Minuit',
    'start.dailyEffect': 'Effet du jour : {summary}',
    'start.calendarBtn': '🗓️ Calendrier',
    'start.customBtn': '🎛️ Défi personnalisé',
    'effect.summary': '{label} — {text}',
    'effect.cancelled': 'sans effet en mode Minuit, qui ne donne aucune aide.',
    'calendar.title': 'CALENDRIER DES DÉFIS',
    'calendar.hint': 'Votre meilleur score pour chaque défi du jour. Choisissez un jour pour y jouer.',
    'calendar.prev': 'Mois précédent',
    'calendar.next': 'Mois suivant',
    'calendar.day': '📅 {date}',
    'calendar.today': '📅 {date} · aujourd’hui',
    'calendar.best': '🏆 Meilleur score : {score} ({difficulty})',
    'calendar.noBest': 'Aucun score enregistré pour ce jour.',
    'calendar.pastHint': 'Ce jour est terminé : y rejouer ne change pas son score.',
    'calendar.allTime': '🏆 Meilleur score de tous les défis du jour : {score}',
    'calendar.playBtn': '▶ Jouer ce jour',
    'custom.title': 'DÉFI PERSONNALISÉ',
    'custom.hint': 'Choisissez jusqu’à {limit} effets, puis jouez ou envoyez le défi à un ami. Ces parties ne comptent pas pour vos records et n’ajoutent aucune boule à votre bocal.',
    'custom.route': 'Parcours',
    'custom.routeCampaign': 'Campagne en cinq niveaux',
    'custom.routeSeeded': 'Niveau à graine',
    'custom.section.movement': '🏃 Déplacement',
    'custom.section.pickups': '🔮 Objets à ramasser',
    'custom.section.tree': '🎄 Sapin',
    'custom.section.street': '🚦 Rue',
    'custom.section.route': '🗺️ Parcours et météo',
    'custom.count': '{count} / {limit} effets',
    'custom.countNone': 'Choisissez au moins un effet',
    'custom.blocked': 'Incompatible avec « {name} ».',
    'custom.playBtn': '▶ Jouer',
    'custom.shareBtn': '↗ Envoyer à un ami',
    'custom.shareText': 'Essaie mon défi personnalisé sur Tinsel Timber : {effects}',
    'custom.copied': 'Lien copié — colle-le à un ami !',
    'custom.noRecords': 'Défi personnalisé : ni record, ni boules pour le bocal.',
    'pause.levelCustom': 'Défi personnalisé · {level}',
    'levelComplete.oneArea': 'Cette portion est derrière vous. Gardez bien le sapin en équilibre.',
    'levelComplete.remixNext': 'Cette portion est derrière vous. {name} est la prochaine — gardez le sapin en équilibre.',
    'hud.noRest': '💪 AUCUN REPOS',
    'victory.titleCustom': 'DÉFI PERSONNALISÉ TERMINÉ !',
    'victory.subtitleCustom': 'Vous avez ramené le sapin à la maison. Envoyez le défi à un ami pour voir qui fait mieux.',
    'victory.dayBest': 'Votre meilleur score du jour : {score}.',
    'victory.statExtraGolden': '🏅 Bonus boules en or & cacao',
    'share.effects': 'Effets',
    'share.custom': 'Défi personnalisé ({run})',
    'share.challengeCustom': 'Tu peux faire mieux ? Joue le même défi personnalisé !',
    'share.cardFooterCustom': 'Tu peux faire mieux ? Joue le même défi personnalisé et bats ce score !',
    'challenge.customCampaign': '🎛️ Défi personnalisé sur la campagne en cinq niveaux',
    'challenge.customSeeded': '🎛️ Défi personnalisé sur le niveau à graine : {seed}',
    'challenge.customRemix': '🎛️ Défi personnalisé sur la campagne remix : {seed}',
    'feats.title': '🏅 DÉFIS',
    'feats.hint': 'Des objectifs uniques pour vos parties. Chacun verse des boules dans votre bocal la première fois que vous le réussissez. Les défis personnalisés ne comptent pas.',
    'feats.closeBtn': '⌂ Retour au menu principal',
    'feats.earned': '🏅 Défi réussi : {name} (+{reward} 🔮)',
    'feats.done': '✓ Terminé',
    'feats.reward': '+{reward} 🔮',
    'feats.homeSafe.name': 'Sain et sauf',
    'feats.homeSafe.text': 'Ramenez le sapin à la maison avec au moins 80 % de ses aiguilles.',
    'feats.bauble60.name': 'Butin brillant',
    'feats.bauble60.text': 'Ramassez au moins 60 boules en une partie et ramenez le sapin à la maison.',
    'feats.streak10.name': 'Roi de la série',
    'feats.streak10.text': 'Enchaînez 10 boules dans une même série.',
    'feats.untouched.name': 'Intouché',
    'feats.untouched.text': 'Ramenez le sapin sans subir un seul choc. Les boucliers peuvent vous protéger.',
    'feats.nightOwl.name': 'Oiseau de nuit',
    'feats.nightOwl.text': 'Ramenez le sapin à la Tombée de la nuit ou à Minuit.',
    'feats.goldenStar.name': 'Étoile d’or',
    'feats.goldenStar.text': 'Terminez avec un sapin parfait et toutes les boules.',
    'feats.bank40.name': 'Si près',
    'feats.bank40.text': 'Perdez le sapin avec au moins 40 boules ramassées.'
  })
});

// How to Play panel: [name, keyboard, touch] per control (HTML, for the <kbd>
// keycaps) and [title, text] per card (plain text).
const I18N_HOW_TO = Object.freeze({
  en: Object.freeze({
    controls: Object.freeze({
      move: ['Move', '<kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd>', 'Hold <kbd>◀</kbd> <kbd>▶</kbd>'],
      jump: ['Jump', '<kbd>Space</kbd>, <kbd>↑</kbd> or <kbd>W</kbd>', 'Tap <kbd>▲</kbd> or swipe up'],
      pause: ['Pause', '<kbd>P</kbd> or <kbd>Esc</kbd>', 'Tap ⏸ Pause'],
      sound: ['Sound', '<kbd>M</kbd>', 'Tap 🔊']
    }),
    cards: Object.freeze({
      rest: ['Rest every 10 seconds', 'The carriers stop for 1.5 seconds wherever they are. Caught mid-jump, they drop straight down, so don’t be over a pit.'],
      crossing: ['Road crossings', 'Cars stop while the light is green. Never jump on a crossing, even on green, or a traffic warden will chase you.'],
      trench: ['Pits', 'Jump over them. Falling in strips part of your tree and puts you back at the edge.'],
      dog: ['Dogs and shoppers', 'Dogs run at you when you get close, even while you rest. Jump over them, and over people in your way.'],
      tram: ['Trams', 'Don’t walk into one in Old Town Crossings. Jump onto its roof and ride it instead.'],
      machinery: ['Machinery', 'In Metro Dig, watch for rolling barriers, falling debris and presses that slam down on a timer.'],
      ice: ['Ice, snow and wind', 'On Frostbite Boulevard, ice makes you slide, snowdrifts slow you down and gusts push you around.'],
      bauble: ['Baubles', 'Collect them within 5 seconds of each other for a streak bonus. All 75 with a 100% tree earns the Golden Star.'],
      cocoa: ['Cocoa stands', 'Walk past one to restore 15% of your tree. Each stand works once.'],
      shield: ['Shield stars', 'Each one blocks a hit.'],
      cane: ['Candy canes', 'Each one gives you an extra jump in mid-air. They stack.'],
      gate: ['Five levels', 'Reach the glowing gate to finish a level. Your tree, pickups and score carry over.'],
      event: ['Street events', 'Every 30 to 60 seconds the street surprises you, from Santa’s sleigh to a blizzard. A warning always comes first.'],
      wardrobe: ['Wardrobe', 'Your baubles are banked when a run ends, win or lose. Spend them on new looks, which never affect play.'],
      seeds: ['Seeded and daily routes', 'One long route through all five areas, ending at home. The same seed always gives the same route.']
    })
  }),
  fr: Object.freeze({
    controls: Object.freeze({
      move: ['Bouger', '<kbd>←</kbd> <kbd>→</kbd> ou <kbd>A</kbd> <kbd>D</kbd>', 'Maintenez <kbd>◀</kbd> <kbd>▶</kbd>'],
      jump: ['Sauter', '<kbd>Espace</kbd>, <kbd>↑</kbd> ou <kbd>W</kbd>', 'Touchez <kbd>▲</kbd> ou glissez vers le haut'],
      pause: ['Pause', '<kbd>P</kbd> ou <kbd>Échap</kbd>', 'Touchez ⏸ Pause'],
      sound: ['Son', '<kbd>M</kbd>', 'Touchez 🔊']
    }),
    cards: Object.freeze({
      rest: ['Repos toutes les 10 secondes', 'Les porteurs s’arrêtent 1,5 seconde, où qu’ils soient. En plein saut, ils tombent tout droit : ne soyez pas au-dessus d’une tranchée.'],
      crossing: ['Passages piétons', 'Les voitures s’arrêtent quand le feu est vert. Ne sautez jamais sur un passage, même au vert, sinon un agent vous poursuivra.'],
      trench: ['Tranchées', 'Sautez par-dessus. Y tomber dégarnit votre sapin et vous ramène au bord.'],
      dog: ['Chiens et passants', 'Les chiens foncent sur vous quand vous approchez, même pendant le repos. Sautez par-dessus, comme par-dessus les passants.'],
      tram: ['Trams', 'À Old Town Crossings, ne foncez pas dedans. Sautez plutôt sur leur toit pour voyager avec eux.'],
      machinery: ['Machines', 'À Metro Dig, gare aux barrières roulantes, aux débris qui tombent et aux presses qui s’abattent à intervalles réguliers.'],
      ice: ['Glace, neige et vent', 'Sur Frostbite Boulevard, la glace fait glisser, les congères ralentissent et les rafales vous poussent.'],
      bauble: ['Boules', 'Ramassez-les à moins de 5 secondes d’intervalle pour un bonus de série. Les 75 avec un arbre à 100 % donnent l’Étoile d’or.'],
      cocoa: ['Stands de cacao', 'Passez devant pour regagner 15 % d’arbre. Chaque stand ne sert qu’une fois.'],
      shield: ['Étoiles boucliers', 'Chacune bloque un coup.'],
      cane: ['Sucres d’orge', 'Chacun offre un saut supplémentaire en l’air. Ils se cumulent.'],
      gate: ['Cinq niveaux', 'Atteignez le portail lumineux pour finir un niveau. Votre arbre, vos objets et votre score vous suivent.'],
      event: ['Événements de rue', 'Toutes les 30 à 60 secondes, la rue vous surprend, du traîneau du Père Noël au blizzard. Un avertissement vient toujours d’abord.'],
      wardrobe: ['Garde-robe', 'Vos boules sont mises de côté à la fin de chaque partie, gagnée ou perdue. Échangez-les contre de nouveaux looks, sans effet sur le jeu.'],
      seeds: ['Parcours à graine et du jour', 'Un seul long parcours à travers les cinq quartiers, jusqu’à la maison. La même graine donne toujours le même parcours.']
    })
  })
});

// Cosmetic names/blurbs are keyed by catalogue id; the catalogue itself
// (js/core/cosmetics.js) stays in English as the canonical source.
const I18N_COSMETICS = Object.freeze({
  en: Object.freeze({}),
  fr: Object.freeze({
    'classic-jacket': Object.freeze({ name: 'Vestes d’hiver classiques', blurb: 'Les parkas rouges et bleues d’origine. Chaudes, sensées, gratuites.' }),
    'christmas-jumper': Object.freeze({ name: 'Pulls de Noël assortis', blurb: 'Des tricots festifs pour les deux porteurs — le duo s’habille enfin pareil.' }),
    'oversized-scarf': Object.freeze({ name: 'Écharpes ridiculement grandes', blurb: 'Des écharpes absurdement longues qui flottent dans le vent.' }),
    'elegant-coat': Object.freeze({ name: 'Manteaux d’hiver élégants', blurb: 'Des manteaux en laine sur mesure pour une promenade sophistiquée.' }),
    'elf-costume': Object.freeze({ name: 'Costumes d’elfe', blurb: 'Bonnets pointus et tuniques vertes tout droit de l’atelier du Nord.' }),
    'hiviz-outfit': Object.freeze({ name: 'Tenues de chantier haute visibilité', blurb: 'Des vestes haute visibilité prêtes pour l’équipe de la fouille du métro.' }),
    'reindeer-onesie': Object.freeze({ name: 'Combinaisons renne', blurb: 'Des combinaisons douillettes avec bois. Approuvées par Rudolph.' }),
    'santa-costume': Object.freeze({ name: 'Costumes de Père Noël', blurb: 'Le costume rouge complet — fourrure blanche, ceinture noire, grande joie.' }),
    'aurora-parkas': Object.freeze({ name: 'Parcs aurore boréale', blurb: 'Des lumières boréales cousues dans le tissu — elles scintillent quand vous marchez.' }),
    'nutcracker-uniform': Object.freeze({ name: 'Uniformes de soldat de plomb', blurb: 'Boutons dorés et galons blancs pour la garde d’honneur du sapin.' }),
    'tinsel-disco-suit': Object.freeze({ name: 'Combinaisons guirlandes disco', blurb: 'Chaque pas renvoie la lumière. Les voisins ont déposé des plaintes.' }),
    'inflatable-snowman': Object.freeze({ name: 'Costumes de bonhomme de neige gonflables', blurb: 'Ils ne restent gonflés qu’en descente. Ne posez pas de questions sur la fermeture éclair.' }),
    'norway-spruce': Object.freeze({ name: 'Épicéa de Norvège traditionnel', blurb: 'L’épicéa traditionnel du marché. Un classique pour une raison.' }),
    'wonky-bargain': Object.freeze({ name: 'Sapin de déstockage un peu tordu', blurb: 'Bon marché, joyeux et un peu bancal — mais il fait de son mieux.' }),
    'nordmann-fir': Object.freeze({ name: 'Sapin de Nordmann', blurb: 'Des aiguilles denses et brillantes qui tombent à peine — le choix chic du marché.' }),
    'blue-spruce': Object.freeze({ name: 'Épicéa bleu', blurb: 'Des aiguilles bleu-vert argentées qui scintillent au soleil d’hiver.' }),
    'snow-fir': Object.freeze({ name: 'Sapin enneigé', blurb: 'Encore saupoudré de neige — comme s’il venait de quitter la forêt.' }),
    'tiny-determined': Object.freeze({ name: 'Petit sapin déterminé', blurb: 'Petit arbre, immense esprit de fête.' }),
    'tall-tree': Object.freeze({ name: 'Sapin extrêmement haut', blurb: 'Extrêmement haut. Il passe à peine par la porte.' }),
    'golden-luxury': Object.freeze({ name: 'Sapin de Noël doré de luxe', blurb: 'Ostentatoire, scintillant et fier de l’être.' }),
    'glacier-ice-tree': Object.freeze({ name: 'Sapin sculpté dans la glace', blurb: 'Carvé dans un seul bloc de glace du lac — la fonte fait partie du charme.' }),
    'fiber-optic-tree': Object.freeze({ name: 'Sapin à fibres optiques', blurb: 'Des milliers de petites lumières, et une prise de courant très sûre d’elle.' }),
    'aurora-spruce': Object.freeze({ name: 'Épicéa aurore', blurb: 'Des aiguilles qui ondulent en vert et violet sous le ciel d’hiver.' }),
    'cardboard-tree': Object.freeze({ name: 'Sapin en carton', blurb: 'Deux dimensions sur le côté, 100 % festif de face. Montage requis.' }),
    'border-collie': Object.freeze({ name: 'Chien noir et blanc', blurb: 'Un fidèle chien noir et blanc trottine derrière vous, la queue frétillante.' }),
    'ginger-cat': Object.freeze({ name: 'Chat roux', blurb: 'Une chatte rousse malicieuse qui vous suit à son rythme — presque.' }),
    'snow-rabbit': Object.freeze({ name: 'Lapin des neiges', blurb: 'Un lapin blanc tout doux qui bondit dans la neige.' }),
    'dachshund': Object.freeze({ name: 'Teckel', blurb: 'Un long petit chien sur de courtes pattes, mais très déterminé.' }),
    'penguin-pal': Object.freeze({ name: 'Copain manchot', blurb: 'Un poussin manchot qui se dandine avec un enthousiasme surprenant.' }),
    'reindeer-calf': Object.freeze({ name: 'Faon de renne', blurb: 'Un bébé renne avec de petits bois et un nez très brillant.' }),
    'red-fox': Object.freeze({ name: 'Renard roux', blurb: 'Un rusé renard roux avec une magnifique queue touffue.' }),
    'golden-retriever': Object.freeze({ name: 'Golden retriever', blurb: 'Un adorable chien doré. Il ne porte rien, mais ne vous juge jamais.' }),
    'arctic-fox': Object.freeze({ name: 'Renard polaire', blurb: 'Tout blanc et parfaitement satisfaite d’elle-même.' }),
    'snowy-owl': Object.freeze({ name: 'Harfang des neiges', blurb: 'Silencieuse, jugeante, et excellente navigatrice.' }),
    'polar-bear': Object.freeze({ name: 'Ourson polaire', blurb: 'Grosses pattes, grand cœur, étonnamment rapide sur la glace.' }),
    'sock-puppet': Object.freeze({ name: 'Marionnette en chaussette', blurb: 'Une chaussette fidèle qui est absolument sûre d’être un vrai chien. Elle s’appelle Marguerite.' }),
    'plain-star': Object.freeze({ name: 'Étoile en papier de travers', blurb: 'Pliée à la main, un peu bancale et pleine de charme.' }),
    'no-topper': Object.freeze({ name: 'Pas de pointe de sapin', blurb: 'Laisse la pointe naturelle de l’arbre briller par elle-même.' }),
    'knitted-angel': Object.freeze({ name: 'Ange tricoté', blurb: 'Un petit gardien tout doux, cousu à la main.' }),
    'santa-hat-topper': Object.freeze({ name: 'Bonnet de Père Noël', blurb: 'Un bonnet rouge joyeux au sommet.' }),
    'oversized-bow': Object.freeze({ name: 'Nœud spectaculairement énorme', blurb: 'Plus de ruban que de sapin. Parfait.' }),
    'traffic-cone': Object.freeze({ name: 'Cône de signalisation', blurb: 'Le chantier du métro affirme que ce n’est pas homologué.' }),
    'candy-cane-topper': Object.freeze({ name: 'Sucre d’orge', blurb: 'Une canne rayée à la menthe poivrée pour la branche la plus haute.' }),
    'snowflake-topper': Object.freeze({ name: 'Flocon argenté', blurb: 'Un flocon délicat givré capte la lumière.' }),
    'lantern-topper': Object.freeze({ name: 'Petite lanterne de Noël', blurb: 'Une lanterne chaleureuse pour guider le chemin du retour.' }),
    'snow-globe-topper': Object.freeze({ name: 'Boule à neige', blurb: 'Une tempête entière dans une boule — ne secoue pas le sapin.' }),
    'ice-crown-topper': Object.freeze({ name: 'Couronne de glace', blurb: 'Digne de la monarque de la rue.' }),
    'starburst-topper': Object.freeze({ name: 'Feu d’artifice', blurb: 'Figé en pleine explosion, à l’instant exact du maximum de joie.' }),
    'trophy-topper': Object.freeze({ name: 'Trophée « Meilleur sapin »', blurb: 'Premier prix, chaque année, auto-attribué.' }),
    'classic-baubles': Object.freeze({ name: 'Boule vintage dépareillées', blurb: 'Un joyeux mélange sorti du grenier.' }),
    'gingerbread-set': Object.freeze({ name: 'Décorations en pain d’épices', blurb: 'De petites douceurs glacées, purement décoratives.' }),
    'folk-set': Object.freeze({ name: 'Décorations folkloriques en bois', blurb: 'Étoiles peintes et petits personnages en bois.' }),
    'bell-set': Object.freeze({ name: 'Petites clochettes', blurb: 'De minuscules clochettes dorées sur chaque branche.' }),
    'paper-set': Object.freeze({ name: 'Décorations en papier faites main', blurb: 'Pliées, découpées et joliment dépareillées.' }),
    'candy-set': Object.freeze({ name: 'Tourbillons de menthe', blurb: 'Des décorations à la menthe poivrée rouge et blanche.' }),
    'snowflake-set': Object.freeze({ name: 'Flocons givrés', blurb: 'De minuscules flocons blancs scintillent dans les branches.' }),
    'star-set': Object.freeze({ name: 'Ornements étoiles dorées', blurb: 'Une constellation de petites étoiles dorées.' }),
    'crystal-set': Object.freeze({ name: 'Pendentifs de cristal', blurb: 'Des gouttes de verre taillé qui jettent des arc-en-ciel sur la neige.' }),
    'acorn-set': Object.freeze({ name: 'Glands décoratifs', blurb: 'Pour le sapin qui se souvient d’avoir été une forêt.' }),
    'pinecone-set': Object.freeze({ name: 'Pommes de pin', blurb: 'Les cônes du même sapin d’où viennent ces ornements. Récursif.' }),
    'rubber-duck-set': Object.freeze({ name: 'Canards en caoutchouc', blurb: 'Personne ne se souvient de les avoir posés. Personne ne l’avouera.' }),
    'no-accessory': Object.freeze({ name: 'Tout simplement adorable', blurb: 'Le look d’origine, comme la nature l’a voulu.' }),
    'pal-scarf': Object.freeze({ name: 'Petite écharpe festive', blurb: 'Une écharpe douillette pour tout le voyage.' }),
    'jingly-collar': Object.freeze({ name: 'Collier à clochette', blurb: 'Un collier coloré avec une minuscule clochette dorée.' }),
    'pal-bow': Object.freeze({ name: 'Nœud festif', blurb: 'Un joli nœud qui va à tous les compagnons.' }),
    'pal-jumper': Object.freeze({ name: 'Pull de Noël taille compagnon', blurb: 'Un petit tricot avec un flocon très amusant.' }),
    'pal-earmuffs': Object.freeze({ name: 'Cache-oreilles duveteux', blurb: 'Des cache-oreilles tout doux pour garder les oreilles au chaud.' }),
    'pal-antlers': Object.freeze({ name: 'Petits bois de renne', blurb: 'Une paire de bois festifs, même pour un renne improbable.' }),
    'pal-cape': Object.freeze({ name: 'Cape d’hiver héroïque', blurb: 'Une petite cape pour un compagnon très courageux.' }),
    'pal-crown': Object.freeze({ name: 'Petite couronne dorée', blurb: 'Ils savent qu’ils sont rois. Ils l’ont toujours su.' }),
    'pal-garland': Object.freeze({ name: 'Guirlande scintillante', blurb: 'Un fil qui scintille et ne reste jamais bien enchevêtré.' }),
    'pal-wings': Object.freeze({ name: 'Ailes d’ange', blurb: 'Petites ailes, énormes ambitions.' }),
    'pal-monocle': Object.freeze({ name: 'Monocle distingué', blurb: 'On ne trottine pas sans monocle. Il insiste.' })
  })
});

// English canonical strings that are generated in code (damage reasons,
// trench signs, rest quips) are mapped to French here instead of rewriting
// every call site. Unknown strings fall back to the English original.
const I18N_EN_TO_FR = Object.freeze({
  'FELL IN TRENCH!': 'TOMBÉ DANS LA TRANCHÉE !',
  'HIT BY ONCOMING CAR!': 'PERCUTÉ PAR UNE VOITURE !',
  'TRAFFIC WARDEN FINE!': 'AMENDE DU GARDE !',
  'DOG TUGGED BRANCHES!': 'CHIEN A TIRÉ LES BRANCHES !',
  'BUMPED COMMUTER!': 'HEURTÉ UN PASSANT !',
  'FALLING DEBRIS!': 'DÉBRIS TOMBANTS !',
  'CLIPPED BY TRAM!': 'HEURTÉ PAR LE TRAM !',
  'TIMED PRESS SLAMMED YOU!': 'PRESSE CHRONO VOUS A ÉCRASÉ !',
  'HIT BY BARRIER CART!': 'HEURTÉ PAR LE CHARIOT !',
  'TANGLED DOG LEADS!': 'LAISSES EMMÊLÉES !',
  'CRUSHED BY SNOW!': 'ÉCRASÉ PAR LA NEIGE !',
  'BURIED IN SNOW!': 'ENSEVELI DANS LA NEIGE !',
  'RUNAWAY SLEDGE!': 'LUGE EMBALLÉE !',
  'FALLING PARCELS!': 'COLIS TOMBANTS !',
  'CHARGED BY REINDEER!': 'CHARGÉ PAR UN RENNE !',
  'FESTIVE PIPE': 'TUYAU FESTIF',
  'MARKET DRAIN': 'ÉGOUT DU MARCHÉ',
  'PINE PIPE': 'TUYAU DE PIN',
  'OLD TOWN DIG': 'FOUILLE VIEILLE VILLE',
  'COBBLE SEWER': 'ÉGOUT PAVÉ',
  'CABLE RUN': 'GAINE DE CÂBLES',
  'METRO DIG': 'FOUILLE DU MÉTRO',
  'WATER MAIN': 'CONDUITE D’EAU',
  'GAS PIPE': 'TUYAU DE GAZ',
  'ROADWORKS': 'TRAVAUX',
  'FROST DRAIN': 'ÉGOUT GELÉ',
  'SNOWY SEWER': 'ÉGOUT NEIGEUX',
  'ICE MAIN': 'CONDUITE DE GLACE',
  'CABLE WORK': 'TRAVAUX DE CÂBLES',
  'HOME HILL': 'COLLINE DU FOYER',
  "You said it wasn't that heavy.": 'Tu as dit que ce n’était pas si lourd.',
  'Are we nearly there?': 'On est bientôt arrivés ?',
  "Next year we're buying a plastic one.": 'L’année prochaine, on achète un en plastique.',
  "I can't feel my fingers.": 'Je ne sens plus mes doigts.',
  'Did you remember the tree stand?': 'Tu as pensé au pied du sapin ?',
  'Hey! Shoo!': 'Hé ! Va-t’en !',
  'Shoo! Back off!': 'Va-t’en ! Recule !',
  'Not the tree! Shoo!': 'Pas l’arbre ! Va-t’en !',
  'I just heard something pop.': 'Je viens d’entendre quelque chose craquer.',
  "You're taking the couch tonight.": 'Ce soir, tu dors sur le canapé.',
  'Hey! Watch the foliage.': 'Hé ! Attention au feuillage.',
  'Is the top bent, or is it just me?': 'La pointe est tordue, ou c’est moi ?',
  'Best two out of three?': 'Premier à deux victoires ?',
  "It's *not* yours yet!": 'Ce n’est pas encore à toi !',
  "We've been walking for ten minutes. Feels like an hour.": 'On marche depuis dix minutes. On dirait une heure.',
  'Whoa, whoa—got it!': 'Oups, oups — je l’ai !',
  'My heart just stopped.': 'Mon cœur vient de s’arrêter.'
});

let i18nMemoryLanguage = null;

function i18nReadStoredLanguage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(I18N_STORAGE_KEY);
    }
  } catch (error) {
    // Storage can be unavailable in private or restricted browsing contexts.
  }
  return i18nMemoryLanguage;
}

function i18nWriteStoredLanguage(language) {
  i18nMemoryLanguage = language;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(I18N_STORAGE_KEY, language);
    }
  } catch (error) {
    // Keep the in-memory choice even if persistent storage is blocked.
  }
}

function i18nDetectLanguage() {
  const stored = i18nReadStoredLanguage();
  if (I18N_SUPPORTED.includes(stored)) return stored;
  try {
    const browserLanguage = typeof navigator !== 'undefined' && navigator.language
      ? String(navigator.language).toLowerCase()
      : '';
    if (browserLanguage.startsWith('fr')) return 'fr';
  } catch (error) {
    // Fall through to English.
  }
  return 'en';
}

let currentLanguage = i18nDetectLanguage();

function getLanguage() {
  return currentLanguage;
}

function isFrench() {
  return currentLanguage === 'fr';
}

function tr(key, params) {
  const table = I18N_STRINGS[currentLanguage] || I18N_STRINGS.en;
  let text = table[key];
  if (text === undefined) text = I18N_STRINGS.en[key];
  if (text === undefined) return key;
  if (params && typeof params === 'object') {
    for (const name of Object.keys(params)) {
      text = text.split(`{${name}}`).join(String(params[name]));
    }
  }
  return text;
}

function translateEnglish(englishText) {
  if (currentLanguage !== 'fr') return englishText;
  return I18N_EN_TO_FR[englishText] || englishText;
}

// Game over advice, keyed by the same canonical damage reasons as above: one line
// on how to avoid whatever ended the run. A reason with no entry shows no tip.
const I18N_HAZARD_TIPS = Object.freeze({
  en: Object.freeze({
    'FELL IN TRENCH!': 'Jump right at the edge, and never when a rest is about to start.',
    'HIT BY ONCOMING CAR!': 'Wait at the kerb for the green light, then walk straight across.',
    'TRAFFIC WARDEN FINE!': 'Never jump on a crossing, even on green. Walk all the way across.',
    'DOG TUGGED BRANCHES!': 'Dogs run at you when you get close. Jump over them as they arrive.',
    'BUMPED COMMUTER!': 'Jump over people coming your way instead of squeezing past.',
    'FALLING DEBRIS!': 'It keeps falling on the same spot. Let one piece land, then hurry past.',
    'CLIPPED BY TRAM!': 'Jump onto the tram’s roof and ride it, rather than meeting it at street level.',
    'TIMED PRESS SLAMMED YOU!': 'Presses keep a steady beat. Let it slam and rise again, then run under.',
    'HIT BY BARRIER CART!': 'Barrier carts are low. Jump over them as they roll towards you.',
    'TANGLED DOG LEADS!': 'The dog walker has three dogs. Keep your distance, or jump over them.',
    'CRUSHED BY SNOW!': 'Snow trickles down just before a roof lets go. Move away from that spot.',
    'BURIED IN SNOW!': 'Falling snow spreads when it lands. Stay well clear of the trickle.',
    'RUNAWAY SLEDGE!': 'Sledges are fast but low. Jump just before one reaches you.',
    'FALLING PARCELS!': 'Hang back while the driver drops parcels, then collect them off the ground.',
    'CHARGED BY REINDEER!': 'You can clear a charging reindeer. Jump just before it reaches you.'
  }),
  fr: Object.freeze({
    'FELL IN TRENCH!': 'Sautez juste au bord, et jamais quand un repos est sur le point de commencer.',
    'HIT BY ONCOMING CAR!': 'Attendez le feu vert sur le trottoir, puis traversez en marchant.',
    'TRAFFIC WARDEN FINE!': 'Ne sautez jamais sur un passage piéton, même au vert. Traversez en marchant.',
    'DOG TUGGED BRANCHES!': 'Les chiens foncent sur vous quand vous approchez. Sautez par-dessus quand ils arrivent.',
    'BUMPED COMMUTER!': 'Sautez par-dessus les passants au lieu de forcer le passage.',
    'FALLING DEBRIS!': 'Ça tombe toujours au même endroit. Laissez un débris s’écraser, puis passez vite.',
    'CLIPPED BY TRAM!': 'Sautez sur le toit du tram et voyagez avec lui, plutôt que de le croiser dans la rue.',
    'TIMED PRESS SLAMMED YOU!': 'Les presses ont un rythme régulier. Laissez-la frapper et remonter, puis passez dessous.',
    'HIT BY BARRIER CART!': 'Les chariots sont bas. Sautez par-dessus quand ils roulent vers vous.',
    'TANGLED DOG LEADS!': 'Le promeneur a trois chiens. Gardez vos distances, ou sautez par-dessus.',
    'CRUSHED BY SNOW!': 'Un peu de neige coule juste avant qu’un toit ne lâche. Éloignez-vous de là.',
    'BURIED IN SNOW!': 'La neige s’étale en tombant. Restez bien à l’écart de là où elle coule.',
    'RUNAWAY SLEDGE!': 'Les luges sont rapides mais basses. Sautez juste avant qu’elles n’arrivent.',
    'FALLING PARCELS!': 'Restez en retrait pendant que le livreur perd ses colis, puis ramassez-les au sol.',
    'CHARGED BY REINDEER!': 'On peut sauter par-dessus un renne qui charge. Sautez juste avant qu’il n’arrive.'
  })
});

function getHazardTip(reason) {
  const tips = I18N_HAZARD_TIPS[currentLanguage] || I18N_HAZARD_TIPS.en;
  return tips[reason] || I18N_HAZARD_TIPS.en[reason] || '';
}

// Run effects (effects.js), by id: [name, what it does].
const I18N_EFFECTS = Object.freeze({
  en: Object.freeze({
    lowgrav: ['Low gravity', 'You jump higher and stay up longer.'],
    heavy: ['Heavy tree', 'Your jumps are lower and shorter.'],
    espresso: ['Double espresso', 'The carriers walk 30% faster.'],
    boots: ['Snow boots', 'The carriers walk 20% slower.'],
    spring: ['Spring boots', 'You can always jump once more in mid-air.'],
    ice: ['Ice rink', 'The whole street is slippery.'],
    norest: ['Full of energy', 'The carriers never need to rest.'],
    tired: ['Tired carriers', 'The carriers rest every 6 seconds instead of 10.'],
    swap: ['Swapped controls', 'Left goes right, and right goes left.'],
    canes: ['Candy cane rush', 'Five times as many candy canes.'],
    cocoafest: ['Cocoa festival', 'Twice as many cocoa stands.'],
    cocoaless: ['Cocoa shortage', 'Only one cocoa stand in each area.'],
    stars: ['Starry street', 'Three times as many shield stars.'],
    present: ['Early present', 'You start with 3 shields and 3 candy canes.'],
    golden: ['Golden baubles', 'Every bauble is worth double points.'],
    magnet: ['Bauble magnet', 'Baubles fly to you when you get close.'],
    shortstreak: ['Short streaks', 'You have 2.5 seconds to reach the next bauble instead of 5.'],
    dry: ['Dry tree', 'Every hit costs twice as many needles.'],
    needles: ['Dropping needles', 'The tree loses 1% every 5 seconds, but only a hit can end the run.'],
    evergreen: ['Evergreen', 'The tree grows back 1% every 4 seconds.'],
    giant: ['Giant tree', 'The tree is much bigger, so it is easier to hit.'],
    glass: ['Glass tree', 'One hit without a shield ends the run.'],
    fast: ['Hurried street', 'Dogs, people and traffic move 40% faster.'],
    sleepy: ['Sleepy street', 'Dogs, people and traffic move 40% slower.'],
    dogs: ['Dog day', 'Twice as many dogs.'],
    crowds: ['Big crowds', 'Twice as many people in the street.'],
    rush: ['Rush hour', 'More cars, and shorter green lights.'],
    wardenoff: ['Warden’s day off', 'You can jump on crossings without a fine.'],
    icicles: ['Icicle alert', 'Icicles fall in every area.'],
    roadworks: ['Roadworks', 'More pits to jump over.'],
    frenzy: ['Event frenzy', 'A street event every 15 to 20 seconds.'],
    reindeer: ['Reindeer stampede', 'Every street event is a charge of reindeer.'],
    wind: ['Stormy day', 'Gusts of wind push you in every area.'],
    onebiome: ['One area only', 'A single area fills the route up to the Home Stretch.'],
    sprint: ['Sprint', 'The route is about half as long.'],
    marathon: ['Marathon', 'The route is 60% longer.'],
    powercut: ['Power cut', 'You only see the street close to you.'],
    hidden: ['Hidden display', 'No gauges on screen, so keep track of your tree and shields.']
  }),
  fr: Object.freeze({
    lowgrav: ['Faible gravité', 'Vous sautez plus haut et plus longtemps.'],
    heavy: ['Sapin lourd', 'Vos sauts sont plus bas et plus courts.'],
    espresso: ['Double expresso', 'Les porteurs marchent 30 % plus vite.'],
    boots: ['Bottes de neige', 'Les porteurs marchent 20 % moins vite.'],
    spring: ['Bottes à ressort', 'Vous pouvez toujours sauter une fois de plus en l’air.'],
    ice: ['Patinoire', 'Toute la rue est glissante.'],
    norest: ['En pleine forme', 'Les porteurs n’ont jamais besoin de repos.'],
    tired: ['Porteurs fatigués', 'Les porteurs se reposent toutes les 6 secondes au lieu de 10.'],
    swap: ['Commandes inversées', 'Gauche va à droite, et droite va à gauche.'],
    canes: ['Pluie de sucres d’orge', 'Cinq fois plus de sucres d’orge.'],
    cocoafest: ['Fête du cacao', 'Deux fois plus de stands de cacao.'],
    cocoaless: ['Pénurie de cacao', 'Un seul stand de cacao par quartier.'],
    stars: ['Rue étoilée', 'Trois fois plus d’étoiles de bouclier.'],
    present: ['Cadeau en avance', 'Vous commencez avec 3 boucliers et 3 sucres d’orge.'],
    golden: ['Boules en or', 'Chaque boule rapporte le double de points.'],
    magnet: ['Aimant à boules', 'Les boules volent vers vous quand vous approchez.'],
    shortstreak: ['Séries courtes', 'Vous avez 2,5 secondes pour atteindre la boule suivante au lieu de 5.'],
    dry: ['Sapin sec', 'Chaque coup coûte deux fois plus d’aiguilles.'],
    needles: ['Aiguilles qui tombent', 'Le sapin perd 1 % toutes les 5 secondes, mais seul un coup peut mettre fin à la partie.'],
    evergreen: ['Toujours vert', 'Le sapin regagne 1 % toutes les 4 secondes.'],
    giant: ['Sapin géant', 'Le sapin est bien plus gros, donc plus facile à toucher.'],
    glass: ['Sapin de verre', 'Un seul coup sans bouclier met fin à la partie.'],
    fast: ['Rue pressée', 'Les chiens, les passants et la circulation vont 40 % plus vite.'],
    sleepy: ['Rue endormie', 'Les chiens, les passants et la circulation vont 40 % moins vite.'],
    dogs: ['Jour des chiens', 'Deux fois plus de chiens.'],
    crowds: ['Grande foule', 'Deux fois plus de passants dans la rue.'],
    rush: ['Heure de pointe', 'Plus de voitures, et des feux verts plus courts.'],
    wardenoff: ['Agent en congé', 'Vous pouvez sauter sur les passages piétons sans amende.'],
    icicles: ['Alerte aux stalactites', 'Des stalactites tombent dans tous les quartiers.'],
    roadworks: ['Travaux', 'Plus de tranchées à sauter.'],
    frenzy: ['Avalanche d’événements', 'Un événement de rue toutes les 15 à 20 secondes.'],
    reindeer: ['Ruée de rennes', 'Chaque événement de rue est une charge de rennes.'],
    wind: ['Jour de tempête', 'Des rafales vous poussent dans tous les quartiers.'],
    onebiome: ['Un seul quartier', 'Un seul quartier remplit le parcours jusqu’à la dernière ligne droite.'],
    sprint: ['Sprint', 'Le parcours est environ deux fois plus court.'],
    marathon: ['Marathon', 'Le parcours est 60 % plus long.'],
    powercut: ['Panne de courant', 'Vous ne voyez que la rue tout près de vous.'],
    hidden: ['Affichage caché', 'Aucune jauge à l’écran : surveillez votre sapin et vos boucliers.']
  })
});

function getEffectText(id) {
  const [name, text] = (I18N_EFFECTS[currentLanguage] || I18N_EFFECTS.en)[id];
  return { name, text };
}

// Contextual rest quips (50 lines): both languages live here, keyed by the
// situation the carriers are in when a mandatory rest starts — a low tree,
// the biome they have reached, or a traffic warden closing in. rest-animations.js
// only picks the category and a pool index with the seeded rest RNG (so the
// same seed replays the same line in either language); the wording itself is
// defined below in English and French so a language switch needs no data change.
const I18N_REST_CONTEXT_QUIPS = Object.freeze({
  en: Object.freeze({
    lowFullness: Object.freeze([
      "It's… very airy now.",
      'The lights will show up better.',
      'You can see straight through it.',
      "It's mostly trunk and optimism.",
      'Fewer branches. Less to carry.',
      "We've trimmed it. Very avant-garde.",
      "At this rate it's a climbing frame.",
      'The baubles are doing all the work.',
      "Good thing it travels light now.",
      'Half a tree, twice the draught.'
    ]),
    market: Object.freeze([
      "Mind the shoppers — and their presents!",
      'It smells of cinnamon out here.',
      "Everyone's carrying something. Ours is biggest.",
      "We're not stopping. No more ornaments.",
      'Careful — that stall cost more than the tree.',
      'Mulled wine everywhere. Stay focused.'
    ]),
    oldtown: Object.freeze([
      "Mind the tram tracks — they're slippery.",
      "One more arch and we're through.",
      'These cobbles have it in for us.',
      'Lovely street. Shame about the tram.',
      'Heads down — low arch coming.',
      'That bell means move. Now.'
    ]),
    metro: Object.freeze([
      'That hole was not here yesterday.',
      'Mind the barriers. And the holes.',
      'Who dug this street? Beavers?',
      'That press has terrible timing.',
      'Hi-vis makes everything look official.',
      "Don't trust anything that moves here.",
      "We're nearly through the dig.",
      'Concrete, cones, and regret.'
    ]),
    frostbite: Object.freeze([
      'My breath is freezing mid-air.',
      'If I stop moving, I turn into a statue.',
      'The wind is doing the carrying today.',
      'Ice goes here now. We just walk on it.',
      'Stay warm. Stay upright. Largely.',
      'That gust nearly took the tree sightseeing.'
    ]),
    home: Object.freeze([
      'Nobody mentioned a hill.',
      'Not on this street. Hold on.',
      'I can see our house from here.',
      'Home. Proper home. Nearly.',
      'Someone put a hill between us and home.',
      'Keep going — I can smell the cocoa.',
      'Neighbours are cheering. No pressure.',
      'Almost there. Mind the final slope.'
    ]),
    warden: Object.freeze([
      'Act casual.',
      'Warden. Nobody move.',
      'We did not just jump that crossing.',
      'Whistle means walk. Walking. Casually.',
      'Hi-vis. Running is not an option. Smile.',
      'Perfectly innocent tree transport.'
    ])
  }),
  fr: Object.freeze({
    lowFullness: Object.freeze([
      'Il est… très aéré, maintenant.',
      'Les lumières ressortiront mieux, comme ça.',
      'On peut voir au travers.',
      'Il ne reste que le tronc et l’optimisme.',
      'Moins de branches. Moins à porter.',
      'On l’a taillé. Très avant-garde.',
      'À ce rythme, c’est un cadre à grimper.',
      'Les boules font tout le travail, là.',
      'Heureusement qu’il voyage léger, maintenant.',
      'Un demi-sapin, deux fois plus de courants d’air.'
    ]),
    market: Object.freeze([
      'Attention aux clients — et à leurs cadeaux !',
      'Ça sent la cannelle, par ici.',
      'Tout le monde porte quelque chose. Nous, le plus gros.',
      'On ne s’arrête pas. Pas d’autres décorations.',
      'Attention — cet étal a coûté plus cher que le sapin.',
      'Du vin chaud partout. Restons concentrés.'
    ]),
    oldtown: Object.freeze([
      'Attention aux rails du tram — c’est glissant.',
      'Encore une arche et on passe.',
      'Ces pavés nous en veulent.',
      'Jolie rue. Dommage pour le tram.',
      'Tête baissée — arche basse devant.',
      'Cette cloche veut dire : bougez. Maintenant.'
    ]),
    metro: Object.freeze([
      'Ce trou n’était pas là hier.',
      'Attention aux barrières. Et aux trous.',
      'Qui a creusé cette rue ? Des castors ?',
      'Cette presse a un sens du timing affreux.',
      'Le gilet fluo donne un air très officiel.',
      'Ne fais confiance à rien de ce qui bouge ici.',
      'On est presque sortis de la fouille.',
      'Béton, cônes et regrets.'
    ]),
    frostbite: Object.freeze([
      'Mon souffle gèle en plein air.',
      'Si je m’arrête, je deviens une statue.',
      'C’est le vent qui porte, aujourd’hui.',
      'La glace a pris la rue. On marche dessus.',
      'Reste au chaud. Reste debout. À peu près.',
      'Cette rafale a failli emmener le sapin en balade.'
    ]),
    home: Object.freeze([
      'Personne n’a parlé de colline.',
      'Pas dans cette rue. Attends.',
      'Je vois notre maison d’ici.',
      'La maison. La vraie maison. Presque.',
      'Quelqu’un a mis une colline entre nous et la maison.',
      'Continue — je sens le cacao.',
      'Les voisins encouragent. Zéro pression.',
      'Presque arrivés. Attention à la dernière pente.'
    ]),
    warden: Object.freeze([
      'Fais comme si de rien n’était.',
      'Le garde. Personne ne bouge.',
      'On n’a pas sauté ce passage, hein.',
      'Le sifflet veut dire marcher. On marche. Normalement.',
      'Gilet fluo. Courir est exclu. Souris.',
      'Transport de sapin parfaitement innocent.'
    ])
  })
});

function getRestContextQuips(category) {
  const table = I18N_REST_CONTEXT_QUIPS[currentLanguage] || I18N_REST_CONTEXT_QUIPS.en;
  return table[category] || I18N_REST_CONTEXT_QUIPS.en[category] || [];
}

function getRestContextCategories() {
  return Object.keys(I18N_REST_CONTEXT_QUIPS.en);
}

function formatScore(value) {
  try {
    return Number(value).toLocaleString(currentLanguage === 'fr' ? 'fr-FR' : 'en-US');
  } catch (error) {
    return String(value);
  }
}

function getBiomeName(biomeOrLevel) {
  if (!biomeOrLevel) return '';
  const id = biomeOrLevel.biomeId || biomeOrLevel.id;
  if (id && I18N_STRINGS.en[`biome.${id}`]) return tr(`biome.${id}`);
  if (biomeOrLevel.name === 'Seeded Level') return tr('biome.seeded');
  return biomeOrLevel.name || '';
}

function getBiomeClearMessage(biomeOrLevel) {
  if (!biomeOrLevel) return '';
  const id = biomeOrLevel.biomeId || biomeOrLevel.id;
  if (id && I18N_STRINGS.en[`biome.${id}.clear`]) return tr(`biome.${id}.clear`);
  const message = biomeOrLevel.clearMessage || '';
  const seededMatch = String(message).match(/^Seed (.+) cleared!/);
  if (seededMatch) return tr('biome.seededClear', { seed: seededMatch[1] });
  return message;
}

function getStreetEventName(def) {
  if (!def) return '';
  const key = `event.${def.id}.name`;
  return I18N_STRINGS.en[key] ? tr(key) : (def.name || '');
}

function getStreetEventHint(def) {
  if (!def) return '';
  const key = `event.${def.id}.hint`;
  return I18N_STRINGS.en[key] ? tr(key) : (def.hint || '');
}

function getCosmeticName(item) {
  if (!item) return '';
  const fr = I18N_COSMETICS.fr[item.id];
  if (currentLanguage === 'fr' && fr) return fr.name;
  return item.name || '';
}

function getCosmeticBlurb(item) {
  if (!item) return '';
  const fr = I18N_COSMETICS.fr[item.id];
  if (currentLanguage === 'fr' && fr) return fr.blurb;
  return item.blurb || '';
}

function getRarityName(rarity) {
  const key = `rarity.${rarity}`;
  return I18N_STRINGS.en[key] ? tr(key) : (rarity || '');
}

function getBaubleColorName(color) {
  const name = typeof color === 'string' ? color : (color && color.name);
  if (!name) return '';
  const key = `color.${name}`;
  return I18N_STRINGS.en[key] ? tr(key) : name;
}

function getDifficultyName(difficulty) {
  if (!difficulty) return '';
  const name = typeof difficulty === 'string' ? difficulty : difficulty.name;
  const key = `difficultyName.${name}`;
  return I18N_STRINGS.en[key] ? tr(key) : (name || '');
}

function i18nSetText(id, text) {
  if (typeof document === 'undefined' || !document.getElementById) return;
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function i18nSetHtml(id, html) {
  if (typeof document === 'undefined' || !document.getElementById) return;
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

function i18nSetAttr(id, attr, value) {
  if (typeof document === 'undefined' || !document.getElementById) return;
  const el = document.getElementById(id);
  if (!el) return;
  if (typeof el.setAttribute === 'function') el.setAttribute(attr, value);
  else el[attr] = value;
}

// Static menu text, keyed by element id so the same code works in the
// browser and in the DOM-free test harness (which has no querySelectorAll).
const I18N_STATIC_TEXT = Object.freeze([
  ['startSubtitle', 'start.subtitle'],
  ['startBtn', 'start.startBtn'],
  ['remixBtn', 'start.remixBtn'],
  ['startGoalTree', 'start.goalTree'],
  ['startGoalRest', 'start.goalRest'],
  ['startGoalCross', 'start.goalCross'],
  ['howToPlayBtn', 'howTo.btn'],
  ['pauseHowToPlayBtn', 'howTo.btn'],
  ['howToPlayTitle', 'howTo.title'],
  ['howToControlsTitle', 'howTo.controls'],
  ['howToDangersTitle', 'howTo.dangers'],
  ['howToPickupsTitle', 'howTo.pickups'],
  ['howToExtrasTitle', 'howTo.extras'],
  ['howToPlayCloseBtn', 'howTo.closeBtn'],
  ['installAppBtn', 'start.installBtn'],
  ['difficultyLabelText', 'difficulty.label'],
  ['difficultyEasy', 'difficulty.easy'],
  ['difficultyNormal', 'difficulty.normal'],
  ['difficultyHard', 'difficulty.hard'],
  ['difficultyNightmare', 'difficulty.nightmare'],
  ['difficultyHelpless', 'difficulty.helpless'],
  ['seededLabel', 'start.seededLabel'],
  ['generateLevelBtn', 'start.generateBtn'],
  ['seedHint', 'start.seedHint'],
  ['wardrobeTitle', 'wardrobe.title'],
  ['wardrobeHint', 'wardrobe.hint'],
  ['outfitSectionTitle', 'wardrobe.outfitsTitle'],
  ['treeSectionTitle', 'wardrobe.treesTitle'],
  ['companionSectionTitle', 'wardrobe.companionsTitle'],
  ['topperSectionTitle', 'wardrobe.topperTitle'],
  ['baubleSetSectionTitle', 'wardrobe.baubleSetTitle'],
  ['companionAccessorySectionTitle', 'wardrobe.companionAccessoryTitle'],
  ['companionSectionHint', 'wardrobe.companionsHint'],
  ['wardrobeCloseBtn', 'wardrobe.doneBtn'],
  ['wardrobeMenuBtn', 'pause.menuBtn'],
  ['settingsBtn', 'settings.btn'],
  ['pauseSettingsBtn', 'settings.btn'],
  ['settingsTitle', 'settings.title'],
  ['settingsHint', 'settings.hint'],
  ['mainVolumeLabel', 'settings.mainVolume'],
  ['sfxVolumeLabel', 'settings.sfxVolume'],
  ['musicVolumeLabel', 'settings.musicVolume'],
  ['settingsSoundTitle', 'settings.sound'],
  ['muteToggleLabel', 'settings.mute'],
  ['settingsGameTitle', 'settings.game'],
  ['reduceShakeLabel', 'settings.reduceShake'],
  ['hideCampaignLabel', 'settings.hideCampaign'],
  ['hideCampaignHint', 'settings.hideCampaignHint'],
  ['settingsLanguageLabel', 'settings.language'],
  ['settingsCloseBtn', 'settings.closeBtn'],
  ['pauseTreeLabel', 'pause.statTree'],
  ['pauseBaublesLabel', 'pause.statBaubles'],
  ['pauseTimeLabel', 'pause.statTime'],
  ['runExitCancelBtn', 'runExit.cancelBtn'],
  ['wardrobeTrialClearBtn', 'wardrobe.tryClear'],
  ['wTab-outfit', 'wardrobe.tab.outfit'],
  ['wTab-tree', 'wardrobe.tab.tree'],
  ['wTab-topper', 'wardrobe.tab.topper'],
  ['wTab-baubleSet', 'wardrobe.tab.baubleSet'],
  ['wTab-companion', 'wardrobe.tab.companion'],
  ['wTab-companionAccessory', 'wardrobe.tab.companionAccessory'],
  ['pauseTitle', 'pause.title'],
  ['resumeBtn', 'pause.resumeBtn'],
  ['restartPausedBtn', 'pause.restartBtn'],
  ['backToMenuBtn', 'pause.menuBtn'],
  ['levelCompleteMenuBtn', 'pause.menuBtn'],
  ['gameOverMenuBtn', 'pause.menuBtn'],
  ['victoryMenuBtn', 'pause.menuBtn'],
  ['victoryMenuBtnFinale', 'pause.menuBtn'],
  ['retryBtn', 'gameOver.retryBtn'],
  ['gameOverTitle', 'gameOver.title'],
  ['skipFinaleBtn', 'victory.skipBtn'],
  ['perfectBadge', 'victory.perfectBadge'],
  ['newRecordNotice', 'victory.newRecord'],
  ['statTreeLabel', 'victory.statTree'],
  ['statBaublesLabel', 'victory.statBaubles'],
  ['statTimeLabel', 'victory.statTime'],
  ['statExtraLabel', 'victory.statExtra'],
  ['statComboLabel', 'victory.statCombo'],
  ['statStarLabel', 'victory.statStar'],
  ['statTotalLabel', 'victory.statTotal'],
  ['playAgainBtn', 'victory.playAgainBtn'],
  ['newSeededLevelBtn', 'victory.newSeededBtn'],
  ['challengeTitle', 'challenge.title'],
  ['challengePlayBtn', 'challenge.playBtn'],
  ['challengeMenuBtn', 'pause.menuBtn'],
  ['pauseBtn', 'pauseBtn'],
  ['calendarBtn', 'start.calendarBtn'],
  ['calendarTitle', 'calendar.title'],
  ['calendarHint', 'calendar.hint'],
  ['calendarPastHint', 'calendar.pastHint'],
  ['calendarPlayBtn', 'calendar.playBtn'],
  ['calendarCloseBtn', 'pause.menuBtn'],
  ['customBtn', 'start.customBtn'],
  ['customTitle', 'custom.title'],
  ['customRouteLabel', 'custom.route'],
  ['customRouteCampaign', 'custom.routeCampaign'],
  ['customRouteSeeded', 'custom.routeSeeded'],
  ['customPlayBtn', 'custom.playBtn'],
  ['customShareBtn', 'custom.shareBtn'],
  ['customCloseBtn', 'pause.menuBtn'],
  ['customSection-movement', 'custom.section.movement'],
  ['customSection-pickups', 'custom.section.pickups'],
  ['customSection-tree', 'custom.section.tree'],
  ['customSection-street', 'custom.section.street'],
  ['customSection-route', 'custom.section.route']
]);

const I18N_LANGUAGE_BUTTON_IDS = Object.freeze([
  'settingsLanguageBtn'
]);

const I18N_ROADMAP = Object.freeze([
  ['roadmapLevel1', 'roadmap.market', 'roadmap.market.desc'],
  ['roadmapLevel2', 'roadmap.oldtown', 'roadmap.oldtown.desc'],
  ['roadmapLevel3', 'roadmap.metro', 'roadmap.metro.desc'],
  ['roadmapLevel4', 'roadmap.frostbite', 'roadmap.frostbite.desc'],
  ['roadmapLevel5', 'roadmap.home', 'roadmap.home.desc']
]);

function updateLanguageButtons() {
  const label = currentLanguage === 'fr' ? tr('language.toEnglish') : tr('language.toFrench');
  const aria = currentLanguage === 'fr' ? tr('language.ariaToEnglish') : tr('language.ariaToFrench');
  for (const id of I18N_LANGUAGE_BUTTON_IDS) {
    i18nSetText(id, label);
    i18nSetAttr(id, 'aria-label', aria);
  }
}

function applyTranslations() {
  if (typeof document === 'undefined') return;
  try {
    if (document.documentElement) document.documentElement.lang = currentLanguage;
  } catch (error) {
    // Test harness documents have no documentElement; ignore.
  }
  try {
    if (typeof document.title === 'string') document.title = tr('document.title');
  } catch (error) {
    // Ignore.
  }

  for (const [id, key] of I18N_STATIC_TEXT) i18nSetText(id, tr(key));

  // Roadmap: level label + biome name + description for each of the 5 biomes.
  const roadmapIds = ['market', 'oldtown', 'metro', 'frostbite', 'home'];
  I18N_ROADMAP.forEach(([levelId, nameKey, descKey], index) => {
    i18nSetText(levelId, tr('roadmap.level', { n: index + 1 }));
    const biomeId = roadmapIds[index];
    i18nSetText(`roadmapName${index + 1}`, tr(`biome.${biomeId}`));
    i18nSetText(`roadmapDesc${index + 1}`, tr(descKey));
  });

  // How to Play panel (the controls are HTML so their <kbd> keycaps survive).
  const howTo = I18N_HOW_TO[currentLanguage] || I18N_HOW_TO.en;
  for (const [id, [name, keyboard, touch]] of Object.entries(howTo.controls)) {
    i18nSetText(`howToControl-${id}`, name);
    i18nSetHtml(`howToKeys-${id}`, keyboard);
    i18nSetHtml(`howToTouch-${id}`, touch);
  }
  for (const [id, [title, text]] of Object.entries(howTo.cards)) {
    i18nSetText(`howToTitle-${id}`, title);
    i18nSetText(`howToText-${id}`, text);
  }

  // Attributes.
  i18nSetAttr('gameCanvas', 'aria-label', tr('canvas.ariaLabel'));
  i18nSetText('gameInstructions', tr('canvas.instructions'));
  i18nSetAttr('pauseBtn', 'aria-label', tr('pauseBtn.ariaLabel'));
  i18nSetAttr('btnLeft', 'aria-label', tr('touch.left'));
  i18nSetAttr('btnRight', 'aria-label', tr('touch.right'));
  i18nSetAttr('btnJump', 'aria-label', tr('touch.jump'));
  i18nSetAttr('levelSeedInput', 'placeholder', tr('start.seedPlaceholder'));
  i18nSetAttr('customSeedInput', 'placeholder', tr('start.seedPlaceholder'));
  i18nSetAttr('calendarPrevBtn', 'aria-label', tr('calendar.prev'));
  i18nSetAttr('calendarNextBtn', 'aria-label', tr('calendar.next'));
  i18nSetAttr('muteBtn', 'title', currentLanguage === 'fr' ? 'Activer ou couper le son (M)' : 'Toggle Sound (M)');

  updateLanguageButtons();

  // Dynamic labels that are rendered by other modules.
  try {
    if (typeof sfx !== 'undefined' && sfx && typeof sfx.muted === 'boolean') {
      i18nSetText('muteBtn', sfx.muted ? tr('mute.off') : tr('mute.on'));
    }
  } catch (error) {
    // sfx may not exist yet during the first apply.
  }
  try {
    if (typeof refreshTitleScreen === 'function') refreshTitleScreen();
  } catch (error) {
    // progress.js may not be loaded yet during the first apply.
  }
  try {
    if (typeof refreshWardrobeButton === 'function') refreshWardrobeButton();
  } catch (error) {
    // wardrobe.js may not be loaded yet during the first apply.
  }
  try {
    if (typeof refreshDailyChallengeButton === 'function') refreshDailyChallengeButton();
  } catch (error) {
    // daily-challenge.js may not be loaded yet during the first apply.
  }
  try {
    if (typeof refreshFeatsButton === 'function') refreshFeatsButton();
    if (typeof renderFeatsScreen === 'function' && typeof document !== 'undefined' && document.getElementById) {
      const featsOverlay = document.getElementById('featsOverlay');
      if (featsOverlay && !featsOverlay.classList.contains('hidden')) renderFeatsScreen();
    }
  } catch (error) {
    // feats.js may not be loaded yet during the first apply.
  }
  try {
    if (typeof renderWardrobe === 'function' && typeof document !== 'undefined' && document.getElementById) {
      const wardrobeOverlay = document.getElementById('wardrobeOverlay');
      if (wardrobeOverlay && !wardrobeOverlay.classList.contains('hidden')) renderWardrobe();
    }
  } catch (error) {
    // Ignore.
  }
  try {
    if (typeof refreshPauseSummary === 'function' && typeof gameState !== 'undefined' && gameState === 'PAUSED') {
      refreshPauseSummary();
    }
  } catch (error) {
    // boot.js may not be loaded yet during the first apply.
  }
  try {
    // Result screens (victory, game over, level gate) keep their run data and
    // re-render their dynamic copy in the newly selected language.
    if (typeof refreshEndScreenLanguage === 'function') refreshEndScreenLanguage();
  } catch (error) {
    // street-events.js may not be loaded yet during the first apply.
  }
}

function setLanguage(language) {
  if (!I18N_SUPPORTED.includes(language)) return false;
  currentLanguage = language;
  i18nWriteStoredLanguage(language);
  applyTranslations();
  return true;
}

function toggleLanguage() {
  return setLanguage(currentLanguage === 'fr' ? 'en' : 'fr');
}

function wireLanguageButtons() {
  for (const id of I18N_LANGUAGE_BUTTON_IDS) {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const btn = document.getElementById(id);
    if (btn && typeof btn.addEventListener === 'function') {
      btn.addEventListener('click', () => {
        try {
          if (typeof sfx !== 'undefined' && sfx && typeof sfx.unlock === 'function') sfx.unlock();
        } catch (error) {
          // Audio unlock is best-effort.
        }
        toggleLanguage();
      });
    }
  }
}

if (typeof window !== 'undefined') {
  window.TinselI18n = {
    getLanguage,
    setLanguage,
    toggleLanguage,
    tr,
    translateEnglish,
    formatScore,
    getBiomeName,
    getBiomeClearMessage,
    getStreetEventName,
    getStreetEventHint,
    getRestContextQuips,
    getRestContextCategories,
    getCosmeticName,
    getCosmeticBlurb,
    getRarityName,
    getBaubleColorName,
    getDifficultyName,
    applyTranslations,
    supported: I18N_SUPPORTED
  };
}

// Apply the stored/detected language as soon as this script loads. Later
// scripts (wardrobe, boot) re-apply via refresh hooks, so the first pass
// only needs to cover static text that already exists in the DOM.
applyTranslations();
wireLanguageButtons();
