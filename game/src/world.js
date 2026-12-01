// The game world: player, enemies, orbs, bolts and particles, plus the
// rules that move them — waves, collisions, near-miss combo, scoring and
// lives. No drawing happens here; render.js reads this state.
import {
  ARENA, PLAYER, PULSE, ORB, COMBO, KILL_POINTS, WAVE_CLEAR_POINTS,
  ENEMY, ENEMY_LABEL, COLORS,
} from './config.js';
import { makeRng, range, pick, angleTo, clamp, distance } from './random.js';

export function createWorld(seed) {
  const rng = makeRng(seed);
  return {
    rng,
    time: 0,
    wave: 0,
    score: 0,
    best: 0,
    orbsCollected: 0,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    lives: PLAYER.lives,
    pulseCharges: PULSE.startCharges,
    pulseCooldown: 0,
    state: 'title', // title | playing | over
    deathCause: '',
    shake: 0,
    flash: 0,
    banner: '',
    bannerTimer: 0,
    waveState: 'idle', // idle | spawning | fighting | clear
    spawnQueue: [],
    spawnTimer: 0,
    orbTimer: 1,
    fireTimer: 0,
    player: freshPlayer(),
    enemies: [],
    orbs: [],
    bolts: [],
    particles: [],
    floaters: [],
    stars: makeStars(rng),
  };
}

function freshPlayer() {
  return {
    x: ARENA.x, y: ARENA.y, vx: 0, vy: 0,
    angle: -Math.PI / 2, invulnerable: 0, alive: true,
  };
}

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 90; i++) {
    stars.push({
      x: rng() * 1280, y: rng() * 800,
      r: range(rng, 0.6, 2.2), tw: range(rng, 0, Math.PI * 2),
    });
  }
  return stars;
}

export function multiplier(world) {
  return 1 + Math.min(world.combo, 40) * COMBO.step;
}

export function startGame(world) {
  const keepBest = world.best;
  const seed = Math.floor(world.rng() * 0xffffffff);
  const fresh = createWorld(seed);
  fresh.best = keepBest;
  Object.assign(world, fresh);
  world.state = 'playing';
  beginWave(world, 1);
}

export function beginWave(world, n) {
  world.wave = n;
  world.waveState = 'spawning';
  world.spawnQueue = buildWavePlan(world.rng, n);
  world.spawnTimer = 0.4;
  world.banner = `WAVE ${n}`;
  world.bannerTimer = 2.2;
}

function buildWavePlan(rng, n) {
  // Wave n: darts grow every wave, weavers from wave 2, spinners from
  // wave 3, splitters from wave 4. The plan is shuffled so the pattern
  // reads differently each wave instead of arriving in one clump.
  const plan = [];
  const darts = 4 + n;
  const weavers = n >= 2 ? Math.floor(n / 2) + 1 : 0;
  const spinners = n >= 3 ? Math.floor((n - 1) / 2) : 0;
  const splitters = n >= 4 ? Math.floor(n / 3) : 0;
  for (let i = 0; i < darts; i++) plan.push('dart');
  for (let i = 0; i < weavers; i++) plan.push('weaver');
  for (let i = 0; i < spinners; i++) plan.push('spinner');
  for (let i = 0; i < splitters; i++) plan.push('splitter');
  for (let i = plan.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [plan[i], plan[j]] = [plan[j], plan[i]];
  }
  return plan;
}

function speedScale(wave) {
  return Math.min(1 + 0.09 * (wave - 1), 2.0);
}

function spawnEnemy(world, kind) {
  const rng = world.rng;
  const a = rng() * Math.PI * 2;
  const x = ARENA.x + Math.cos(a) * (ARENA.radius - 8);
  const y = ARENA.y + Math.sin(a) * (ARENA.radius - 8);
  const base = ENEMY[kind];
  const enemy = {
    kind, x, y, vx: 0, vy: 0,
    radius: base.radius, hp: base.hp,
    speed: base.speed * speedScale(world.wave) * range(rng, 0.9, 1.1),
    angle: a, phase: rng() * Math.PI * 2,
    spin: pick(rng, [-1, 1]),
    nearMissed: false, born: world.time,
  };
  world.enemies.push(enemy);
  burst(world, x, y, COLORS[kind] || '#ffffff', 6, 90);
}

