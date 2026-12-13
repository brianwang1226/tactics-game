# Ember Wardens

A turn-based tactics game for the make.fun bounty
[Make the best turn-based tactics game](https://make.fun/c/best-turn-based-tactics-game-20261213-1600).

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/brianwang1226/tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/brianwang1226/tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Four wardens hold the last lantern of Cindral against the Gloam. You fight
on a grid, one unit at a time, in speed order: move into position, strike
from range, mend the hurt, and mind the turn order bar — the Gloam moves
right after you do. Three missions end the story: the river crossing, the
hollow wood, and the Hollow King himself, who calls hounds to his side.

## Play

Run with `node main.ts` to hand the game in (it writes game/, screenshots/
and dossier.json to `/output`), or play it locally:

```
node serve.ts
# open http://localhost:8080
```

Click a warden to see its move range (blue) and targets (red) · click a blue
tile to move · click a red-ringed foe to attack · Space — end turn ·
1–4 — select a warden · Esc — deselect · R — restart mission · M — mute ·
H — help.

Sounds are synthesised WebAudio; no audio files, no network, no library.

## The squad

- **Bram, Vanguard** — holds the line: 30 HP, close range, heavy hits.
- **Wren, Ranger** — shoots 4 tiles out, fast on her feet.
- **Ash, Ember Mage** — fire that scorches neighbours of its target.
- **Luma, Cleric** — mends hurt allies from 2 tiles away.

## The field

Forest gives +1 defence, lanterns heal allies standing beside them, water
and stone block the way (wisps fly over water). Five Gloam kinds hunt you:
hounds, brutes, spitters, wisps, and the Hollow King.

## Structure

- `game/src/config.js` — tuning, palette, units, maps
- `game/src/random.js` — seeded randomness
- `game/src/world.js` — the rules: grid, movement, combat, turn order, enemy AI, missions
- `game/src/render.js` — all drawing: grid, ranges, units, turn order, panels
- `game/src/input.js` — keyboard and mouse input
- `game/src/audio.js` — synthesised sounds
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — boot and game loop
