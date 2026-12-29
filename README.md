# Button & Broom: Granite Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/lili09-li/button-and-broom/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/lili09-li/button-and-broom/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match for the make.fun bounty
[Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125).
Built fresh for that round; original idea, art, sounds and names.

![Title screen over the sheet: the house, both teams' stones and a brush trail](screenshots/1-start.jpg)

## The match

Four ends against **Mara the Skip**, eight stones each per end, alternating
throws. Whoever holds the **hammer** throws last; score an end and the
hammer passes to your opponent, blank it and the hammer stays. The whole
sheet is on screen at once — hack, hog lines, house, back line — with the
end, the score and the hammer always in the top bar and a per-end
scoreboard down the side.

- **Real curling decisions:** guards, draws to the button, freezes and
  takeouts all work, because the stones do: friction, late-grip curl from
  the turn you put on the handle, elastic stone-on-stone collisions with
  roll-off, hog-line and back-line removal, and closest-stone scoring.
- **Sweeping matters:** hold the mouse or `SPACE` (or wiggle the mouse)
  while your stone slides and the brooms polish a visible trail ahead of
  it — the stone runs farther *and* holds straighter, exactly the trade-off
  a real skip shouts about. Ice spray flies off the brush.
- **Mara calls her shots:** she reads the house and announces a centre
  guard, a draw inside yours, or a takeout when she's behind late in the
  end — then throws it with human-sized error, steadier on her last stones.
- **Readable aiming:** a dotted predicted path (curl included) and a
  resting-place ring, a weight meter marked guard / draw / takeout, and a
  turn indicator. Fine-tune with the arrow keys.
- **Sound from thin air:** granite rumble that follows the fastest stone,
  takeout clacks, sweep swish and end-of-end chimes, all synthesised with
  WebAudio. No audio files.

![Mid-end: sweeping a draw toward a house full of crimson and teal stones](screenshots/2-play.jpg)
![Takeout weight, brush trail behind, Mara's counting stone in the crosshairs](screenshots/3-sweep.jpg)
![End scored: counting stones ringed in gold, scoreboard updated](screenshots/4-end.jpg)

## How to play

- **Mouse:** move to aim · hold and release to throw (release at the weight
  you want) · hold while your stone slides to sweep.
- **Keyboard:** `A`/`D` set the turn (curl) · `↑`/`↓` weight · `←`/`→` fine
  aim · `SPACE` hold/release to throw, hold to sweep · `R` restart ·
  `M` mute.
- Closest stone to the button scores one for each of that team's stones
  beating the opponent's best. Most points after four ends wins.

## Run it

Static files, no network, no build step:

```sh
cd game && python3 -m http.server 8080   # then open http://localhost:8080
```

Or hand it in the make.fun way (Node 22):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Deterministic screenshot scenes: `?shot=start|play|sweep|end&seed=1`
(see `shots.json`).

## Layout

- `game/src/config.js` — sheet geometry, teams, physics constants
- `game/src/physics.js` — friction, curl, sweeping, collisions, scoring
- `game/src/ai.js` — Mara's shot-calling
- `game/src/render.js` — pebbled ice, house, stones, trails, HUD, scoreboard
- `game/src/audio.js` — WebAudio-synthesised rumble, clacks and swish
- `game/src/main.js` — match state, input, turn flow, screenshot scenes
- `game/src/rng.js` — seeded PRNG for reproducible scenes
- `main.ts` + `vendor/makefun-game.ts` — make.fun dossier hand-in
- `screenshots/` — real renders (start, play, sweep, end)

## License

MIT — see `LICENSE`.