function spawnOrb(world) {
  const rng = world.rng;
  const a = rng() * Math.PI * 2;
  const d = range(rng, 40, ARENA.radius - 40);
  world.orbs.push({
    x: ARENA.x + Math.cos(a) * d,
    y: ARENA.y + Math.sin(a) * d,
    vx: range(rng, -ORB.driftSpeed, ORB.driftSpeed),
    vy: range(rng, -ORB.driftSpeed, ORB.driftSpeed),
    radius: ORB.radius, phase: rng() * Math.PI * 2, born: world.time,
  });
}

// Stage a busy field for a screenshot: spawn real enemies through the
// normal spawn path and real orbs, so the frame shows the game at its
// busiest instead of an empty arena between waves.
export function stageScene(world, kinds, orbCount) {
  for (const kind of kinds) spawnEnemy(world, kind);
  for (let i = 0; i < orbCount; i++) spawnOrb(world);
  // A couple of bolts mid-flight, fired the same way the ship fires.
  const p = world.player;
  const target = nearestEnemy(world);
  if (target) {
    const a = angleTo(p.x, p.y, target.x, target.y);
    world.bolts.push({
      x: p.x + Math.cos(a) * 90, y: p.y + Math.sin(a) * 90,
      vx: Math.cos(a) * PLAYER.boltSpeed, vy: Math.sin(a) * PLAYER.boltSpeed,
      radius: PLAYER.boltRadius, life: PLAYER.boltLife,
    });
  }
}

export function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: range(world.rng, 0.3, 0.7), maxLife: 0.7,
      radius: range(world.rng, 2, 4.5), color,
    });
  }
}

function floater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, life: 1 });
}

function addScore(world, base, x, y, label) {
  const gained = Math.round(base * multiplier(world));
  world.score += gained;
  if (label) floater(world, x, y, `${label} +${gained}`, '#ffffff');
  return gained;
}

function damageEnemy(world, enemy, index) {
  enemy.hp -= 1;
  if (enemy.hp > 0) return;
  world.enemies.splice(index, 1);
  world.kills += 1;
  addScore(world, KILL_POINTS[enemy.kind], enemy.x, enemy.y, ENEMY_LABEL[enemy.kind]);
  burst(world, enemy.x, enemy.y, COLORS[enemy.kind], 14, 180);
  if (enemy.kind === 'splitter') {
    for (let i = 0; i < 2; i++) {
      const a = world.rng() * Math.PI * 2;
      world.enemies.push({
        kind: 'mote', x: enemy.x, y: enemy.y,
        vx: Math.cos(a) * 200, vy: Math.sin(a) * 200,
        radius: ENEMY.mote.radius, hp: 1,
        speed: ENEMY.mote.speed * speedScale(world.wave),
        angle: a, phase: world.rng() * Math.PI * 2, spin: 1,
        nearMissed: false, born: world.time,
      });
    }
  }
}

export function firePulse(world, audio) {
  if (world.pulseCharges <= 0 || world.pulseCooldown > 0) return false;
  world.pulseCharges -= 1;
  world.pulseCooldown = PULSE.cooldownSeconds;
  const p = world.player;
  burst(world, p.x, p.y, COLORS.ring, 26, 420);
  world.shake = Math.max(world.shake, 6);
  let hitAny = false;
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    if (distance(p.x, p.y, e.x, e.y) < PULSE.radius + e.radius) {
      damageEnemy(world, e, i);
      hitAny = true;
    }
  }
  if (hitAny) audio.pulse();
  return true;
}

