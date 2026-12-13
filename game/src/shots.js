/**
 * Deterministic showcase presets for `?shot=cover|play|catch|shop`.
 * Uses live simulation entities, species, gear, renderer, and HUD.
 */

import { getSpeciesById } from './species.js';
import { getMouthOffset } from './fish-art.js';
import { getFightSurfaceX } from './render.js';
import { PIER_EDGE_X, WATER_Y, depthRatioToY } from './world.js';

function makeSwimmer(speciesId, x, depthRatio, facing, sizeScale, phase, ai = 'swim') {
  const species = getSpeciesById(speciesId);
  const y = depthRatioToY(depthRatio);
  return {
    id: `shot-${speciesId}-${Math.round(x)}`,
    species, x, y, homeY: y, depthRatio, facing,
    angle: ai === 'hooked' ? 0.28 : 0.02 * facing,
    speed: 34, phase, sizeScale, ai, aiTimer: 2, nibblesLeft: 1,
  };
}

const SAMPLE_CATCHES = [
  ['c-1', 'silver-dace', 'Silver Dace', 'common', 0.68, 29, 0.61, 34, false, 1, 'Lantern Pier', '15:35', true],
  ['c-2', 'reed-pike', 'Reed Pike', 'uncommon', 3.92, 76, 0.68, 96, true, 2, 'Whispering Reeds', '16:50', false],
  ['c-3', 'velvet-koi', 'Velvet Koi', 'rare', 3.45, 57, 0.64, 148, false, 3, 'Whispering Reeds', '18:10', false],
  ['c-4', 'lantern-carp', 'Lantern Carp', 'rare', 5.12, 69, 0.74, 184, true, 4, 'Lantern Pier', '19:45', false],
  ['c-5', 'moonveil-sturgeon', 'Moonveil Sturgeon', 'epic', 11.42, 126, 0.82, 285, true, 5, 'Sunken Lantern Reef', '21:18', false],
];

function seedSampleCatches(world, count) {
  world.dayCatches = SAMPLE_CATCHES.slice(0, count).map(([id, speciesId, name, rarity, kg, cm, sizeRatio, value, isRecord, streak, spotName, timeStr, sold]) => ({
    id, speciesId, name, rarity, kg, cm, sizeRatio, value, isRecord, cleanHook: true, streak, spotName, timeStr, sold,
  }));
  world.soldGoldToday = world.dayCatches.filter((c) => c.sold).reduce((s, c) => s + c.value, 0);
  world.lastCatch = world.dayCatches[world.dayCatches.length - 1] ?? null;
  world.records = { 'silver-dace': 0.68, 'reed-pike': 3.92, 'velvet-koi': 3.45, 'lantern-carp': 5.12, 'moonveil-sturgeon': 11.42 };
}

