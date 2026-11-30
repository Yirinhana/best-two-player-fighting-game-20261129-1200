// Ember Clash — combat resolution: hits, blocks, projectiles and damage.
// One file, one job: given two fighters and their attack boxes, decide what
// lands. It reports events (hit, block, ko, projectile) for sound and sparks,
// and never draws anything itself.

import { PROJECTILES } from './config.js';
import { attackBox, hurtbox, takeHitState } from './fighter.js';

export const COMBAT_EVENT = {
  HIT: 'hit',
  BLOCK: 'block',
  WHIFF: 'whiff',
  PROJECTILE: 'projectile',
  KO: 'ko',
};

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * Resolve one attacker's active hitbox against the defender.
 * Returns an event object or null. Mutates hp, meter, knockback and states.
 */
export function resolveAttack(attacker, defender) {
  const box = attackBox(attacker);
  if (!box || attacker.moveHitDone) return null;
  const body = hurtbox(defender);
  if (!boxesOverlap(box, body)) return null;
  attacker.moveHitDone = true;
  const move = attacker.move;

  const blocked = defender.state === 'block' && defender.facing === -attacker.facing;
  const damage = blocked ? move.chip : move.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  attacker.meter = Math.min(100, attacker.meter + move.meter);
  defender.meter = Math.min(100, defender.meter + (blocked ? 4 : 6));
  defender.vx = attacker.facing * move.push * (blocked ? 0.5 : 1);

  if (defender.hp <= 0) {
    takeHitState(defender, 0);
    return { type: COMBAT_EVENT.KO, by: attacker, victim: defender, x: box.x + (attacker.facing > 0 ? box.w : 0), y: box.y + box.h / 2, damage };
  }
  if (blocked) {
    return { type: COMBAT_EVENT.BLOCK, by: attacker, victim: defender, x: box.x + (attacker.facing > 0 ? box.w : 0), y: box.y + box.h / 2, damage, hitstop: 2 };
  }
  // Hitstun scales with the move: heavy hits hold the victim longer.
  const stun = 8 + Math.round(move.damage * 0.9);
  takeHitState(defender, stun);
  return { type: COMBAT_EVENT.HIT, by: attacker, victim: defender, x: box.x + (attacker.facing > 0 ? box.w : 0), y: box.y + box.h / 2, damage, hitstop: move.hitstop };
}

/** A live projectile: owner, position, velocity and its def. */
export function spawnProjectile(owner, defKey) {
  const def = PROJECTILES[defKey];
  return {
    owner,
    def,
    kind: defKey,
    x: owner.x + owner.facing * (owner.def.width / 2 + def.radius),
    y: owner.y - owner.def.height * 0.62,
    vx: owner.facing * def.speed,
    vy: def.vy,
    life: def.life,
    dead: false,
  };
}

/**
 * Step all projectiles: move them, fade them, test them against the foe.
 * Returns the combat events they caused this step.
 */
export function stepProjectiles(list, fighters) {
  const events = [];
  for (const p of list) {
    if (p.dead) continue;
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.12; // the rock arcs; the ember flies flat
    p.life -= 1;
    if (p.life <= 0 || p.x < 40 || p.x > 1240 || p.y > 640) {
      p.dead = true;
      continue;
    }
    const foe = fighters.find((f) => f !== p.owner);
    if (!foe || foe.state === 'ko') continue;
    const body = hurtbox(foe);
    const r = p.def.radius;
    if (p.x + r > body.x && p.x - r < body.x + body.w && p.y + r > body.y && p.y - r < body.y + body.h) {
      p.dead = true;
      const blocked = foe.state === 'block';
      const damage = blocked ? p.def.chip : p.def.damage;
      foe.hp = Math.max(0, foe.hp - damage);
      foe.vx = Math.sign(p.vx) * 4;
      if (foe.hp <= 0) {
        takeHitState(foe, 0);
        events.push({ type: COMBAT_EVENT.KO, by: p.owner, victim: foe, x: p.x, y: p.y, damage });
      } else if (blocked) {
        events.push({ type: COMBAT_EVENT.BLOCK, by: p.owner, victim: foe, x: p.x, y: p.y, damage, hitstop: 2 });
      } else {
        takeHitState(foe, 16);
        events.push({ type: COMBAT_EVENT.HIT, by: p.owner, victim: foe, x: p.x, y: p.y, damage, hitstop: 5 });
      }
    }
  }
  // Two projectiles that meet cancel each other out in a burst.
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i];
      const b = list[j];
      if (a.dead || b.dead || a.owner === b.owner) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      if (dx * dx + dy * dy < (a.def.radius + b.def.radius) ** 2) {
        a.dead = true;
        b.dead = true;
        events.push({ type: COMBAT_EVENT.PROJECTILE, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
    }
  }
  return events;
}