function killPlayer(world, cause, audio) {
  const p = world.player;
  world.lives -= 1;
  world.combo = 0;
  world.comboTimer = 0;
  world.deathCause = cause;
  world.shake = 14;
  world.flash = 0.5;
  burst(world, p.x, p.y, COLORS.player, 30, 320);
  audio.hit();
  if (world.lives <= 0) {
    world.state = 'over';
    world.best = Math.max(world.best, world.score);
    audio.gameOver();
  } else {
    p.invulnerable = PLAYER.invulnerableSeconds;
    p.x = ARENA.x;
    p.y = ARENA.y;
    p.vx = 0;
    p.vy = 0;
    // Clear the immediate neighbourhood so the respawn is fair.
    for (let i = world.enemies.length - 1; i >= 0; i--) {
      const e = world.enemies[i];
      if (distance(p.x, p.y, e.x, e.y) < 120) {
        burst(world, e.x, e.y, COLORS[e.kind], 8, 140);
        world.enemies.splice(i, 1);
      }
    }
  }
}

function steerPlayer(world, input, dt) {
  const p = world.player;
  let ax = 0;
  let ay = 0;
  if (input.held.has('up')) ay -= 1;
  if (input.held.has('down')) ay += 1;
  if (input.held.has('left')) ax -= 1;
  if (input.held.has('right')) ax += 1;
  const mouseFresh = performance.now() - input.mouse.movedAt < 900 && input.mouse.inside;
  if ((ax !== 0 || ay !== 0)) {
    const len = Math.hypot(ax, ay);
    ax /= len;
    ay /= len;
  } else if (mouseFresh) {
    // Mouse steers: the ship chases the pointer, same speed cap.
    const dx = input.mouse.x - p.x;
    const dy = input.mouse.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      ax = dx / d;
      ay = dy / d;
    }
  }
  p.vx += ax * PLAYER.accel * dt;
  p.vy += ay * PLAYER.accel * dt;
  const damp = Math.exp(-PLAYER.drag * dt);
  p.vx *= damp;
  p.vy *= damp;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > PLAYER.maxSpeed) {
    p.vx = (p.vx / speed) * PLAYER.maxSpeed;
    p.vy = (p.vy / speed) * PLAYER.maxSpeed;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Stay inside the ring.
  const dx = p.x - ARENA.x;
  const dy = p.y - ARENA.y;
  const d = Math.hypot(dx, dy);
  const maxD = ARENA.radius - PLAYER.radius - 4;
  if (d > maxD) {
    p.x = ARENA.x + (dx / d) * maxD;
    p.y = ARENA.y + (dy / d) * maxD;
    const nx = dx / d;
    const ny = dy / d;
    const dot = p.vx * nx + p.vy * ny;
    if (dot > 0) {
      p.vx -= dot * nx;
      p.vy -= dot * ny;
    }
  }
  if (speed > 20) p.angle = Math.atan2(p.vy, p.vx);
}

