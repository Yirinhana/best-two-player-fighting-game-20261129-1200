// Ember Clash — one fighter: its body, its state machine and its moves.
// One file, one job: how a fighter stands, walks, jumps, blocks, attacks and
// gets hit. Damage and hit detection live in combat.js; drawing in render.js.

import { ARENA, FLOOR_Y, GRAVITY, MOVES } from './config.js';

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  ATTACK: 'attack',
  HIT: 'hit',
  KO: 'ko',
  WIN: 'win',
};

/** A fresh fighter standing at `x`, facing `facing` (1 = right, -1 = left). */
export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: def.hp,
    meter: 0,
    roundsWon: 0,
    state: STATE.IDLE,
    stateT: 0, // frames spent in the current state
    move: null, // the move def while attacking, else null
    moveHitDone: false,
    blocking: false,
    crouching: false,
    airborne: false,
    walkPhase: 0,
  };
}

/** The fighter's hurtbox: the rectangle attacks test against. */
export function hurtbox(f) {
  const w = f.def.width;
  const h = f.crouching ? f.def.height * 0.72 : f.def.height;
  return { x: f.x - w / 2, y: f.y - h, w, h };
}

/** The active attack's hitbox, or null when no attack is active. */
export function attackBox(f) {
  if (f.state !== STATE.ATTACK || !f.move) return null;
  const t = f.stateT;
  if (t < f.move.startup || t >= f.move.startup + f.move.active) return null;
  const reach = f.move.reach;
  const yTop = f.y - f.def.height * (f.move === MOVES.sweep ? 0.45 : 0.85);
  const h = f.move === MOVES.sweep ? f.def.height * 0.4 : f.def.height * 0.5;
  return {
    x: f.facing > 0 ? f.x + f.def.width / 2 - 6 : f.x - f.def.width / 2 + 6 - reach,
    y: yTop,
    w: reach,
    h,
  };
}

/** Can this fighter start a new action right now? */
export function canAct(f) {
  return f.state === STATE.IDLE || f.state === STATE.WALK || f.state === STATE.CROUCH;
}

/** Start an attack; returns true when it began. */
export function startAttack(f, moveName) {
  // The air kick is the one attack that starts out of a jump.
  if (moveName === 'air') {
    if (f.state !== STATE.JUMP) return false;
    f.state = STATE.ATTACK;
    f.stateT = 0;
    f.move = MOVES.air;
    f.moveHitDone = false;
    return true;
  }
  if (!canAct(f)) return false;
  if (moveName === 'special' && f.meter < MOVES.special.cost) return false;
  const move = MOVES[moveName];
  if (!move) return false;
  if (moveName === 'special') f.meter -= MOVES.special.cost;
  f.state = STATE.ATTACK;
  f.stateT = 0;
  f.move = move;
  f.moveHitDone = false;
  f.vx = 0;
  return true;
}

/** Put the fighter into hitstun for `frames` (0 = knocked down to KO). */
export function takeHitState(f, frames) {
  if (f.state === STATE.KO) return;
  f.state = frames <= 0 ? STATE.KO : STATE.HIT;
  f.stateT = 0;
  f.move = null;
  f.hitstun = frames;
}

/** One fixed step of the fighter's own motion and state timers. */
export function stepFighter(f, foe, input) {
  f.stateT += 1;
  f.walkPhase += Math.abs(f.vx) * 0.06;

  // Face the foe whenever free to act.
  if (canAct(f) || f.state === STATE.BLOCK) {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  switch (f.state) {
    case STATE.ATTACK: {
      const total = f.move.startup + f.move.active + f.move.recovery;
      if (f.stateT >= total) {
        f.state = STATE.IDLE;
        f.stateT = 0;
        f.move = null;
      }
      break;
    }
    case STATE.HIT: {
      if (f.stateT >= (f.hitstun || 10)) {
        f.state = STATE.IDLE;
        f.stateT = 0;
      }
      break;
    }
    case STATE.KO:
    case STATE.WIN:
      f.vx *= 0.8;
      break;
    default: {
      // Free states: walk, jump, crouch, block.
      const away = f.facing > 0 ? input.left : input.right;
      const toward = f.facing > 0 ? input.right : input.left;
      f.blocking = away && !f.airborne;
      f.crouching = input.down && !f.airborne;
      if (f.airborne) {
        f.state = STATE.JUMP;
      } else if (f.blocking) {
        f.state = STATE.BLOCK;
        f.vx = 0;
      } else if (f.crouching) {
        f.state = STATE.CROUCH;
        f.vx = 0;
      } else if (toward || away) {
        f.state = STATE.WALK;
        // Toward the foe means walking in the facing direction; away is the
        // reverse. (A plain +1 here walked a left-facing fighter right.)
        f.vx = (toward ? f.facing : -f.facing) * f.def.walkSpeed;
      } else {
        f.state = STATE.IDLE;
        f.vx = 0;
      }
      if (input.jump && !f.airborne && canAct(f)) {
        f.vy = -f.def.jumpSpeed;
        f.airborne = true;
        f.state = STATE.JUMP;
        f.stateT = 0;
      }
      if (f.airborne && input.light && f.state === STATE.JUMP) {
        startAttack(f, 'air');
      }
      break;
    }
  }

  // Gravity and floor.
  if (f.airborne) {
    f.vy += GRAVITY;
    f.y += f.vy;
    if (f.y >= FLOOR_Y) {
      f.y = FLOOR_Y;
      f.vy = 0;
      f.airborne = false;
      if (f.state === STATE.JUMP || f.state === STATE.ATTACK) {
        f.state = STATE.IDLE;
        f.stateT = 0;
        f.move = null;
      }
    }
  }

  // Walk and knockback, clamped to the arena.
  f.x += f.vx;
  if (f.x < ARENA.left + f.def.width / 2) f.x = ARENA.left + f.def.width / 2;
  if (f.x > ARENA.right - f.def.width / 2) f.x = ARENA.right - f.def.width / 2;

  // Attacks chosen this frame (grounded, free states only).
  if (!f.airborne && canAct(f)) {
    if (input.special) startAttack(f, 'special');
    else if (input.heavy) startAttack(f, 'heavy');
    else if (input.light) startAttack(f, f.crouching ? 'sweep' : 'jab');
  }
}
