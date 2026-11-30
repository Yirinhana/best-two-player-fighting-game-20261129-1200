# ember-clash

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Yirinhana/ember-clash/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Yirinhana/ember-clash/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Ember Clash — a two-player fighting game. PIP the Ember Fox, quick feet and a short reach, fights ROK the Stone Golem, slow feet and a landslide of a fist, on a torch-lit platform at dusk. Best of 3 rounds, 60 seconds a round, first to 2 round wins.

## The fight

- **Moves with distinct reach and recovery:** a fast jab (short), a crouching sweep (mid), a heavy fist (long, slow, big damage), an air kick, and a meter special — PIP's Ember Bolt fireball vs ROK's arcing Boulder Toss. Projectiles that meet cancel each other out.
- **Reads and defence:** hold away from your foe to block (chip damage only), punish whiffed heavies, spend 50 meter on a special to control space.
- **Feel:** hitstop on every landing hit, hit sparks, floating damage numbers, screen shake, knockback, a delayed white "ghost" on the health bar, and a K.O. / TIME UP banner that ends the round with a winner.
- **Sound:** everything is synthesised live with WebAudio — thuds, clinks, whooshes, fire and stone — no audio files, no network.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome — the game is plain static files, no build step, no network request, no library.

- **P1** — A/D move · W jump · S crouch · F jab / sweep · G heavy · H special (50 meter)
- **P2** — ←/→ move · ↑ jump · ↓ crouch · , light · . heavy · / special (50 meter)
- Hold **away** from your foe to block · P pause · M mute · R rematch · click FIGHT / REMATCH with the mouse

## Layout

- `game/index.html` — the page; `game/src/main.js` — screens, rounds, the fixed-step loop
- `game/src/config.js` — arena, fighters and every move's numbers
- `game/src/fighter.js` — one fighter's state machine · `game/src/combat.js` — hits, blocks, projectiles
- `game/src/render.js` — stage, fighters, HUD and effects · `game/src/audio.js` — synthesised sounds
- `game/src/ai.js` — the autopilot behind the title-screen demo and the screenshots · `game/src/shots.js` — staged screenshot scenes
- `screenshots/` — 4 real renders of the game in a browser (cover first)

---

<sub>Entered on [make.fun](https://make.fun/?ref=cpyfvy5k&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