export function applyShotPreset(sim, shotName) {
  const { world } = sim;
  world.clockSec = 14.4;
  world.frozenForShot = true;
  world.particles = [];
  world.ripples = [];
  world.bubbles = [];
  world.popups = [];
  world.toast = { text: '', timer: 0 };

  if (shotName === 'cover') {
    world.spotId = 'pier';
    world.minutes = 1192; // 19:52 Dusk with moonrise & warm lantern
    world.windKnots = 3.4;
    world.ownedRods = new Set(['willow', 'cedar']);
    world.ownedLines = new Set(['hemp', 'silk']);
    world.ownedBaits = new Set(['dough', 'minnow', 'jig']);
    world.ownedCharms = new Set(['moonbell']);
    world.unlockedSpots = new Set(['pier', 'reeds', 'reef']);
    world.rodId = 'cedar';
    world.lineId = 'silk';
    world.baitId = 'jig';
    world.depthIndex = 1;
    world.purse = 165;
    world.streak = 3;
    world.bestStreakToday = 3;
    seedSampleCatches(world, 4);

    const hooked = makeSwimmer('lantern-carp', 760, 0.48, -1, 1.24, 1.35, 'hooked');
    world.fish = [
      makeSwimmer('silver-dace', 430, 0.19, 1, 0.92, 0.8),
      makeSwimmer('amber-sunperch', 520, 0.30, -1, 0.96, 2.1),
      makeSwimmer('copper-brookie', 1035, 0.36, -1, 1.0, 1.6),
      makeSwimmer('dusk-walleye', 980, 0.68, -1, 1.06, 0.4),
      makeSwimmer('glassfin-eel', 510, 0.78, 1, 1.02, 2.7),
      makeSwimmer('moonveil-sturgeon', 865, 0.86, -1, 1.05, 1.1),
      hooked,
    ];

    world.phase = 'fighting';
    world.reelingInput = false;
    world.rodBend = 0.96;
    const m = getMouthOffset(hooked.species, hooked.facing, hooked.angle, hooked.sizeScale * 1.18);
    world.hook = { x: hooked.x + m.dx, y: hooked.y + m.dy, depthRatio: 0.48 };
    const sx = getFightSurfaceX(world);
    world.bobber = { x: sx, y: WATER_Y, vy: 0, submerge: 0, twitch: 0 };
    world.fight = {
      fish: hooked, species: hooked.species,
      specimen: { kg: 5.48, cm: 71, sizeRatio: 0.79, value: 196, streakBonusPct: 0.36, isTrophy: true },
      cleanHook: true, stamina: 42, maxStamina: 96, tension: 0.73,
      distance: hooked.x - PIER_EDGE_X, maxDistance: 720,
      state: 'surging', stateTimer: 1.1, snapTimer: 0.2, slackTimer: 0, elapsed: 4.2,
    };

    sim.addRipple(sx, 52, 'rgba(255, 224, 138, 0.9)', 60);
    world.ripples[0].r = 22; world.ripples[0].alpha = 0.82;
    sim.addRipple(sx, 78, 'rgba(205, 242, 255, 0.75)', 60);
    world.ripples[1].r = 46; world.ripples[1].alpha = 0.54;
    for (const [dx, dy, r] of [[-12, -12, 3.2], [-3, -22, 2.8], [8, -16, 3.5], [18, -9, 2.5], [-19, -7, 2.2], [3, -28, 2.4]]) {
      world.particles.push({ x: sx + dx, y: WATER_Y + dy, vx: 0, vy: 0, r, age: 0.1, life: 1, gravity: 0, color: '#e6f8ff' });
    }
    for (const [bx, by, r] of [[818, hooked.y - 6, 4.2], [834, hooked.y - 18, 3.4], [848, hooked.y - 28, 2.8], [822, hooked.y + 10, 3.0], [860, hooked.y - 42, 3.8], [798, hooked.y - 22, 2.5], [508, 560, 2.8], [975, 515, 3.1]]) {
      world.bubbles.push({ x: bx, y: by, r, vy: -36, wobble: 0, alpha: 0.72 });
    }
    world.overlay = null;
    return true;
  }

  if (shotName === 'play') {
    world.spotId = 'reeds';
    world.minutes = 1048; // 17:28 Golden Hour
    world.windKnots = -2.4;
    world.ownedRods = new Set(['willow', 'cedar']);
    world.ownedLines = new Set(['hemp', 'silk']);
    world.ownedBaits = new Set(['dough', 'minnow']);
    world.rodId = 'cedar'; world.lineId = 'silk'; world.baitId = 'minnow';
    world.depthIndex = 0; world.purse = 120; world.streak = 2; world.bestStreakToday = 2;
    seedSampleCatches(world, 3);

    const biter = makeSwimmer('reed-pike', 648, 0.37, 1, 1.15, 1.1, 'bite');
    biter.angle = -0.22;
    const pm = getMouthOffset(biter.species, biter.facing, biter.angle, biter.sizeScale * 1.18);
    world.fish = [
      makeSwimmer('amber-sunperch', 455, 0.25, 1, 1.0, 0.6),
      makeSwimmer('silver-dace', 525, 0.17, 1, 0.94, 2.2),
      makeSwimmer('velvet-koi', 895, 0.31, -1, 1.12, 1.4),
      makeSwimmer('copper-brookie', 815, 0.56, -1, 1.05, 0.9),
      makeSwimmer('lantern-carp', 540, 0.66, 1, 1.02, 2.4),
      makeSwimmer('dusk-walleye', 1020, 0.74, -1, 1.02, 1.9),
      biter,
    ];

    world.phase = 'bite';
    world.biteFish = biter; world.biteWindow = 1.45; world.biteTimer = 1.05; world.rodBend = 0.26;
    world.hook = { x: biter.x + pm.dx, y: biter.y + pm.dy, depthRatio: 0.34 };
    world.bobber = { x: world.hook.x + 2, y: WATER_Y, vy: 0, submerge: 0.92, twitch: 0 };

    sim.addRipple(world.bobber.x, 48, 'rgba(255, 214, 108, 0.95)', 60);
    world.ripples[0].r = 22; world.ripples[0].alpha = 0.88;
    sim.addRipple(world.bobber.x, 80, 'rgba(220, 248, 255, 0.85)', 60);
    world.ripples[1].r = 46; world.ripples[1].alpha = 0.6;
    for (const [dx, dy, r] of [[-14, -14, 3.1], [-2, -22, 2.6], [14, -15, 3.0]]) {
      world.particles.push({ x: world.bobber.x + dx, y: WATER_Y + dy, vx: 0, vy: 0, r, age: 0.1, life: 1, gravity: 0, color: '#fff3cf' });
    }
    for (const [bx, by, r] of [[692, biter.y - 20, 3.4], [706, biter.y - 34, 2.6], [890, 440, 3.0]]) {
      world.bubbles.push({ x: bx, y: by, r, vy: -34, wobble: 0, alpha: 0.68 });
    }
    world.overlay = null;
    return true;
  }

  if (shotName === 'catch') {
    world.spotId = 'reef';
    world.minutes = 1282; // 21:22 Moonlit
    world.windKnots = 1.9;
    world.ownedRods = new Set(['willow', 'cedar', 'graphite']);
    world.ownedLines = new Set(['hemp', 'silk', 'fluoro']);
    world.ownedBaits = new Set(['dough', 'minnow', 'jig']);
    world.ownedCharms = new Set(['moonbell']);
    world.unlockedSpots = new Set(['pier', 'reeds', 'reef']);
    world.rodId = 'graphite'; world.lineId = 'fluoro'; world.baitId = 'jig';
    world.depthIndex = 2; world.purse = 215; world.streak = 5; world.bestStreakToday = 5;
    seedSampleCatches(world, 5);
    world.fish = [
      makeSwimmer('astral-moonfin', 980, 0.54, -1, 1.12, 1.3),
      makeSwimmer('glassfin-eel', 470, 0.72, 1, 1.08, 0.8),
      makeSwimmer('dusk-walleye', 690, 0.58, -1, 1.0, 2.0),
      makeSwimmer('lantern-carp', 360, 0.44, 1, 1.04, 1.2),
    ];
    world.phase = 'idle'; world.rodBend = 0.05; world.overlay = 'catch'; world.showLedgerWithCatch = true;
    return true;
  }

  if (shotName === 'shop') {
    world.spotId = 'pier';
    world.minutes = 1230; // 20:30 Dusk
    world.windKnots = 2.6;
    world.ownedRods = new Set(['willow', 'cedar']);
    world.ownedLines = new Set(['hemp', 'silk']);
    world.ownedBaits = new Set(['dough', 'minnow', 'jig']);
    world.unlockedSpots = new Set(['pier', 'reeds', 'reef']);
    world.rodId = 'cedar'; world.lineId = 'silk'; world.baitId = 'jig';
    world.purse = 260; world.streak = 4; world.bestStreakToday = 5;
    seedSampleCatches(world, 5);
    world.fish = [
      makeSwimmer('lantern-carp', 720, 0.48, -1, 1.15, 0.7),
      makeSwimmer('velvet-koi', 490, 0.36, 1, 1.05, 1.9),
      makeSwimmer('moonveil-sturgeon', 860, 0.82, -1, 1.1, 1.1),
      makeSwimmer('glassfin-eel', 610, 0.72, 1, 1.0, 2.4),
    ];
    world.phase = 'idle'; world.rodBend = 0.05; world.overlay = 'shop'; world.showLedgerWithCatch = false;
    return true;
  }

  return false;
}
