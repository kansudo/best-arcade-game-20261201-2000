// Everything the player sees: the arena, every entity, the HUD and the
// title / game-over screens. All text is drawn on the canvas so the
// screenshots always carry the full HUD.
import { VIEW, ARENA, PLAYER, PULSE, COLORS, ENEMY_LABEL } from './config.js';
import { multiplier } from './world.js';

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function drawBackground(ctx, world) {
  const g = ctx.createRadialGradient(
    ARENA.x, ARENA.y, 60, ARENA.x, ARENA.y, 720,
  );
  g.addColorStop(0, '#0d1533');
  g.addColorStop(0.6, COLORS.bg);
  g.addColorStop(1, COLORS.bgDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Stars.
  for (const s of world.stars) {
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(s.tw));
    ctx.fillStyle = '#cfe6ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  // Faint grid, clipped to the arena.
  ctx.save();
  circle(ctx, ARENA.x, ARENA.y, ARENA.radius);
  ctx.clip();
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  for (let x = 0; x <= VIEW.width; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, VIEW.height);
    ctx.stroke();
  }
  for (let y = 0; y <= VIEW.height; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW.width, y);
    ctx.stroke();
  }
  // Inner guide rings.
  ctx.strokeStyle = 'rgba(34,230,255,0.08)';
  ctx.lineWidth = 2;
  for (const r of [110, 220]) {
    circle(ctx, ARENA.x, ARENA.y, r);
    ctx.stroke();
  }
  ctx.restore();

  // The ring itself, glowing and gently pulsing.
  const pulse = 0.75 + 0.25 * Math.sin(world.time * 2);
  ctx.save();
  ctx.shadowColor = COLORS.ring;
  ctx.shadowBlur = 18 * pulse;
  ctx.strokeStyle = COLORS.ring;
  ctx.lineWidth = ARENA.ringWidth;
  circle(ctx, ARENA.x, ARENA.y, ARENA.radius);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = COLORS.ringDim;
  ctx.lineWidth = 1;
  circle(ctx, ARENA.x, ARENA.y, ARENA.radius + 9);
  ctx.stroke();
}

function drawOrb(ctx, o, time) {
  const bob = 1 + 0.18 * Math.sin(time * 3 + o.phase);
  ctx.save();
  ctx.shadowColor = COLORS.orbGlow;
  ctx.shadowBlur = 16;
  ctx.fillStyle = COLORS.orb;
  circle(ctx, o.x, o.y, o.radius * bob);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff7d6';
  circle(ctx, o.x - 3, o.y - 3, o.radius * 0.45);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, e, time) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.angle);
  const color = COLORS[e.kind];
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  if (e.kind === 'dart') {
    // Sharp arrowhead.
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, 11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-12, -11);
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 'weaver') {
    // Six-point star.
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const r = i % 2 === 0 ? 18 : 8;
      const a = (i / 12) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 'splitter') {
    // Hexagon with a hot core.
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * 21, Math.sin(a) * 21);
      else ctx.lineTo(Math.cos(a) * 21, Math.sin(a) * 21);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff1d6';
    circle(ctx, 0, 0, 7);
    ctx.fill();
  } else if (e.kind === 'mote') {
    circle(ctx, 0, 0, 9);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    circle(ctx, 0, 0, 3.5);
    ctx.fill();
  } else {
    // spinner: toothed gear, hp shown by an inner ring.
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 20 : 13;
      const a = (i / 16) * Math.PI * 2 + time * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#06281d';
    circle(ctx, 0, 0, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(e.hp), 0, 0.5);
  }
  ctx.restore();
}

function drawPlayer(ctx, p, time) {
  if (p.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) return; // blink
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.shadowColor = COLORS.player;
  ctx.shadowBlur = 18;
  // Sleek dart ship with a white core.
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, 12);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, -12);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.playerCore;
  circle(ctx, 2, 0, 5);
  ctx.fill();
  ctx.restore();
  // Engine trail.
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = COLORS.player;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x - Math.cos(p.angle) * 14, p.y - Math.sin(p.angle) * 14);
  ctx.lineTo(
    p.x - Math.cos(p.angle) * (26 + Math.random() * 8),
    p.y - Math.sin(p.angle) * (26 + Math.random() * 8),
  );
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    circle(ctx, pt.x, pt.y, pt.radius);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.font = 'bold 17px monospace';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-11, -4, -6, -12, 0, -6);
  ctx.bezierCurveTo(6, -12, 11, -4, 0, 5);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#ff4d6d';
    ctx.shadowColor = '#ff4d6d';
    ctx.shadowBlur = 10;
    ctx.fill();
  } else {
    ctx.strokeStyle = '#5b6b8c';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawHud(ctx, world) {
  const mult = multiplier(world);
  // Score, top centre, big and impossible to miss.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 15px monospace';
  ctx.fillText('SCORE', VIEW.width / 2, 30);
  ctx.font = 'bold 40px monospace';
  ctx.shadowColor = COLORS.ring;
  ctx.shadowBlur = 12;
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW.width / 2, 66);
  ctx.shadowBlur = 0;
  if (mult > 1) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`COMBO x${mult.toFixed(1)}`, VIEW.width / 2, 92);
  }

  // Lives, top-left corner, as hearts.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 14px monospace';
  ctx.fillText('LIVES', 28, 30);
  for (let i = 0; i < PLAYER.lives; i++) {
    drawHeart(ctx, 44 + i * 34, 52, 15, i < world.lives);
  }

  // Pulse charges under the lives.
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 14px monospace';
  ctx.fillText('PULSE', 28, 92);
  for (let i = 0; i < PULSE.maxCharges; i++) {
    ctx.save();
    ctx.fillStyle = i < world.pulseCharges ? COLORS.ring : '#2a3552';
    if (i < world.pulseCharges) {
      ctx.shadowColor = COLORS.ring;
      ctx.shadowBlur = 8;
    }
    circle(ctx, 36 + i * 26, 108, 7);
    ctx.fill();
    ctx.restore();
  }

  // Wave, top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 14px monospace';
  ctx.fillText('WAVE', VIEW.width - 28, 30);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 40px monospace';
  ctx.shadowColor = COLORS.ring;
  ctx.shadowBlur = 12;
  ctx.fillText(String(world.wave), VIEW.width - 28, 66);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 14px monospace';
  ctx.fillText(`BEST ${String(world.best).padStart(6, '0')}`, VIEW.width - 28, 92);
  ctx.fillText(`ORBS ${world.orbsCollected}`, VIEW.width - 28, 112);

  // Controls reminder, bottom-left, small.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(143,163,200,0.75)';
  ctx.font = '13px monospace';
  ctx.fillText('WASD / ARROWS or MOUSE to fly  •  SPACE / CLICK: pulse blast  •  P pause  •  M mute', 24, VIEW.height - 18);

  // Wave banner.
  if (world.bannerTimer > 0 && world.banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, world.bannerTimer);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 44px monospace';
    ctx.shadowColor = COLORS.ring;
    ctx.shadowBlur = 20;
    ctx.fillText(world.banner, VIEW.width / 2, 190);
    ctx.restore();
  }
}

