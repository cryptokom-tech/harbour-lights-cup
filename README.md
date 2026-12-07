# Harbour Lights Cup

![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)
![rank](https://make.fun/badge/best-soccer-game-20261207-1600/cryptokom-tech/harbour-lights-cup/rank.svg)
![reward](https://make.fun/badge/best-soccer-game-20261207-1600/cryptokom-tech/harbour-lights-cup/reward.svg)

An original five-a-side soccer game, entered in make.fun's
[best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

Under the harbour lights, Ember Rovers meet the Tidebreakers for a two-minute
cup tie. Five a side, one ball, one cup. Pass your way up the pitch, shoot
while the goal is open, and mind your stamina — a tired winger cannot chase
a breakaway.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```
node serve.ts
```

Then visit http://localhost:8080. The game runs entirely from static files —
no network requests, no build step.

- Move with WASD or the arrow keys. The gold ring marks the Rover you steer;
  it switches to the Rover nearest the ball.
- SPACE shoots at the Tidebreakers' goal — a shot rises as it flies.
  X, or a click on the pitch, passes toward a teammate in that direction.
- SHIFT sprints, and drains the stamina bar under your player's feet.
- P pauses, M mutes, R restarts. The clock runs two minutes; most goals wins.

## The match in short

Keepers hold their line and charge a fast ball. Defenders press the carrier
and drop goal-side. Forwards make runs past the defence and shoot in range.
Throw-ins, corners and goal kicks restart play after the ball leaves the
pitch, the crowd jumps when a goal goes in, and full time brings the result
card and a rematch.

## Layout

- `game/` — the playable game (canvas, no assets to load)
- `game/src/` — one job per file: config, state, physics, AI, input, audio,
  rendering, HUD, screenshot staging, boot
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output and writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun's dossier library, copied unchanged
- `screenshots/` — real renders of the game

## License

MIT — see [LICENSE](LICENSE).
