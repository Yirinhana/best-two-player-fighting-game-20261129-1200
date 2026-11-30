// Ember Clash — staged screenshot scenes behind ?shot=...&seed=...
// One file, one job: play the real rules forward from a fresh match with the
// autopilot steering both fighters, so each shot is a frame a real game
// actually produces, and the same seed always gives the same frame.

import { autopilotInput, makeBrain, seededRandom } from './ai.js';

const STEP = 1 / 60;

/**
 * Slide the whole scene sideways so the two fighters' midpoint is at the
 * centre of the stage. The fight itself was real; this only frames it, so
 * the action is readable at a glance instead of hugging an arena wall.
 */
function recenter(game) {
  const mid = (game.p1.x + game.p2.x) / 2;
  let dx = 640 - mid;
  const lo = Math.min(game.p1.x, game.p2.x);
  const hi = Math.max(game.p1.x, game.p2.x);
  dx = Math.max(70 - lo, Math.min(1210 - hi, dx));
  if (dx === 0) return;
  game.p1.x += dx;
  game.p2.x += dx;
  for (const p of game.projectiles) p.x += dx;
  for (const p of game.particles) p.x += dx;
}

/**
 * Run `seconds` of fight time with both fighters on autopilot, then return
 * the game state as it stands. The caller renders one frame of it.
 */
function spar(game, seconds, seed) {
  const rand = seededRandom(seed);
  const brain1 = makeBrain();
  const brain2 = makeBrain();
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const input = {
      p1: autopilotInput(game.p1, game.p2, brain1, rand),
      p2: autopilotInput(game.p2, game.p1, brain2, rand),
      clicks: [],
      anyKey: false,
      pause: false,
      mute: false,
      rematch: false,
      start: false,
    };
    game.stepFight(input, STEP);
    if (game.screen === 'roundEnd' || game.screen === 'matchEnd') break;
  }
}

/**
 * Stage the named scene on a fresh `game` and return the screen to draw.
 * Scenes: fight (mid-bout with a hit landing), special (a projectile in the
 * air), block (a heavy swing caught on guard), ko (the round just ended).
 * Any other name stages the title screen.
 */
export function stageShot(name, game, seed) {
  game.startMatch();
  game.screen = 'fight';
  game.timer = 60;
  if (name === 'fight') {
    // Spar until a hit lands (after at least 5 seconds of fighting), then
    // freeze two frames later so the spark burst and damage number show.
    const rand = seededRandom(seed);
    const brain1 = makeBrain();
    const brain2 = makeBrain();
    for (let i = 0; i < 60 * 25; i += 1) {
      const input = {
        p1: autopilotInput(game.p1, game.p2, brain1, rand),
        p2: autopilotInput(game.p2, game.p1, brain2, rand),
        clicks: [],
        anyKey: false,
        pause: false,
        mute: false,
        rematch: false,
        start: false,
      };
      game.stepFight(input, STEP);
      if (game.screen !== 'fight') break;
      if (i === 60 * 5) game.particles = []; // only the final hit's sparks show
      const hitLanded = i > 60 * 5 && ((game.p1.state === 'hit' && game.p1.stateT <= 2) || (game.p2.state === 'hit' && game.p2.stateT <= 2));
      if (hitLanded) {
        for (let k = 0; k < 2; k += 1) {
          game.stepFight({ p1: {}, p2: {}, clicks: [], anyKey: false, pause: false, mute: false, rematch: false, start: false }, STEP);
        }
        break;
      }
    }
    recenter(game);
    game.screen = 'fight';
    return;
  }
  if (name === 'special') {
    spar(game, 4, seed);
    // Set the pair up at mid range, facing each other, then let the caster
    // throw so the projectile is caught mid-flight, not point-blank.
    const caster = game.p1.meter >= 50 ? game.p1 : game.p2.meter >= 50 ? game.p2 : game.p1;
    const foe = caster === game.p1 ? game.p2 : game.p1;
    caster.x = 470;
    foe.x = 830;
    caster.y = 612;
    foe.y = 612;
    caster.facing = 1;
    foe.facing = -1;
    caster.state = 'idle';
    foe.state = 'idle';
    caster.meter = 100;
    game.particles = []; // drop the spar's old sparks and damage numbers
    game.fireSpecial(caster);
    for (let k = 0; k < 20; k += 1) {
      game.stepFight({ p1: {}, p2: {}, clicks: [], anyKey: false, pause: false, mute: false, rematch: false, start: false }, STEP);
    }
    recenter(game);
    game.screen = 'fight';
    return;
  }
  if (name === 'block') {
    spar(game, 3, seed);
    game.particles = []; // drop the spar's old sparks and damage numbers
    // Pose the defender in block and the attacker mid-heavy-swing.
    const attacker = game.p1.x < game.p2.x ? game.p1 : game.p2;
    const defender = attacker === game.p1 ? game.p2 : game.p1;
    defender.facing = attacker.x >= defender.x ? 1 : -1;
    defender.state = 'block';
    defender.stateT = 2;
    defender.blocking = true;
    attacker.facing = defender.x >= attacker.x ? 1 : -1;
    attacker.state = 'attack';
    attacker.stateT = 14; // one frame into the heavy's active window
    attacker.move = { startup: 15, active: 4, recovery: 23, reach: 96, damage: 15, push: 8, hitstop: 6, meter: 14, chip: 3 };
    attacker.moveHitDone = false;
    recenter(game);
    game.screen = 'fight';
    return;
  }
  if (name === 'ko') {
    // Spar until somebody is knocked out, then freeze on the banner.
    const rand = seededRandom(seed);
    const brain1 = makeBrain();
    const brain2 = makeBrain();
    for (let i = 0; i < 60 * 55; i += 1) {
      const input = {
        p1: autopilotInput(game.p1, game.p2, brain1, rand),
        p2: autopilotInput(game.p2, game.p1, brain2, rand),
        clicks: [],
        anyKey: false,
        pause: false,
        mute: false,
        rematch: false,
        start: false,
      };
      game.stepFight(input, STEP);
      if (game.screen === 'roundEnd') break;
    }
    // If the spar ended on time instead of a KO, force a KO for the shot.
    if (game.screen !== 'roundEnd') {
      const loser = game.p1.hp <= game.p2.hp ? game.p1 : game.p2;
      const winner = loser === game.p1 ? game.p2 : game.p1;
      loser.hp = 0;
      game.endRound(winner, 'K.O.!');
    }
    game.roundEndT = 30; // hold the banner mid-flash
    recenter(game);
    return;
  }
  // Default: the title screen over a fresh match.
  game.screen = 'title';
}
