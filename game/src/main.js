// Ember Clash — the game itself: screens, rounds, the fixed-step loop.
// One file, one job: own the match state, advance it one frame at a time,
// and hand a snapshot to render.js. The rules live in fighter.js and
// combat.js; the pictures in render.js; the sounds in audio.js.

import { ARENA, FLOOR_Y, FIGHTERS, ROUND_TIME, ROUNDS_TO_WIN, VIEW } from './config.js';
import { installInput, takeInput } from './input.js';
import { createFighter, hurtbox, stepFighter, STATE } from './fighter.js';
import { COMBAT_EVENT, resolveAttack, spawnProjectile, stepProjectiles } from './combat.js';
import { autopilotInput, makeBrain, seededRandom } from './ai.js';
import { render } from './render.js';
import { isMuted, setMuted, sfx, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;

function emptyInput() {
  return {
    p1: { left: false, right: false, down: false, jump: false, light: false, heavy: false, special: false },
    p2: { left: false, right: false, down: false, jump: false, light: false, heavy: false, special: false },
    clicks: [],
    anyKey: false,
    pause: false,
    mute: false,
    rematch: false,
    start: false,
  };
}

export function createGame() {
  const game = {
    screen: 'title',
    p1: createFighter(FIGHTERS.pip, 420, 1),
    p2: createFighter(FIGHTERS.rok, 860, -1),
    projectiles: [],
    particles: [],
    round: 1,
    timer: ROUND_TIME,
    ghost1: 1,
    ghost2: 1,
    hitstop: 0,
    shake: 0,
    roundBanner: '',
    roundBannerSub: '',
    roundEndT: 0,
    introT: 0,
    frame: 0,
    hover: null,
    buttons: {
      start: { x: 490, y: 400, w: 300, h: 64 },
      rematch: { x: 490, y: 420, w: 300, h: 64 },
    },
    demoBrain1: makeBrain(),
    demoBrain2: makeBrain(),
    demoRand: seededRandom(20261129),
  };

  // Push the fighters apart when their hurtboxes overlap, so they can never
  // walk through each other. The overlap is split between them.
  game.separateBodies = () => {
    const a = hurtbox(game.p1);
    const b = hurtbox(game.p2);
    const overlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    if (overlap <= 0) return;
    const push = overlap / 2 + 0.5;
    const dir = game.p1.x < game.p2.x ? -1 : 1;
    game.p1.x = Math.max(ARENA.left + game.p1.def.width / 2, Math.min(ARENA.right - game.p1.def.width / 2, game.p1.x + dir * push));
    game.p2.x = Math.max(ARENA.left + game.p2.def.width / 2, Math.min(ARENA.right - game.p2.def.width / 2, game.p2.x - dir * push));
  };

  // ---------------------------------------------------------- particles ---
  game.spawnSparks = (x, y, color, count) => {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 7;
      game.particles.push({
        kind: 'spark', x, y,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 1,
        color, life: 14 + Math.random() * 10, maxLife: 24, size: 2,
      });
    }
    game.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, color, life: 12, maxLife: 12, size: 0 });
  };

  game.floatText = (x, y, text, color) => {
    game.particles.push({ kind: 'text', x: x + (Math.random() - 0.5) * 44, y, vx: 0, vy: -1.2, color, life: 40, maxLife: 40, size: 0, text });
  };

  game.stepParticles = () => {
    for (const p of game.particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.kind === 'spark') p.vy += 0.25;
      p.life -= 1;
    }
    game.particles = game.particles.filter((p) => p.life > 0);
  };

  // ------------------------------------------------------------ combat ---
  game.fireSpecial = (fighter) => {
    const defKey = fighter.def.special;
    game.projectiles.push(spawnProjectile(fighter, defKey));
    sfx.special(defKey);
    game.spawnSparks(
      fighter.x + fighter.facing * (fighter.def.width / 2 + 14),
      fighter.y - fighter.def.height * 0.62,
      defKey === 'ember' ? '#ff7a2a' : '#9aa7b8',
      8,
    );
  };

  game.handleEvents = (events) => {
    for (const e of events) {
      if (e.type === COMBAT_EVENT.HIT) {
        game.hitstop = Math.max(game.hitstop, e.hitstop);
        game.shake = Math.max(game.shake, e.damage >= 12 ? 9 : 5);
        game.spawnSparks(e.x, e.y, '#ffd23e', 12 + e.damage);
        game.floatText(e.x, e.y - 30, `-${e.damage}`, '#ffd23e');
        sfx.hit(e.damage);
      } else if (e.type === COMBAT_EVENT.BLOCK) {
        game.hitstop = Math.max(game.hitstop, e.hitstop);
        game.spawnSparks(e.x, e.y, '#7ec8ff', 8);
        game.floatText(e.x, e.y - 30, `blocked −${e.damage}`, '#7ec8ff');
        sfx.block();
      } else if (e.type === COMBAT_EVENT.PROJECTILE) {
        game.spawnSparks(e.x, e.y, '#ffffff', 14);
        game.shake = Math.max(game.shake, 4);
      } else if (e.type === COMBAT_EVENT.KO) {
        game.spawnSparks(e.x, e.y, '#ff5a3c', 26);
        game.shake = 14;
        sfx.ko();
        game.endRound(e.by, 'K.O.!');
      }
    }
  };

  // ------------------------------------------------------------- rounds ---
  game.startMatch = () => {
    game.p1 = createFighter(FIGHTERS.pip, 420, 1);
    game.p2 = createFighter(FIGHTERS.rok, 860, -1);
    game.projectiles = [];
    game.particles = [];
    game.round = 1;
    game.ghost1 = 1;
    game.ghost2 = 1;
    game.hitstop = 0;
    game.shake = 0;
    game.startRound();
  };

  game.startRound = () => {
    game.p1.hp = game.p1.def.hp;
    game.p2.hp = game.p2.def.hp;
    game.p1.x = 420;
    game.p2.x = 860;
    game.p1.y = FLOOR_Y;
    game.p2.y = FLOOR_Y;
    game.p1.vx = 0;
    game.p2.vx = 0;
    game.p1.state = STATE.IDLE;
    game.p2.state = STATE.IDLE;
    game.p1.stateT = 0;
    game.p2.stateT = 0;
    game.p1.move = null;
    game.p2.move = null;
    game.projectiles = [];
    game.timer = ROUND_TIME;
    game.ghost1 = 1;
    game.ghost2 = 1;
    game.screen = 'intro';
    game.introT = 0;
  };

  game.endRound = (winner, reason) => {
    if (game.screen === 'roundEnd' || game.screen === 'matchEnd') return;
    winner.roundsWon += 1;
    const loser = winner === game.p1 ? game.p2 : game.p1;
    loser.state = STATE.KO;
    loser.stateT = 0;
    winner.state = STATE.WIN;
    winner.stateT = 0;
    game.roundBanner = reason;
    game.roundBannerSub = `${winner.def.name} takes round ${game.round}`;
    game.screen = 'roundEnd';
    game.roundEndT = 0;
  };

  game.endRoundByTime = () => {
    const winner = game.p1.hp === game.p2.hp
      ? (game.p1.meter >= game.p2.meter ? game.p1 : game.p2)
      : (game.p1.hp > game.p2.hp ? game.p1 : game.p2);
    game.endRound(winner, 'TIME UP');
  };

  // One fixed step of live fighting: fighters, hits, projectiles, timer.
  game.stepFight = (input, dt) => {
    game.stepParticles();
    if (game.shake > 0) game.shake *= 0.88;
    if (game.hitstop > 0) {
      game.hitstop -= 1;
      return;
    }
    const before1 = game.p1.state;
    const before2 = game.p2.state;
    stepFighter(game.p1, game.p2, input.p1 || {});
    stepFighter(game.p2, game.p1, input.p2 || {});
    // Bodies collide: the fighters push against each other and never pass
    // through one another, so a jab thrown at point-blank range connects.
    game.separateBodies();
    // A fighter that just started a special throws its projectile.
    for (const [f, before] of [[game.p1, before1], [game.p2, before2]]) {
      if (f.state === STATE.ATTACK && before !== STATE.ATTACK && f.move && f.move.cost) {
        game.fireSpecial(f);
      }
    }
    // Whiff sounds for swings that started this frame.
    for (const [f, before] of [[game.p1, before1], [game.p2, before2]]) {
      if (f.state === STATE.ATTACK && before !== STATE.ATTACK && f.move && !f.move.cost) sfx.whiff();
      if (f.state === STATE.JUMP && before !== STATE.JUMP) sfx.jump();
    }
    const events = [];
    const e1 = resolveAttack(game.p1, game.p2);
    if (e1) events.push(e1);
    if (game.screen === 'fight') {
      const e2 = resolveAttack(game.p2, game.p1);
      if (e2) events.push(e2);
    }
    events.push(...stepProjectiles(game.projectiles, [game.p1, game.p2]));
    game.projectiles = game.projectiles.filter((p) => !p.dead);
    game.handleEvents(events);

    // The delayed white ghost on each health bar drains toward the real hp.
    game.ghost1 += (game.p1.hp / game.p1.def.hp - game.ghost1) * 0.03;
    game.ghost2 += (game.p2.hp / game.p2.def.hp - game.ghost2) * 0.03;

    if (game.screen === 'fight') {
      game.timer -= dt;
      if (game.timer <= 0) {
        game.timer = 0;
        game.endRoundByTime();
      }
    }
  };

  // The title screen's background bout: the same fighters, autopilot only,
  // no timer and no round ends — a KO just resets the demo.
  game.stepDemo = () => {
    game.stepParticles();
    const input = {
      p1: autopilotInput(game.p1, game.p2, game.demoBrain1, game.demoRand),
      p2: autopilotInput(game.p2, game.p1, game.demoBrain2, game.demoRand),
    };
    const before1 = game.p1.state;
    const before2 = game.p2.state;
    stepFighter(game.p1, game.p2, input.p1);
    stepFighter(game.p2, game.p1, input.p2);
    game.separateBodies();
    for (const [f, before] of [[game.p1, before1], [game.p2, before2]]) {
      if (f.state === STATE.ATTACK && before !== STATE.ATTACK && f.move && f.move.cost) {
        game.fireSpecial(f);
      }
    }
    const events = [];
    const e1 = resolveAttack(game.p1, game.p2);
    if (e1) events.push(e1);
    const e2 = resolveAttack(game.p2, game.p1);
    if (e2) events.push(e2);
    events.push(...stepProjectiles(game.projectiles, [game.p1, game.p2]));
    game.projectiles = game.projectiles.filter((p) => !p.dead);
    // In the demo, hits make sparks but never end anything.
    for (const e of events) {
      if (e.type === COMBAT_EVENT.HIT || e.type === COMBAT_EVENT.BLOCK) {
        game.spawnSparks(e.x, e.y, e.type === COMBAT_EVENT.HIT ? '#ffd23e' : '#7ec8ff', 8);
      }
    }
    if (game.p1.hp <= 0 || game.p2.hp <= 0) {
      game.p1 = createFighter(FIGHTERS.pip, 420, 1);
      game.p2 = createFighter(FIGHTERS.rok, 860, -1);
      game.projectiles = [];
    }
    game.ghost1 = game.p1.hp / game.p1.def.hp;
    game.ghost2 = game.p2.hp / game.p2.def.hp;
  };

  // -------------------------------------------------------------- frames ---
  game.step = (input) => {
    game.frame += 1;
    if (input.mute) setMuted(!isMuted());

    // Mouse clicks on the screen's buttons.
    for (const c of input.clicks) {
      unlockAudio();
      if (game.screen === 'title' && inside(c, game.buttons.start)) {
        sfx.click();
        game.startMatch();
        return;
      }
      if (game.screen === 'matchEnd' && inside(c, game.buttons.rematch)) {
        sfx.click();
        game.startMatch();
        return;
      }
    }
    game.hover = null;
    if (input.mouse) {
      if (game.screen === 'title' && inside(input.mouse, game.buttons.start)) game.hover = 'start';
      if (game.screen === 'matchEnd' && inside(input.mouse, game.buttons.rematch)) game.hover = 'rematch';
    }

    switch (game.screen) {
      case 'title':
        if (input.start) {
          unlockAudio();
          sfx.click();
          game.startMatch();
        } else {
          game.stepDemo();
        }
        break;
      case 'intro':
        game.introT += 1;
        game.stepParticles();
        if (game.introT >= 70) {
          game.screen = 'fightcall';
          game.introT = 0;
          sfx.fight();
        }
        break;
      case 'fightcall':
        game.introT += 1;
        game.stepParticles();
        if (game.introT >= 28) {
          game.screen = 'fight';
          game.introT = 0;
        }
        break;
      case 'fight':
        if (input.pause) {
          game.screen = 'paused';
          break;
        }
        game.stepFight(input, STEP);
        break;
      case 'paused':
        if (input.pause || input.start) game.screen = 'fight';
        break;
      case 'roundEnd': {
        game.roundEndT += 1;
        game.stepParticles();
        if (game.shake > 0) game.shake *= 0.88;
        const winner = game.p1.roundsWon > game.p2.roundsWon ? game.p1 : game.p2;
        if (game.roundEndT >= 150) {
          if (winner.roundsWon >= ROUNDS_TO_WIN) {
            game.screen = 'matchEnd';
          } else {
            game.round += 1;
            game.startRound();
          }
        }
        break;
      }
      case 'matchEnd':
        if (input.rematch || input.start) {
          sfx.click();
          game.startMatch();
        }
        game.stepParticles();
        break;
      default:
        break;
    }
  };

  return game;
}

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

// ------------------------------------------------------------------- boot ---

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || 1);

installInput(canvas);

const game = createGame();
// A read-only handle for automated play tests (headless Chromium via CDP).
window.__ember = game;

if (shotName) {
  // Screenshot mode: stage one real frame and hold it still. No loop, no
  // sound, no timers — the frame is exactly what the rules produced.
  stageShot(shotName, game, shotSeed);
  render(ctx, game, game.frame);
  document.title = `Ember Clash — ${shotName}`;
} else {
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    acc += Math.min(100, now - last);
    last = now;
    while (acc >= 1000 / 60) {
      acc -= 1000 / 60;
      game.step(takeInput());
    }
    render(ctx, game, game.frame);
  }
  requestAnimationFrame(loop);
}