function nearestEnemy(world) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  for (const e of world.enemies) {
    const d = distance(p.x, p.y, e.x, e.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

function updateEnemy(world, e, dt) {
  const p = world.player;
  const toPlayer = angleTo(e.x, e.y, p.x, p.y);
  if (e.kind === 'dart') {
    e.vx = Math.cos(toPlayer) * e.speed;
    e.vy = Math.sin(toPlayer) * e.speed;
  } else if (e.kind === 'weaver') {
    const wobble = Math.sin(world.time * 4 + e.phase) * 1.4;
    const a = toPlayer + wobble * 0.35;
    e.vx = Math.cos(a) * e.speed;
    e.vy = Math.sin(a) * e.speed;
  } else if (e.kind === 'mote') {
    // Motes keep the velocity they were born with and bounce off the ring.
    const d = distance(e.x, e.y, ARENA.x, ARENA.y);
    if (d > ARENA.radius - e.radius) {
      const nx = (e.x - ARENA.x) / d;
      const ny = (e.y - ARENA.y) / d;
      const dot = e.vx * nx + e.vy * ny;
      e.vx -= 2 * dot * nx;
      e.vy -= 2 * dot * ny;
    }
  } else if (e.kind === 'spinner') {
    // Circles the arena, then lunges at the player in bursts.
    e.phase += dt * e.spin * 1.6;
    const orbitR = ARENA.radius - 60;
    const tx = ARENA.x + Math.cos(e.phase) * orbitR;
    const ty = ARENA.y + Math.sin(e.phase) * orbitR;
    const lunge = Math.sin(world.time * 0.9 + e.phase) > 0.55;
    const targetX = lunge ? p.x : tx;
    const targetY = lunge ? p.y : ty;
    const a = angleTo(e.x, e.y, targetX, targetY);
    const sp = lunge ? e.speed * 2.1 : e.speed;
    e.vx = Math.cos(a) * sp;
    e.vy = Math.sin(a) * sp;
  } else {
    // splitter drifts toward the player, slower but wide.
    e.vx = Math.cos(toPlayer) * e.speed;
    e.vy = Math.sin(toPlayer) * e.speed;
  }
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  e.angle = Math.atan2(e.vy, e.vx);
  // Enemies never leave the ring either.
  const dx = e.x - ARENA.x;
  const dy = e.y - ARENA.y;
  const d = Math.hypot(dx, dy);
  const maxD = ARENA.radius - e.radius;
  if (d > maxD && e.kind !== 'mote') {
    e.x = ARENA.x + (dx / d) * maxD;
    e.y = ARENA.y + (dy / d) * maxD;
  }
}

export function updateWorld(world, input, dt, audio) {
  world.time += dt;
  world.shake = Math.max(0, world.shake - dt * 30);
  world.flash = Math.max(0, world.flash - dt * 1.6);
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  for (const s of world.stars) s.tw += dt;

  // Particles and floaters always animate, even on title / game over.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.exp(-2 * dt);
    pt.vy *= Math.exp(-2 * dt);
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i];
    f.life -= dt * 0.9;
    f.y -= 34 * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }

  if (world.state !== 'playing') return;

  const p = world.player;
  if (p.invulnerable > 0) p.invulnerable -= dt;
  if (world.pulseCooldown > 0) world.pulseCooldown -= dt;
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }

  steerPlayer(world, input, dt);

  // Auto-fire at the nearest enemy: the ship always shoots, the player
  // aims by positioning. Space / click is the pulse blast instead.
  world.fireTimer -= dt;
  if (world.fireTimer <= 0 && world.enemies.length > 0) {
    const target = nearestEnemy(world);
    if (target) {
      const a = angleTo(p.x, p.y, target.x, target.y);
      world.bolts.push({
        x: p.x + Math.cos(a) * 20, y: p.y + Math.sin(a) * 20,
        vx: Math.cos(a) * PLAYER.boltSpeed, vy: Math.sin(a) * PLAYER.boltSpeed,
        radius: PLAYER.boltRadius, life: PLAYER.boltLife,
      });
      world.fireTimer = PLAYER.fireInterval;
      audio.shoot();
    }
  }

  // Wave spawning, staggered so the pattern arrives in readable drips —
  // and in clusters from wave 3 on, so standing still stops working:
  // several shards arrive together and the ship can only shoot one.
  if (world.waveState === 'spawning') {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      const cluster = Math.min(1 + Math.floor(world.wave / 3), 3);
      for (let i = 0; i < cluster; i++) {
        const kind = world.spawnQueue.shift();
        if (!kind) break;
        spawnEnemy(world, kind);
      }
      world.spawnTimer = Math.max(0.35, 0.8 - world.wave * 0.03);
      if (world.spawnQueue.length === 0) world.waveState = 'fighting';
    }
  }

  // Orbs drift in on a timer, capped so the field never floods.
  world.orbTimer -= dt;
  if (world.orbTimer <= 0) {
    if (world.orbs.length < ORB.maxOnField) spawnOrb(world);
    world.orbTimer = ORB.spawnInterval;
  }

  for (const e of world.enemies) updateEnemy(world, e, dt);

  for (const o of world.orbs) {
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    const d = distance(o.x, o.y, ARENA.x, ARENA.y);
    if (d > ARENA.radius - o.radius) {
      const nx = (o.x - ARENA.x) / d;
      const ny = (o.y - ARENA.y) / d;
      const dot = o.vx * nx + o.vy * ny;
      o.vx -= 2 * dot * nx;
      o.vy -= 2 * dot * ny;
    }
  }

  // Bolts fly, hit enemies, die at the ring.
  for (let i = world.bolts.length - 1; i >= 0; i--) {
    const b = world.bolts[i];
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    let dead = b.life <= 0 || distance(b.x, b.y, ARENA.x, ARENA.y) > ARENA.radius;
    if (!dead) {
      for (let j = world.enemies.length - 1; j >= 0; j--) {
        const e = world.enemies[j];
        if (distance(b.x, b.y, e.x, e.y) < b.radius + e.radius) {
          burst(world, b.x, b.y, COLORS.bolt, 5, 120);
          damageEnemy(world, e, j);
          audio.kill();
          dead = true;
          break;
        }
      }
    }
    if (dead) world.bolts.splice(i, 1);
  }

  // Orbs: collect for score, and collecting refreshes the combo clock.
  for (let i = world.orbs.length - 1; i >= 0; i--) {
    const o = world.orbs[i];
    if (distance(p.x, p.y, o.x, o.y) < PLAYER.radius + o.radius + 4) {
      world.orbs.splice(i, 1);
      world.orbsCollected += 1;
      world.combo = Math.min(world.combo + 1, 40);
      world.comboTimer = COMBO.decaySeconds;
      addScore(world, ORB.points, o.x, o.y, 'ORB');
      burst(world, o.x, o.y, COLORS.orb, 10, 150);
      audio.collect();
    }
  }

  // Enemies: near-miss pays, contact costs a life. The reason for every
  // death is the enemy kind that touched the player.
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    const d = distance(p.x, p.y, e.x, e.y);
    if (!e.nearMissed && d < PLAYER.radius + COMBO.nearMissRadius && d >= PLAYER.radius + e.radius) {
      e.nearMissed = true;
      world.combo = Math.min(world.combo + 1, 40);
      world.comboTimer = COMBO.decaySeconds;
      addScore(world, COMBO.nearMissPoints, p.x, p.y - 30, 'NEAR MISS');
      audio.nearMiss();
    }
    if (d < PLAYER.radius + e.radius - 2) {
      if (p.invulnerable <= 0) {
        killPlayer(world, ENEMY_LABEL[e.kind], audio);
        if (world.state !== 'playing') return;
      }
    }
  }

  // Wave cleared: bonus, a pulse charge back, and the next wave.
  if (world.waveState === 'fighting' && world.enemies.length === 0) {
    world.waveState = 'clear';
    const bonus = WAVE_CLEAR_POINTS * world.wave;
    world.score += bonus;
    world.pulseCharges = Math.min(world.pulseCharges + 1, PULSE.maxCharges);
    world.banner = `WAVE ${world.wave} CLEAR  +${bonus}`;
    world.bannerTimer = 2.4;
    audio.waveClear();
    world.clearTimer = 2.4;
  }
  if (world.waveState === 'clear') {
    world.clearTimer -= dt;
    if (world.clearTimer <= 0) beginWave(world, world.wave + 1);
  }
}

export function hudSnapshot(world) {
  return {
    state: world.state,
    score: world.score,
    best: world.best,
    wave: world.wave,
    lives: world.lives,
    combo: world.combo,
    multiplier: Math.round(multiplier(world) * 10) / 10,
    pulse: world.pulseCharges,
    enemies: world.enemies.length,
    orbs: world.orbs.length,
  };
}
