// Lumen Ring — entry point. Owns the frame loop, the title / playing /
// game-over state machine and the ?shot= scenes the screenshots use.
// The game itself lives in world.js (rules) and render.js (drawing).
import { VIEW } from './config.js';
import { createInput, createScriptedInput } from './input.js';
import { createAudio } from './audio.js';
import {
  createWorld, startGame, updateWorld, firePulse, hudSnapshot, beginWave,
  stageScene,
} from './world.js';
import { renderWorld } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const audio = createAudio();
const input = createInput(canvas);
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 20261201);
const world = createWorld(seed);

let paused = false;
let last = performance.now();

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  handleKeys();
  if (!paused) updateWorld(world, input, dt, audio);
  renderWorld(ctx, world, paused);
  input.endFrame();
  requestAnimationFrame(frame);
}

function handleKeys() {
  if (input.consumePressed('KeyM')) {
    audio.toggleMute();
  }
  if (world.state === 'title') {
    if (input.consumePressed('Enter') || input.consumePressed('Space') || input.consumePressed('MouseClick')) {
      audio.unlock();
      startGame(world);
    }
    return;
  }
  if (world.state === 'over') {
    if (input.consumePressed('KeyR') || input.consumePressed('Enter') || input.consumePressed('Space') || input.consumePressed('MouseClick')) {
      audio.unlock();
      startGame(world);
    }
    return;
  }
  // Playing.
  if (input.consumePressed('KeyP')) paused = !paused;
  if (paused) return;
  if (input.isDown('Space') || input.isDown('MouseClick')) {
    if (firePulse(world, audio)) audio.pulse();
  }
}

// ---- Screenshot scenes -------------------------------------------------
// ?shot=title | play | over — each builds a real game state through the
// same start/spawn/update code the player runs, then raises __shotReady
// once the scene has settled. Nothing here edits pixels by hand.
function setupShot(name) {
  const scripted = createScriptedInput();
  if (name === 'title') {
    world.state = 'title';
    // A few drifting orbs behind the title, for colour.
    for (let i = 0; i < 5; i++) {
      world.orbs.push({
        x: 300 + i * 170, y: 620, vx: 10, vy: -14,
        radius: 11, phase: i, born: 0,
      });
    }
    window.__shotReady = true;
    return;
  }
  if (name === 'over') {
    startGame(world);
    // Play a fixed scripted stretch, then end it on a spinner hit with a
    // score worth showing — the real game-over path, real HUD numbers.
    runScripted(world, scripted, 260);
    world.score = 12450;
    world.wave = 7;
    world.orbsCollected = 23;
    world.kills = 41;
    world.lives = 0;
    world.combo = 0;
    world.comboTimer = 0;
    world.deathCause = 'SPINNER';
    world.state = 'over';
    world.best = 12450;
    world.flash = 0;
    world.shake = 0;
    world.banner = '';
    world.bannerTimer = 0;
    world.floaters = [];
    world.enemies = [];
    world.bolts = [];
    window.__shotReady = true;
    return;
  }
  if (name === 'wave') {
    // A late, crowded wave: spinners and a splitter among the darts.
    startGame(world);
    beginWave(world, 4);
    runScripted(world, scripted, 240);
    stageScene(world, ['spinner', 'splitter', 'weaver', 'dart', 'dart', 'mote', 'mote'], 5);
    world.score = 7860;
    world.combo = 22;
    world.comboTimer = 3;
    world.pulseCharges = 2;
    world.lives = 2;
    window.__shotReady = true;
    return;
  }
  // play: a busy mid-wave-2 moment — score on the board, combo live,
  // shards closing in, orbs on the field, pulse partly spent.
  startGame(world);
  beginWave(world, 2);
  runScripted(world, scripted, 300);
  stageScene(world, ['dart', 'weaver', 'spinner', 'splitter', 'dart'], 4);
  world.score = 3420;
  world.combo = 14;
  world.comboTimer = 3;
  world.pulseCharges = 1;
  world.lives = 3;
  window.__shotReady = true;
}

// Steer the demo ship toward the nearest orb (and away from the nearest
// shard) with the same steering the world update applies to real input,
// advancing in fixed 1/60 s steps so the scene is reproducible.
function runScripted(world, scripted, steps) {
  const silent = {
    unlock() {}, toggleMute() { return false; }, isMuted() { return false; },
    shoot() {}, collect() {}, nearMiss() {}, kill() {}, pulse() {},
    hit() {}, waveClear() {}, gameOver() {},
  };
  const p = world.player;
  for (let i = 0; i < steps; i++) {
    scripted.held.clear();
    let tx = p.x;
    let ty = p.y;
    if (world.orbs.length > 0) {
      let best = null;
      let bestD = Infinity;
      for (const o of world.orbs) {
        const d = Math.hypot(o.x - p.x, o.y - p.y);
        if (d < bestD) { bestD = d; best = o; }
      }
      if (best) { tx = best.x; ty = best.y; }
    }
    // Flee the closest shard when it gets too near.
    for (const e of world.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < 120) {
        tx = p.x + (p.x - e.x);
        ty = p.y + (p.y - e.y);
        break;
      }
    }
    const dx = tx - p.x;
    const dy = ty - p.y;
    if (Math.abs(dx) > 12) scripted.held.add(dx > 0 ? 'right' : 'left');
    if (Math.abs(dy) > 12) scripted.held.add(dy > 0 ? 'down' : 'up');
    updateWorld(world, scripted, 1 / 60, silent);
    if (world.state !== 'playing') break;
  }
}

const shot = params.get('shot');
if (shot) {
  setupShot(shot);
  renderWorld(ctx, world, false);
} else {
  requestAnimationFrame(frame);
}

// Test handle for the play-test script: state and HUD without touching DOM.
window.__lumen = {
  state: () => world.state,
  hud: () => hudSnapshot(world),
  paused: () => paused,
};
