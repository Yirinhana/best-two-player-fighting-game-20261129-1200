// Ember Clash — everything the eye sees: stage, fighters, HUD and effects.
// One file, one job: draw a game state onto a canvas. It never changes the
// state; main.js owns the rules and hands render.js a snapshot to paint.

import { ARENA, FLOOR_Y, VIEW } from './config.js';

// ---------------------------------------------------------------- stage ---

function drawSky(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1b1030');
  sky.addColorStop(0.45, '#57244a');
  sky.addColorStop(0.75, '#a83c2e');
  sky.addColorStop(1, '#2a1420');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // A low ember sun.
  const sun = ctx.createRadialGradient(880, 300, 10, 880, 300, 150);
  sun.addColorStop(0, 'rgba(255, 190, 90, 0.9)');
  sun.addColorStop(0.4, 'rgba(255, 120, 50, 0.35)');
  sun.addColorStop(1, 'rgba(255, 120, 50, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(700, 130, 360, 340);
  ctx.fillStyle = '#ffcf7a';
  ctx.beginPath();
  ctx.arc(880, 300, 46, 0, Math.PI * 2);
  ctx.fill();

  // Distant ridges.
  ctx.fillStyle = '#241533';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  const peaks = [0, 420, 90, 380, 220, 440, 330, 390, 470, 445, 620, 400, 760, 450, 900, 395, 1040, 445, 1180, 410, 1280, 440, 1280, 470];
  for (let i = 0; i < peaks.length; i += 2) ctx.lineTo(peaks[i], peaks[i + 1]);
  ctx.lineTo(1280, 470);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a0f26';
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.lineTo(180, 470);
  ctx.lineTo(420, 520);
  ctx.lineTo(640, 480);
  ctx.lineTo(900, 520);
  ctx.lineTo(1120, 485);
  ctx.lineTo(1280, 520);
  ctx.lineTo(1280, 560);
  ctx.lineTo(0, 560);
  ctx.closePath();
  ctx.fill();

  // Drifting embers.
  for (let i = 0; i < 26; i += 1) {
    const x = (i * 173 + t * (12 + (i % 5) * 4)) % 1300 - 10;
    const y = 520 - ((i * 97 + t * 9) % 520);
    ctx.fillStyle = `rgba(255, ${140 + (i % 3) * 30}, 60, ${0.25 + (i % 4) * 0.12})`;
    ctx.fillRect(x, y, 3, 3);
  }
}

function drawTorch(ctx, x, t, phase) {
  const flick = Math.sin(t * 0.09 + phase) * 3 + Math.sin(t * 0.23 + phase * 2) * 2;
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(x - 4, FLOOR_Y - 92, 8, 92);
  ctx.fillStyle = '#5a4026';
  ctx.fillRect(x - 9, FLOOR_Y - 100, 18, 10);
  const flame = ctx.createRadialGradient(x, FLOOR_Y - 118 + flick, 2, x, FLOOR_Y - 118 + flick, 26);
  flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
  flame.addColorStop(0.5, 'rgba(255, 120, 30, 0.6)');
  flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.arc(x, FLOOR_Y - 118 + flick, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.ellipse(x, FLOOR_Y - 116 + flick, 6, 11 + flick * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawStage(ctx, t) {
  drawSky(ctx, t);
  drawTorch(ctx, 120, t, 0);
  drawTorch(ctx, 1160, t, 2.1);
  // The fighting platform.
  ctx.fillStyle = '#2b1d12';
  ctx.fillRect(0, FLOOR_Y, VIEW.width, VIEW.height - FLOOR_Y);
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(0, FLOOR_Y, VIEW.width, 10);
  ctx.fillStyle = '#5d422a';
  for (let x = 0; x < VIEW.width; x += 64) ctx.fillRect(x, FLOOR_Y + 2, 2, 8);
  ctx.fillStyle = 'rgba(255, 150, 60, 0.10)';
  ctx.fillRect(0, FLOOR_Y + 10, VIEW.width, 26);
  // Arena edge markers.
  ctx.fillStyle = '#c8a24a';
  ctx.fillRect(ARENA.left - 4, FLOOR_Y - 26, 4, 26);
  ctx.fillRect(ARENA.right, FLOOR_Y - 26, 4, 26);
}

// -------------------------------------------------------------- fighters ---

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawPip(ctx, f, t) {
  const d = f.def;
  const dir = f.facing;
  const cx = f.x;
  const feet = f.y;
  const squash = f.crouching ? 0.72 : 1;
  const h = d.height * squash;
  const lean = f.state === 'hit' ? -dir * 0.35 : f.state === 'walk' ? dir * 0.08 : 0;
  const bob = f.state === 'walk' ? Math.sin(f.walkPhase * 2) * 3 : 0;

  ctx.save();
  ctx.translate(cx, feet);
  ctx.rotate(lean);
  if (f.state === 'ko') {
    // Laid out flat on the platform.
    ctx.rotate(-dir * Math.PI * 0.48);
    ctx.translate(0, -14);
  }

  // Tail: a big flame-tipped sweep behind.
  const wag = Math.sin(t * 0.08 + f.x * 0.01) * 6;
  ctx.fillStyle = d.dark;
  ctx.beginPath();
  ctx.moveTo(-dir * 16, -h * 0.42);
  ctx.quadraticCurveTo(-dir * 62, -h * 0.5 + wag, -dir * 58, -h * 0.18 + wag);
  ctx.quadraticCurveTo(-dir * 34, -h * 0.12, -dir * 14, -h * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = d.accent;
  ctx.beginPath();
  ctx.arc(-dir * 56, -h * 0.28 + wag, 9, 0, Math.PI * 2);
  ctx.fill();

  // Legs.
  const step = f.state === 'walk' ? Math.sin(f.walkPhase * 2) * 12 : 0;
  limb(ctx, -6, -h * 0.42, -10 + step, 0, 9, d.dark);
  limb(ctx, 8, -h * 0.42, 12 - step, 0, 9, d.dark);

  // Body.
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.62 + bob, 26, h * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath();
  ctx.ellipse(dir * 6, -h * 0.55 + bob, 14, h * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head with ears.
  const hx = dir * 10;
  const hy = -h * 0.94 + bob;
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.moveTo(hx - 14, hy + 4);
  ctx.lineTo(hx - 18, hy - 22);
  ctx.lineTo(hx - 2, hy - 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + 4, hy - 6);
  ctx.lineTo(hx + 12, hy - 24);
  ctx.lineTo(hx + 18, hy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx, hy, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath();
  ctx.arc(hx + dir * 6, hy + 6, 9, 0, Math.PI * 2);
  ctx.fill();
  // Eye and nose.
  ctx.fillStyle = '#1a0f0a';
  ctx.beginPath();
  ctx.arc(hx + dir * 8, hy - 3, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx + dir * 16, hy + 3, 3, 0, Math.PI * 2);
  ctx.fill();

  // Arms: pose by state.
  const shoulderY = -h * 0.72 + bob;
  if (f.state === 'attack' && f.move) {
    const ext = attackExtension(f);
    limb(ctx, dir * 8, shoulderY, dir * (14 + ext), shoulderY + 4, 9, d.dark);
    limb(ctx, -dir * 8, shoulderY, -dir * 16, shoulderY + 14, 9, d.dark);
  } else if (f.state === 'block') {
    limb(ctx, dir * 8, shoulderY, dir * 26, shoulderY - 16, 9, d.dark);
    limb(ctx, -dir * 8, shoulderY, dir * 22, shoulderY + 8, 9, d.dark);
  } else if (f.state === 'win') {
    limb(ctx, dir * 8, shoulderY, dir * 20, shoulderY - 34, 9, d.dark);
    limb(ctx, -dir * 8, shoulderY, -dir * 18, shoulderY + 10, 9, d.dark);
  } else {
    const swing = f.state === 'walk' ? Math.sin(f.walkPhase * 2) * 8 : Math.sin(t * 0.05) * 3;
    limb(ctx, dir * 8, shoulderY, dir * 16, shoulderY + 20 + swing, 9, d.dark);
    limb(ctx, -dir * 8, shoulderY, -dir * 14, shoulderY + 20 - swing, 9, d.dark);
  }
  ctx.restore();
}

function drawRok(ctx, f, t) {
  const d = f.def;
  const dir = f.facing;
  const squash = f.crouching ? 0.72 : 1;
  const h = d.height * squash;
  const lean = f.state === 'hit' ? -dir * 0.28 : f.state === 'walk' ? dir * 0.06 : 0;
  const bob = f.state === 'walk' ? Math.sin(f.walkPhase * 2) * 2 : 0;

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(lean);
  if (f.state === 'ko') {
    ctx.rotate(-dir * Math.PI * 0.48);
    ctx.translate(0, -20);
  }

  // Legs: short stone pillars.
  const step = f.state === 'walk' ? Math.sin(f.walkPhase * 2) * 10 : 0;
  limb(ctx, -18, -h * 0.4, -22 + step, 0, 16, d.dark);
  limb(ctx, 18, -h * 0.4, 22 - step, 0, 16, d.dark);

  // Torso: a wide slab with cracks and moss.
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.roundRect(-34, -h * 0.82 + bob, 68, h * 0.46, 10);
  ctx.fill();
  ctx.strokeStyle = '#3c4a5e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-12, -h * 0.8 + bob);
  ctx.lineTo(-4, -h * 0.62 + bob);
  ctx.lineTo(-16, -h * 0.5 + bob);
  ctx.stroke();
  ctx.fillStyle = d.accent;
  ctx.beginPath();
  ctx.ellipse(-24, -h * 0.78 + bob, 10, 5, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(20, -h * 0.44 + bob, 8, 4, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Head: a small boulder with glowing eyes.
  const hy = -h * 0.94 + bob;
  ctx.fillStyle = d.dark;
  ctx.beginPath();
  ctx.roundRect(-20, hy - 16, 40, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#bfe9ff';
  ctx.fillRect(dir * 2, hy - 6, 8, 4);
  ctx.fillRect(dir * 14, hy - 6, 8, 4);
  ctx.fillStyle = '#5a6a80';
  ctx.fillRect(-14, hy + 6, 28, 3);

  // Shoulders.
  ctx.fillStyle = d.dark;
  ctx.beginPath();
  ctx.arc(-36, -h * 0.78 + bob, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(36, -h * 0.78 + bob, 14, 0, Math.PI * 2);
  ctx.fill();

  // Arms: pose by state.
  const shoulderY = -h * 0.72 + bob;
  if (f.state === 'attack' && f.move) {
    const ext = attackExtension(f);
    limb(ctx, dir * 30, shoulderY, dir * (36 + ext), shoulderY + 6, 15, d.dark);
    limb(ctx, -dir * 30, shoulderY, -dir * 40, shoulderY + 18, 15, d.dark);
  } else if (f.state === 'block') {
    limb(ctx, dir * 30, shoulderY, dir * 46, shoulderY - 22, 15, d.dark);
    limb(ctx, -dir * 30, shoulderY, dir * 40, shoulderY + 10, 15, d.dark);
  } else if (f.state === 'win') {
    limb(ctx, dir * 30, shoulderY, dir * 44, shoulderY - 40, 15, d.dark);
    limb(ctx, -dir * 30, shoulderY, -dir * 42, shoulderY + 14, 15, d.dark);
  } else {
    const swing = f.state === 'walk' ? Math.sin(f.walkPhase * 2) * 7 : Math.sin(t * 0.04 + 2) * 2;
    limb(ctx, dir * 30, shoulderY, dir * 40, shoulderY + 30 + swing, 15, d.dark);
    limb(ctx, -dir * 30, shoulderY, -dir * 38, shoulderY + 30 - swing, 15, d.dark);
  }
  ctx.restore();
}

/** How far the striking limb is extended right now (0..reach). */
function attackExtension(f) {
  const move = f.move;
  if (!move) return 0;
  const t = f.stateT;
  if (t < move.startup) return (t / move.startup) * move.reach * 0.55;
  if (t < move.startup + move.active) return move.reach;
  const back = (t - move.startup - move.active) / move.recovery;
  return move.reach * (1 - back);
}

function drawFighter(ctx, f, t) {
  // A soft shadow on the platform.
  const airH = Math.max(0, FLOOR_Y - f.y);
  const shScale = Math.max(0.4, 1 - airH / 400);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, FLOOR_Y + 8, f.def.width * 0.55 * shScale, 7 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  if (f.def.id === 'pip') drawPip(ctx, f, t);
  else drawRok(ctx, f, t);
}

// --------------------------------------------------------------- effects ---

export function drawProjectile(ctx, p, t) {
  const pulse = 1 + Math.sin(t * 0.3) * 0.12;
  const r = p.def.radius * pulse;
  const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r * 2.4);
  glow.addColorStop(0, p.def.color);
  glow.addColorStop(0.4, p.def.color + '88');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.kind === 'ember' ? '#ffd23e' : '#dfe8f2';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  // A short trail.
  ctx.strokeStyle = p.def.color;
  ctx.lineWidth = r * 0.7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - Math.sign(p.vx) * r * 2.2, p.y - p.vy * 2);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const life = p.life / p.maxLife;
    if (p.kind === 'spark') {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = life;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.35, p.y - p.vy * 0.35);
      ctx.stroke();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = life * 0.8;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (1 - life) * 46 + 8, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'dust') {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = life * 0.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * life + 1, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'text') {
      ctx.globalAlpha = Math.min(1, life * 2);
      ctx.font = 'bold 26px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------- HUD ---

function drawHealthBar(ctx, f, x, y, w, alignRight, ghost) {
  const h = 22;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = '#3a0d12';
  ctx.fillRect(x, y, w, h);
  const frac = Math.max(0, f.hp / f.def.hp);
  const ghostFrac = Math.max(frac, Math.min(1, (ghost ?? frac)));
  ctx.fillStyle = '#f5f0e6';
  if (alignRight) ctx.fillRect(x + w * (1 - ghostFrac), y, w * ghostFrac, h);
  else ctx.fillRect(x, y, w * ghostFrac, h);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (alignRight) {
    grad.addColorStop(0, '#ff5a3c');
    grad.addColorStop(1, '#ffd23e');
  } else {
    grad.addColorStop(0, '#ffd23e');
    grad.addColorStop(1, '#ff5a3c');
  }
  ctx.fillStyle = grad;
  if (alignRight) ctx.fillRect(x + w * (1 - frac), y, w * frac, h);
  else ctx.fillRect(x, y, w * frac, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.fillText(`${f.def.name} — ${f.def.title}`, alignRight ? x + w : x, y - 8);
}

function drawMeter(ctx, f, x, y, w, alignRight) {
  const h = 10;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#10203a';
  ctx.fillRect(x, y, w, h);
  const frac = f.meter / 100;
  ctx.fillStyle = frac >= 0.5 ? '#4fc3ff' : '#2f7fb8';
  if (alignRight) ctx.fillRect(x + w * (1 - frac), y, w * frac, h);
  else ctx.fillRect(x, y, w * frac, h);
  ctx.fillStyle = '#cfe8ff';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.fillText(frac >= 0.5 ? `SPECIAL READY — ${f.def.specialName}` : 'SPECIAL', alignRight ? x + w : x, y + h + 13);
}

function drawPips(ctx, wins, x, y) {
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(x + i * 22, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawHud(ctx, game) {
  const { p1, p2, timer, ghost1, ghost2 } = game;
  drawHealthBar(ctx, p1, 40, 34, 480, false, ghost1);
  drawHealthBar(ctx, p2, 760, 34, 480, true, ghost2);
  drawPips(ctx, p1.roundsWon, 60, 78);
  drawPips(ctx, p2.roundsWon, 1220, 78);
  // Timer.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.arc(640, 52, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c8a24a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(timer))), 640, 63);
  drawMeter(ctx, p1, 40, 92, 220, false);
  drawMeter(ctx, p2, 1020, 92, 220, true);
  // Round label.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText(`ROUND ${game.round}`, 640, 112);
}

// -------------------------------------------------------------- screens ---

function banner(ctx, main, sub, color) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 250, VIEW.width, 150);
  ctx.fillStyle = color;
  ctx.font = 'bold 84px Arial, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(main, 640, 330);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText(sub, 640, 372);
}

function button(ctx, rect, label, hot) {
  ctx.fillStyle = hot ? '#ffd23e' : '#2b1d12';
  ctx.strokeStyle = '#c8a24a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hot ? '#1a0f0a' : '#ffe9a8';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 9);
}

function drawTitle(ctx, game, t) {
  ctx.fillStyle = 'rgba(10, 6, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 92px Arial, sans-serif';
  ctx.shadowColor = 'rgba(255, 120, 30, 0.8)';
  ctx.shadowBlur = 26;
  ctx.fillText('EMBER CLASH', 640, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('PIP the Ember Fox  vs  ROK the Stone Golem', 640, 238);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '18px Arial, sans-serif';
  ctx.fillText('Best of 3 rounds · 60 seconds a round · first to 2 round wins', 640, 272);
  button(ctx, game.buttons.start, 'FIGHT  (Enter)', game.hover === 'start');
  ctx.fillStyle = '#d8cdb8';
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('P1 — A/D move · W jump · S crouch · F jab / sweep · G heavy · H special (50 meter)', 640, 500);
  ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ crouch · , light · . heavy · / special (50 meter)', 640, 526);
  ctx.fillText('Hold AWAY from your foe to block · P pause · M mute · R rematch', 640, 552);
  ctx.fillStyle = '#9a8f7a';
  ctx.font = '14px Arial, sans-serif';
  ctx.fillText('An original game: original fighters, art and sounds. No network, no library.', 640, 600);
}

function drawMatchEnd(ctx, game) {
  ctx.fillStyle = 'rgba(10, 6, 18, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const winner = game.p1.roundsWon > game.p2.roundsWon ? game.p1 : game.p2;
  ctx.textAlign = 'center';
  ctx.fillStyle = winner.def.accent;
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 16;
  ctx.fillText(`${winner.def.name} WINS THE MATCH!`, 640, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText(`${winner.def.name} — ${winner.def.title} · ${game.p1.roundsWon} – ${game.p2.roundsWon} rounds`, 640, 348);
  button(ctx, game.buttons.rematch, 'REMATCH  (R)', game.hover === 'rematch');
}

/** Paint one frame of `game` onto `ctx`. `t` is the frame counter. */
export function render(ctx, game, t) {
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawStage(ctx, t);
  for (const p of game.projectiles) drawProjectile(ctx, p, t);
  // The fighter further back draws first so the front one overlaps.
  const order = game.p1.y <= game.p2.y ? [game.p1, game.p2] : [game.p2, game.p1];
  for (const f of order) drawFighter(ctx, f, t);
  drawParticles(ctx, game.particles);
  ctx.restore();

  drawHud(ctx, game);

  if (game.screen === 'title') drawTitle(ctx, game, t);
  else if (game.screen === 'intro') {
    banner(ctx, `ROUND ${game.round}`, 'Get ready…', '#ffd23e');
  } else if (game.screen === 'fightcall') {
    banner(ctx, 'FIGHT!', '', '#ff5a3c');
  } else if (game.screen === 'roundEnd') {
    banner(ctx, game.roundBanner, game.roundBannerSub, '#ffd23e');
  } else if (game.screen === 'matchEnd') {
    drawMatchEnd(ctx, game);
  } else if (game.screen === 'paused') {
    banner(ctx, 'PAUSED', 'Press P to resume', '#fff');
  }
}
