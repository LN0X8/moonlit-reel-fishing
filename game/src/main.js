/**
 * Main entry point for Moonlit Reel.
 * Wires deterministic seed/shot URL parameters, HiDPI canvas sizing,
 * procedural WebAudio, world simulation, renderer, HUD, and unified input.
 */

import { createAudioEngine } from './audio.js';
import { createWorld, WORLD_H, WORLD_W } from './world.js';
import { renderWorld } from './render.js';
import { createHud } from './hud.js';
import { bindInput } from './input.js';
import { applyShotPreset } from './shots.js';

function parseQuery() {
  const params = new URLSearchParams(window.location.search);
  const seedParam = params.get('seed');
  const shotParam = params.get('shot');
  const seed = seedParam !== null && seedParam !== ''
    ? (/^-?\d+$/.test(seedParam) ? Number(seedParam) : seedParam)
    : Date.now();
  return { seed, shot: shotParam ? shotParam.toLowerCase() : null };
}

function configureCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(WORLD_W * dpr);
  canvas.height = Math.round(WORLD_H * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function bootGame() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) throw new Error('Moonlit Reel: #game-canvas not found');

  let ctx = configureCanvas(canvas);
  const { seed, shot } = parseQuery();
  const audio = createAudioEngine();
  const sim = createWorld({ seed, audio });
  const hud = createHud(sim, audio);
  const input = bindInput({ canvas, sim, audio, hud });

  if (shot) {
    applyShotPreset(sim, shot);
  } else {
    sim.showToast('Hold Click or Space to cast · W/S adjusts depth · B opens Tackle Shop', 4.5);
  }

  hud.sync(true);
  renderWorld(ctx, sim);

  window.addEventListener('resize', () => {
    ctx = configureCanvas(canvas);
    renderWorld(ctx, sim);
  });

  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    input.updateKeyboardAim(dt);
    sim.step(dt);
    renderWorld(ctx, sim);
    hud.sync(false);

    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame(frame);
}

bootGame();