function dimScreen(ctx, alpha) {
  ctx.fillStyle = `rgba(4,6,26,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, world) {
  dimScreen(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 84px monospace';
  ctx.shadowColor = COLORS.ring;
  ctx.shadowBlur = 30;
  ctx.fillText('LUMEN RING', VIEW.width / 2, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 24px monospace';
  ctx.fillText('DODGE THE SHARDS  •  GRAB THE ORBS  •  GRAZE FOR COMBO', VIEW.width / 2, 300);

  ctx.fillStyle = COLORS.textDim;
  ctx.font = '19px monospace';
  const lines = [
    'Fly with WASD / ARROWS, or steer with the MOUSE.',
    'Your ship fires on its own — you just fly.',
    'SPACE or CLICK fires a pulse blast that clears nearby shards.',
    'Near misses build your combo multiplier, up to x5.',
    'Each wave spawns faster, nastier shards. You have 3 lives.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 360 + i * 30));

  const blink = 0.7 + 0.3 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.ring;
  ctx.font = 'bold 26px monospace';
  ctx.fillText('CLICK OR PRESS ENTER TO PLAY', VIEW.width / 2, 560);
  ctx.globalAlpha = 1;

  ctx.fillStyle = COLORS.textDim;
  ctx.font = '15px monospace';
  ctx.fillText('A neon arcade original — no two runs play the same.', VIEW.width / 2, 610);
}

function drawGameOver(ctx, world) {
  dimScreen(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.danger;
  ctx.font = 'bold 72px monospace';
  ctx.shadowColor = COLORS.danger;
  ctx.shadowBlur = 26;
  ctx.fillText('GAME OVER', VIEW.width / 2, 240);
  ctx.shadowBlur = 0;

  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 18px monospace';
  ctx.fillText('FINAL SCORE', VIEW.width / 2, 310);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 64px monospace';
  ctx.shadowColor = COLORS.gold;
  ctx.shadowBlur = 18;
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW.width / 2, 380);
  ctx.shadowBlur = 0;

  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`WAVE ${world.wave}   •   ORBS ${world.orbsCollected}   •   KILLS ${world.kills}`, VIEW.width / 2, 440);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '19px monospace';
  ctx.fillText(`TAKEN DOWN BY A ${world.deathCause} SHARD`, VIEW.width / 2, 480);
  if (world.score >= world.best && world.score > 0) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 20px monospace';
    ctx.fillText('★ NEW BEST ★', VIEW.width / 2, 520);
  }

  const blink = 0.7 + 0.3 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.ring;
  ctx.font = 'bold 26px monospace';
  ctx.fillText('PRESS R OR CLICK — INSTANT RESTART', VIEW.width / 2, 590);
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  dimScreen(ctx, 0.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 56px monospace';
  ctx.fillText('PAUSED', VIEW.width / 2, 380);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '20px monospace';
  ctx.fillText('Press P to resume', VIEW.width / 2, 430);
}

export function renderWorld(ctx, world, paused) {
  ctx.save();
  if (world.shake > 0) {
    ctx.translate(
      (Math.random() - 0.5) * world.shake,
      (Math.random() - 0.5) * world.shake,
    );
  }
  drawBackground(ctx, world);
  for (const o of world.orbs) drawOrb(ctx, o, world.time);
  for (const b of world.bolts) {
    ctx.save();
    ctx.shadowColor = COLORS.bolt;
    ctx.shadowBlur = 10;
    ctx.fillStyle = COLORS.bolt;
    circle(ctx, b.x, b.y, b.radius);
    ctx.fill();
    ctx.restore();
  }
  for (const e of world.enemies) drawEnemy(ctx, e, world.time);
  if (world.state !== 'over') drawPlayer(ctx, world.player, world.time);
  drawParticles(ctx, world);
  drawFloaters(ctx, world);
  ctx.restore();

  // Red flash on a hit.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,59,48,${world.flash * 0.35})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  drawHud(ctx, world);
  if (world.state === 'title') drawTitle(ctx, world);
  else if (world.state === 'over') drawGameOver(ctx, world);
  else if (paused) drawPaused(ctx);
}
