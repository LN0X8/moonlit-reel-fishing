/**
 * Core Moonlit Reel simulation engine.
 * Drives day/time progression, wind gusts, spot ecology, casting arc physics,
 * fish attraction & bite telegraphs, tension-vs-stamina reeling fights,
 * catch ledger, gear upgrades, and multi-day progression.
 */

import { createRng } from './rng.js';
import { SPECIES, computeSpawnWeight, rollSpecimenStats } from './species.js';
import { getMouthOffset } from './fish-art.js';
import {
  BAITS, CHARMS, DEPTH_MODES, LINES, RODS, SPOTS,
  getBaitById, getLineById, getRodById, getSpotById,
} from './gear.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const WATER_Y = 330;
export const BED_Y = 694;
export const PIER_EDGE_X = 248;
export const ANGLER_X = 192;
export const ANGLER_Y = 266;

const DAY_START_MIN = 900; // 15:00
const DAY_END_MIN = 1440;  // 24:00
const DAY_RATE = 2.55;     // game-minutes per real second

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function getTimePhase(minutes) {
  if (minutes < 1040) return 'afternoon';
  if (minutes < 1150) return 'golden';
  if (minutes < 1245) return 'dusk';
  return 'moonlit';
}

export function formatClock(minutes) {
  const m = Math.floor(clamp(minutes, 0, 1440));
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function depthRatioToY(depthRatio) {
  return WATER_Y + 34 + clamp(depthRatio, 0.05, 0.96) * (BED_Y - WATER_Y - 56);
}

export function createWorld({ seed = Date.now(), audio = null } = {}) {
  const rng = createRng(seed);

  const world = {
    seed, rng, audio,
    clockSec: 0, day: 1, minutes: DAY_START_MIN,
    paused: false, overlay: null, showLedgerWithCatch: false, frozenForShot: false,

    // Economy, gear & spots
    purse: 35, spotId: 'pier', rodId: 'willow', lineId: 'hemp', baitId: 'dough', depthIndex: 1,
    ownedRods: new Set(['willow']), ownedLines: new Set(['hemp']),
    ownedBaits: new Set(['dough']), ownedCharms: new Set(),
    unlockedSpots: new Set(['pier', 'reeds']),

    // Day ledger & records
    dayCatches: [], soldGoldToday: 0, streak: 0, bestStreakToday: 0, records: {}, lastCatch: null,

    // Environment & cast rig
    windKnots: 2.2, windTarget: 2.4, windTimer: 8,
    phase: 'idle', aimTargetX: 700, chargePower: 0, chargeDir: 1,
    castStart: { x: 265, y: 205 }, castEnd: { x: 700, y: WATER_Y }, castProgress: 0, castDuration: 0.72,
    bobber: { x: 700, y: WATER_Y, vy: 0, submerge: 0, twitch: 0 },
    hook: { x: 700, y: WATER_Y + 24, depthRatio: 0.1 },

    // Bite & fight state
    biteFish: null, biteTimer: 0, biteWindow: 1.45,
    fight: null, landing: null, reelingInput: false, rodBend: 0,

    // Live entities & VFX
    fish: [], particles: [], ripples: [], bubbles: [], popups: [],
    toast: { text: '', timer: 0 },
  };

  const currentSpot = () => getSpotById(world.spotId);
  const currentRod = () => getRodById(world.rodId);
  const currentLine = () => getLineById(world.lineId);
  const currentBait = () => getBaitById(world.baitId);
  const currentDepthMode = () => DEPTH_MODES[world.depthIndex] ?? DEPTH_MODES[1];
  const hasMoonbell = () => world.ownedCharms.has('moonbell');

  function showToast(text, duration = 2.6) {
    world.toast.text = text;
    world.toast.timer = duration;
  }

  function addPopup(x, y, text, color = '#ffe58f', scale = 1) {
    world.popups.push({ x, y, text, color, scale, age: 0, life: 1.55 });
  }

  function addRipple(x, maxR = 46, color = 'rgba(220, 246, 255, 0.75)', speed = 64) {
    world.ripples.push({ x, y: WATER_Y, r: 4, maxR, color, speed, alpha: 0.85 });
  }

  function addSplash(x, y, count = 14, power = 1, color = '#d6f4ff') {
    for (let i = 0; i < count; i++) {
      const a = rng.range(-Math.PI * 0.92, -Math.PI * 0.08);
      const spd = rng.range(60, 210) * power;
      world.particles.push({
        x: x + rng.range(-10, 10), y,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 35 * power,
        r: rng.range(1.8, 4.2) * Math.min(power, 1.4),
        life: rng.range(0.38, 0.82), age: 0, gravity: 460, color,
      });
    }
  }

  function addBubbles(x, y, count = 4) {
    for (let i = 0; i < count; i++) {
      world.bubbles.push({
        x: x + rng.range(-14, 14), y: y + rng.range(-8, 8),
        r: rng.range(1.6, 4.4), vy: rng.range(-28, -58),
        wobble: rng.range(0, Math.PI * 2), alpha: rng.range(0.35, 0.78),
      });
    }
  }

  function spawnOneFish(initial = false) {
    const timePhase = getTimePhase(world.minutes);
    const bait = currentBait();
    const species = rng.weightedPick(SPECIES, (sp) =>
      computeSpawnWeight(sp, world.spotId, timePhase, bait, world.day)
    );
    const depthRatio = rng.range(species.depthMin, species.depthMax);
    const facing = rng.next() < 0.5 ? 1 : -1;
    const x = initial ? rng.range(PIER_EDGE_X + 95, WORLD_W - 70) : (facing > 0 ? PIER_EDGE_X + 35 : WORLD_W + 45);
    const y = depthRatioToY(depthRatio);
    return {
      id: `${species.id}-${Math.floor(rng.next() * 1e9)}`,
      species, x, y, homeY: y, depthRatio, facing, angle: 0,
      speed: rng.range(24, 50) * (0.75 + species.agility * 0.35),
      phase: rng.range(0, Math.PI * 2), sizeScale: rng.range(0.86, 1.18),
      ai: 'swim', aiTimer: rng.range(1.2, 3.8), nibblesLeft: rng.int(1, 2),
    };
  }

  function repopulateSchool(count = 10) {
    world.fish = Array.from({ length: count }, () => spawnOneFish(true));
  }

  function getCastRangeBounds() {
    return {
      minX: PIER_EDGE_X + 115,
      maxX: Math.min(WORLD_W - 95, PIER_EDGE_X + 540 * currentRod().castRange),
    };
  }

  function setAimX(canvasX) {
    const { minX, maxX } = getCastRangeBounds();
    world.aimTargetX = clamp(canvasX, minX, maxX);
  }

  const adjustAim = (deltaX) => setAimX(world.aimTargetX + deltaX);

  function setDepthIndex(idx) {
    world.depthIndex = clamp(idx, 0, DEPTH_MODES.length - 1);
    audio?.playUiClick();
  }

  const cycleDepth = (dir = 1) => setDepthIndex((world.depthIndex + dir + DEPTH_MODES.length) % DEPTH_MODES.length);

  function switchSpot(spotId) {
    if (world.phase !== 'idle') {
      showToast('Reel in your line before moving spots.');
      return false;
    }
    if (!world.unlockedSpots.has(spotId)) {
      const spot = getSpotById(spotId);
      showToast(`${spot.name} requires a ${spot.price}g pass in the Tackle Shop.`);
      return false;
    }
    if (world.spotId === spotId) return true;
    world.spotId = spotId;
    repopulateSchool(10);
    audio?.playUiClick();
    showToast(`Moved to ${currentSpot().name}`);
    return true;
  }

  function startCharge() {
    if (world.overlay || world.paused) return;
    if (world.phase === 'idle') {
      world.phase = 'charging';
      world.chargePower = 0.22;
      world.chargeDir = 1;
    } else if (world.phase === 'bite') {
      attemptHookSet();
    } else if (world.phase === 'fighting') {
      world.reelingInput = true;
    }
  }

  function releaseAction() {
    if (world.phase === 'charging') launchCast();
    world.reelingInput = false;
  }

  function retrieveEarly() {
    if (world.phase !== 'waiting') return;
    world.phase = 'idle';
    world.biteFish = null;
    addRipple(world.bobber.x, 30);
    audio?.playUiClick();
    showToast('Line retrieved — ready to cast.');
  }

  function launchCast() {
    const { minX, maxX } = getCastRangeBounds();
    const power = clamp(world.chargePower, 0.2, 1.0);
    const landingX = clamp(minX + (world.aimTargetX - minX) * (0.45 + 0.55 * power) + world.windKnots * 19, minX, maxX);
    world.castStart = { x: ANGLER_X + 76, y: ANGLER_Y - 58 };
    world.castEnd = { x: landingX, y: WATER_Y };
    world.castProgress = 0;
    world.castDuration = 0.58 + power * 0.28;
    world.phase = 'casting';
    world.chargePower = 0;
    audio?.playCast(power);
  }

  function attemptHookSet() {
    if (world.phase !== 'bite' || !world.biteFish) return;
    const f = world.biteFish;
    const isClean = (1 - world.biteTimer / world.biteWindow) <= 0.64;
    world.streak = isClean ? world.streak + 1 : 0;
    world.bestStreakToday = Math.max(world.bestStreakToday, world.streak);

    const specimen = rollSpecimenStats(f.species, rng, hasMoonbell(), isClean ? world.streak : 0);
    const maxStamina = Math.round(f.species.stamina * (0.85 + specimen.sizeRatio * 0.45));

    f.ai = 'hooked';
    world.phase = 'fighting';
    world.reelingInput = true;
    world.fight = {
      fish: f, species: f.species, specimen, cleanHook: isClean,
      stamina: maxStamina, maxStamina, tension: 0.46,
      distance: Math.max(120, f.x - PIER_EDGE_X), maxDistance: Math.max(180, f.x - PIER_EDGE_X + 180),
      state: 'cruising', stateTimer: rng.range(1.1, 1.9), snapTimer: 0, slackTimer: 0, elapsed: 0,
    };

    addSplash(world.bobber.x, WATER_Y, 18, 1.25);
    addRipple(world.bobber.x, 66, 'rgba(255, 224, 130, 0.9)', 85);
    addBubbles(f.x, f.y, 8);
    audio?.playHookSet(isClean);
    addPopup(
      world.bobber.x, WATER_Y - 38,
      isClean ? `CLEAN HOOK!${world.streak > 1 ? ` x${world.streak}` : ''}` : 'HOOKED!',
      isClean ? '#7bf4b7' : '#ffe299', 1.12
    );
  }

  function finishCatch(fight) {
    const { fish: f, species, specimen } = fight;
    const isRecord = specimen.kg > (world.records[species.id] ?? 0);
    if (isRecord) world.records[species.id] = specimen.kg;

    const entry = {
      id: `${species.id}-${world.dayCatches.length + 1}`,
      speciesId: species.id, name: species.name, rarity: species.rarity,
      kg: specimen.kg, cm: specimen.cm, sizeRatio: specimen.sizeRatio, value: specimen.value,
      isRecord, cleanHook: fight.cleanHook, streak: world.streak,
      spotName: currentSpot().name, timeStr: formatClock(world.minutes), sold: false,
    };
    world.dayCatches.push(entry);
    world.lastCatch = entry;
    world.fish = world.fish.filter((item) => item !== f);
    world.fish.push(spawnOneFish(false));

    world.fight = null;
    world.biteFish = null;
    world.reelingInput = false;
    world.phase = 'landing';
    world.landing = { entry, species, startX: Math.max(PIER_EDGE_X + 75, f.x), startY: f.y, progress: 0, duration: 0.68 };

    addSplash(world.landing.startX, WATER_Y, 24, 1.45, '#e8fbff');
    addRipple(world.landing.startX, 80, 'rgba(255, 226, 146, 0.92)', 95);
    addPopup(world.landing.startX, WATER_Y - 46, `+${entry.value}g · ${entry.kg.toFixed(2)} kg`, '#ffd966', 1.2);
    audio?.playSplash(true);
    audio?.playCatch(species.rarity);
  }

  function failFight(reason) {
    if (world.fight?.fish) {
      world.fight.fish.ai = 'spooked';
      world.fight.fish.facing = 1;
      world.fight.fish.aiTimer = 3.0;
    }
    world.streak = 0;
    world.fight = null;
    world.biteFish = null;
    world.reelingInput = false;
    world.phase = 'idle';

    if (reason === 'snap') {
      audio?.playSnap();
      addPopup(world.bobber.x, WATER_Y - 34, 'LINE SNAPPED!', '#ff7d7d', 1.15);
      showToast('Line snapped! Ease off during surges or upgrade your line.');
    } else {
      audio?.playEscape();
      addPopup(world.bobber.x, WATER_Y - 34, 'FISH ESCAPED', '#ffd18a', 1.05);
      showToast('Line went slack — keep steady tension in the sweet spot.');
    }
  }

  const getUnsoldCatches = () => world.dayCatches.filter((c) => !c.sold);
  const getUnsoldValue = () => getUnsoldCatches().reduce((sum, c) => sum + c.value, 0);
  const getDayTotalValue = () => world.dayCatches.reduce((sum, c) => sum + c.value, 0);

  function sellAllCatches() {
    const unsold = getUnsoldCatches();
    if (!unsold.length) {
      showToast('No unsold fish in your creel right now.');
      return 0;
    }
    let earned = 0;
    for (const c of unsold) { c.sold = true; earned += c.value; }
    world.purse += earned;
    world.soldGoldToday += earned;
    audio?.playCoin();
    showToast(`Sold ${unsold.length} ${unsold.length === 1 ? 'catch' : 'catches'} for +${earned}g!`);
    return earned;
  }

  function buyOrEquip(category, itemId) {
    const gearMap = {
      rod: { get: getRodById, owned: world.ownedRods, key: 'rodId', verb: 'Equipped' },
      line: { get: getLineById, owned: world.ownedLines, key: 'lineId', verb: 'Spooled' },
      bait: { get: getBaitById, owned: world.ownedBaits, key: 'baitId', verb: 'Rigged' },
    };
    const cfg = gearMap[category];
    if (cfg) {
      const item = cfg.get(itemId);
      if (cfg.owned.has(item.id)) {
        world[cfg.key] = item.id;
        audio?.playUiClick();
        return true;
      }
      if (world.purse < item.price) {
        showToast(`Need ${item.price - world.purse}g more for ${item.name}.`);
        return false;
      }
      world.purse -= item.price;
      cfg.owned.add(item.id);
      world[cfg.key] = item.id;
      audio?.playCoin();
      showToast(`${cfg.verb} ${item.name}!`);
      return true;
    }

    if (category === 'charm') {
      const item = CHARMS.find((c) => c.id === itemId);
      if (!item || world.ownedCharms.has(item.id)) return true;
      if (world.purse < item.price) {
        showToast(`Need ${item.price - world.purse}g more for ${item.name}.`);
        return false;
      }
      world.purse -= item.price;
      world.ownedCharms.add(item.id);
      audio?.playCoin();
      showToast(`Attached ${item.name} to your rod tip!`);
      return true;
    }

    if (category === 'spot') {
      const spot = getSpotById(itemId);
      if (world.unlockedSpots.has(spot.id)) return switchSpot(spot.id);
      if (world.purse < spot.price) {
        showToast(`Need ${spot.price - world.purse}g more to unlock ${spot.name}.`);
        return false;
      }
      world.purse -= spot.price;
      world.unlockedSpots.add(spot.id);
      world.spotId = spot.id;
      repopulateSchool(10);
      audio?.playCoin();
      showToast(`Unlocked & traveled to ${spot.name}!`);
      return true;
    }
    return false;
  }

  function resetDayState(advanceDay) {
    if (advanceDay) {
      sellAllCatches();
      world.day += 1;
    }
    world.minutes = DAY_START_MIN;
    world.dayCatches = [];
    world.soldGoldToday = 0;
    world.streak = 0;
    world.bestStreakToday = 0;
    world.lastCatch = null;
    world.phase = 'idle';
    world.fight = null;
    world.biteFish = null;
    world.landing = null;
    world.overlay = null;
    world.showLedgerWithCatch = false;
    world.paused = false;
    repopulateSchool(10);
    showToast(advanceDay
      ? `Day ${world.day} begins — deeper waters stir with rarer fish!`
      : `Restarted Day ${world.day} at ${currentSpot().name}.`);
  }

  const startNextDay = () => resetDayState(true);
  const restartDay = () => resetDayState(false);

  function setOverlay(name, withLedger = false) {
    if (name === 'shop' && world.phase !== 'idle' && world.phase !== 'waiting') {
      showToast('Finish your cast before visiting the Tackle Shop.');
      return;
    }
    if (name === 'shop' && world.phase === 'waiting') {
      world.phase = 'idle';
      world.biteFish = null;
    }
    world.overlay = name;
    world.showLedgerWithCatch = Boolean(withLedger);
    world.paused = name === 'pause';
    audio?.playUiClick();
  }

  function closeOverlay() {
    world.overlay = null;
    world.showLedgerWithCatch = false;
    world.paused = false;
    if (world.phase === 'landing') {
      world.phase = 'idle';
      world.landing = null;
    }
  }

  function updateVfx(dt) {
    world.windTimer -= dt;
    if (world.windTimer <= 0) {
      world.windTimer = rng.range(7, 15);
      world.windTarget = rng.range(-5.4, 5.4);
    }
    world.windKnots += (world.windTarget - world.windKnots) * Math.min(1, dt * 0.45);

    for (let i = world.particles.length - 1; i >= 0; i--) {
      const p = world.particles[i];
      p.age += dt;
      if (p.age >= p.life) { world.particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = world.ripples.length - 1; i >= 0; i--) {
      const r = world.ripples[i];
      r.r += r.speed * dt;
      r.alpha = Math.max(0, 0.85 * (1 - r.r / r.maxR));
      if (r.r >= r.maxR) world.ripples.splice(i, 1);
    }
    for (let i = world.bubbles.length - 1; i >= 0; i--) {
      const b = world.bubbles[i];
      b.y += b.vy * dt;
      b.x += Math.sin(world.clockSec * 3.5 + b.wobble) * 14 * dt;
      if (b.y <= WATER_Y + 4) world.bubbles.splice(i, 1);
    }
    for (let i = world.popups.length - 1; i >= 0; i--) {
      const pop = world.popups[i];
      pop.age += dt;
      pop.y -= 28 * dt;
      if (pop.age >= pop.life) world.popups.splice(i, 1);
    }
    if (world.toast.timer > 0) world.toast.timer = Math.max(0, world.toast.timer - dt);
    if (rng.next() < dt * 2.2) addBubbles(rng.range(PIER_EDGE_X + 60, WORLD_W - 60), BED_Y - 12, 1);
  }

  function updateFishSchool(dt) {
    const bait = currentBait();
    const hasHook = world.phase === 'waiting' || world.phase === 'bite';
    let approaching = world.fish.filter((f) => f.ai === 'approach' || f.ai === 'nibble' || f.ai === 'bite').length;

    for (let i = world.fish.length - 1; i >= 0; i--) {
      const f = world.fish[i];
      if (f.ai === 'hooked') continue;
      f.phase += dt * (f.ai === 'spooked' ? 14 : f.ai === 'bite' ? 11 : 5.2 + f.species.agility * 1.4);

      if (f.ai === 'spooked') {
        f.x += f.facing * 210 * dt;
        f.angle = 0;
        f.aiTimer -= dt;
        if (f.aiTimer <= 0 || f.x < PIER_EDGE_X - 80 || f.x > WORLD_W + 90) world.fish[i] = spawnOneFish(false);
        continue;
      }

      if (f.ai === 'bite') {
        const dx = world.hook.x - f.x;
        const dy = world.hook.y - f.y;
        f.x += dx * Math.min(1, dt * 12);
        f.y += dy * Math.min(1, dt * 12);
        f.facing = dx >= 0 ? 1 : -1;
        f.angle = Math.sin(world.clockSec * 22) * 0.22;
        continue;
      }

      if (hasHook && (f.ai === 'approach' || f.ai === 'nibble')) {
        const dx = world.hook.x - f.x;
        const dy = world.hook.y - f.y;
        const dist = Math.hypot(dx, dy);
        f.facing = dx >= 0 ? 1 : -1;
        f.angle = clamp(Math.atan2(dy, Math.abs(dx) + 8) * 0.55 * f.facing, -0.45, 0.45);

        if (f.ai === 'approach') {
          if (dist > 28) {
            f.x += (dx / dist) * f.speed * 1.55 * dt;
            f.y += (dy / dist) * f.speed * 1.55 * dt;
          } else {
            f.ai = 'nibble';
            f.aiTimer = rng.range(0.55, 1.05);
            world.bobber.twitch = 1.0;
            addRipple(world.bobber.x, 30, 'rgba(205, 240, 255, 0.7)', 54);
            audio?.playNibble();
          }
        } else {
          f.x += (dx * 0.8 + Math.sin(world.clockSec * 6) * 14) * dt;
          f.y += (dy * 0.8 + Math.cos(world.clockSec * 5) * 9) * dt;
          f.aiTimer -= dt;
          if (f.aiTimer <= 0) {
            if (f.nibblesLeft > 1) {
              f.nibblesLeft -= 1;
              f.aiTimer = rng.range(0.55, 0.95);
              world.bobber.twitch = 1.0;
              addRipple(world.bobber.x, 34, 'rgba(215, 244, 255, 0.75)', 60);
              audio?.playNibble();
            } else if (world.phase === 'waiting') {
              f.ai = 'bite';
              world.phase = 'bite';
              world.biteFish = f;
              world.biteWindow = clamp(1.75 - f.species.agility * 0.25, 1.05, 1.65) * (hasMoonbell() ? 1.25 : 1.0);
              world.biteTimer = world.biteWindow;
              world.bobber.submerge = 1.0;
              addSplash(world.bobber.x, WATER_Y, 12, 0.95);
              addRipple(world.bobber.x, 58, 'rgba(255, 210, 108, 0.95)', 78);
              addBubbles(f.x, f.y, 5);
              audio?.playBite(hasMoonbell());
            }
          }
        }
        continue;
      }

      if (!hasHook && (f.ai === 'approach' || f.ai === 'nibble')) f.ai = 'swim';

      f.x += f.facing * f.speed * dt;
      f.y += (f.homeY + Math.sin(world.clockSec * 1.1 + f.phase * 0.2) * 14 - f.y) * dt * 1.6;
      f.angle = Math.sin(world.clockSec * 1.1 + f.phase * 0.2) * 0.06;
      if (f.x < PIER_EDGE_X + 46) f.facing = 1;
      else if (f.x > WORLD_W - 44) f.facing = -1;

      if (world.phase === 'waiting' && approaching === 0) {
        const dist = Math.hypot(world.hook.x - f.x, world.hook.y - f.y);
        const pref = f.species.baitPrefs.includes(bait.id) ? 1.28 : 0.85;
        if (dist < bait.attractRadius * pref && rng.next() < dt * 0.65 * pref) {
          f.ai = 'approach';
          f.nibblesLeft = rng.int(1, 2);
          approaching++;
        }
      }
    }

    while (world.fish.length < 10) world.fish.push(spawnOneFish(false));
  }

  function updateFight(dt) {
    const fight = world.fight;
    if (!fight) return;
    const { fish: f, species: sp } = fight;
    const rod = currentRod();
    const line = currentLine();

    fight.elapsed += dt;
    fight.stateTimer -= dt;
    if (fight.stateTimer <= 0) {
      if (fight.state === 'telegraph') {
        fight.state = rng.next() < 0.72 ? 'surging' : 'headshake';
        fight.stateTimer = fight.state === 'surging' ? rng.range(1.15, 2.0) : rng.range(0.85, 1.4);
        addBubbles(f.x, f.y, 7);
        if (fight.state === 'surging') addSplash(world.bobber.x, WATER_Y, 8, 0.75, '#ffdba0');
      } else if (fight.state === 'surging' || fight.state === 'headshake') {
        fight.state = 'tired';
        fight.stateTimer = rng.range(1.25, 2.05);
      } else if (fight.state === 'tired') {
        fight.state = 'cruising';
        fight.stateTimer = rng.range(1.0, 1.8);
      } else {
        fight.state = rng.next() < sp.surgeChance + 0.25 ? 'telegraph' : 'tired';
        fight.stateTimer = fight.state === 'telegraph' ? 0.45 : rng.range(1.1, 1.7);
      }
    }

    const reel = world.reelingInput;
    const pull = (sp.strength * (0.88 + fight.specimen.sizeRatio * 0.28)) / line.tensionCap;
    let tDelta = 0;
    if (fight.state === 'surging') tDelta = reel ? (0.58 * pull + 0.26) : (0.14 * pull - 0.24 * line.dragSmooth);
    else if (fight.state === 'headshake') {
      const jit = Math.sin(fight.elapsed * 26) * 0.28;
      tDelta = reel ? (0.32 * pull + jit) : (-0.22 * line.dragSmooth + jit * 0.5);
    } else if (fight.state === 'tired') tDelta = reel ? (0.14 * pull + 0.04) : (-0.38 * line.dragSmooth);
    else tDelta = reel ? (0.24 * pull + 0.08) : (-0.30 * line.dragSmooth);

    fight.tension = clamp(fight.tension + tDelta * dt, 0.02, 1.0);
    const sweet = fight.tension >= 0.28 && fight.tension <= 0.78 ? 1.38 : 0.85;

    if (fight.state === 'surging') {
      fight.distance = clamp(fight.distance + (reel ? 32 : 76) * sp.agility * (0.85 / rod.flexControl) * dt, 58, WORLD_W - PIER_EDGE_X - 85);
      fight.stamina -= (reel ? 9 : 13.5) * sweet * dt;
    } else if (fight.state === 'headshake') {
      fight.distance = clamp(fight.distance + (reel ? -24 : 26) * dt, 58, WORLD_W - PIER_EDGE_X - 85);
      fight.stamina -= (reel ? 13 : 6) * sweet * dt;
    } else if (fight.state === 'tired') {
      fight.distance = Math.max(46, fight.distance - (reel ? 118 * rod.reelPower : 6) * dt);
      fight.stamina -= (reel ? 24 * rod.reelPower : 2.5) * sweet * dt;
    } else {
      fight.distance = clamp(fight.distance - (reel ? 72 * rod.reelPower : -18) * dt, 50, WORLD_W - PIER_EDGE_X - 85);
      fight.stamina -= (reel ? 16 * rod.reelPower : 3) * sweet * dt;
    }

    if (reel || fight.state === 'surging') audio?.playReelTick(fight.tension, fight.state === 'surging');
    if (fight.tension > 0.52 && rng.next() < dt * fight.tension * 18) {
      addSplash(PIER_EDGE_X + fight.distance * 0.62, WATER_Y, 1, 0.45, fight.tension > 0.82 ? '#ffbe98' : '#d8f6ff');
    }

    fight.snapTimer = fight.tension >= 0.88
      ? fight.snapTimer + dt * (1 + (fight.tension - 0.88) * 6)
      : Math.max(0, fight.snapTimer - dt * 0.9);
    fight.slackTimer = fight.tension <= 0.13
      ? fight.slackTimer + dt
      : Math.max(0, fight.slackTimer - dt * 1.4);

    const targetX = clamp(PIER_EDGE_X + fight.distance, PIER_EDGE_X + 64, WORLD_W - 88);
    const diveBias = fight.state === 'surging' ? 0.72 : fight.state === 'tired' ? 0.28 : 0.5;
    const targetY = depthRatioToY(clamp((sp.depthMin + sp.depthMax) * 0.5 + (diveBias - 0.5) * 0.28, 0.14, 0.88))
      + Math.sin(fight.elapsed * 5.2) * (fight.state === 'headshake' ? 18 : 10);

    f.x += (targetX - f.x) * Math.min(1, dt * 6.5);
    f.y += (targetY - f.y) * Math.min(1, dt * 5.0);
    f.phase += dt * (fight.state === 'surging' ? 17 : fight.state === 'headshake' ? 15 : 9);
    f.facing = -1;
    f.angle = (fight.state === 'surging' ? 0.28 : 0.14) + Math.sin(fight.elapsed * 8) * 0.08;

    const mouth = getMouthOffset(sp, f.facing, f.angle, f.sizeScale * 1.18);
    world.hook.x = f.x + mouth.dx;
    world.hook.y = f.y + mouth.dy;
    world.bobber.x = PIER_EDGE_X + (world.hook.x - PIER_EDGE_X) * 0.62;
    world.bobber.y = WATER_Y;

    if (fight.snapTimer >= 1.35) return failFight('snap');
    if (fight.slackTimer >= 2.65) return failFight('slack');
    if (fight.stamina <= 0 || fight.distance <= 56) finishCatch(fight);
  }

  function step(dt) {
    if (world.frozenForShot) return;
    const d = Math.min(dt, 0.05);
    world.clockSec += d;
    if (world.paused) return;

    updateVfx(d);
    if (!world.overlay) {
      world.minutes += DAY_RATE * d;
      if (world.minutes >= DAY_END_MIN) {
        world.minutes = DAY_END_MIN;
        if (world.phase === 'idle' || world.phase === 'waiting') {
          world.phase = 'idle';
          world.biteFish = null;
          world.overlay = 'summary';
        }
      }
    }

    if (world.phase === 'charging') {
      world.chargePower += world.chargeDir * d * 1.15;
      if (world.chargePower >= 1.0) { world.chargePower = 1.0; world.chargeDir = -1; }
      else if (world.chargePower <= 0.22) { world.chargePower = 0.22; world.chargeDir = 1; }
    }

    if (world.phase === 'casting') {
      world.castProgress += d / world.castDuration;
      const t = clamp(world.castProgress, 0, 1);
      const { x: sx, y: sy } = world.castStart;
      const { x: ex, y: ey } = world.castEnd;
      world.bobber.x = sx + (ex - sx) * t;
      world.bobber.y = sy + (ey - sy) * t - Math.sin(t * Math.PI) * (120 + (ex - sx) * 0.14);
      world.hook.x = world.bobber.x;
      world.hook.y = world.bobber.y + 8;
      if (t >= 1) {
        world.phase = 'waiting';
        world.bobber.y = WATER_Y;
        world.bobber.submerge = 0;
        world.hook.depthRatio = 0.08;
        addSplash(world.bobber.x, WATER_Y, 15, 1.0);
        addRipple(world.bobber.x, 56);
        audio?.playSplash(false);
      }
    }

    if (world.phase === 'waiting' || world.phase === 'bite') {
      const bait = currentBait();
      world.bobber.x = clamp(world.bobber.x + world.windKnots * 4.5 * d, PIER_EDGE_X + 75, WORLD_W - 75);
      world.bobber.twitch = Math.max(0, world.bobber.twitch - d * 2.4);
      world.bobber.submerge = world.phase === 'bite'
        ? Math.min(1, world.bobber.submerge + d * 8)
        : Math.max(0, world.bobber.submerge - d * 5);
      world.hook.depthRatio += (currentDepthMode().targetDepth - world.hook.depthRatio) * Math.min(1, d * 1.45 * bait.sinkRate);
      world.hook.x = world.bobber.x + Math.sin(world.clockSec * 1.8) * 6;
      world.hook.y = depthRatioToY(world.hook.depthRatio);

      if (world.phase === 'bite') {
        world.biteTimer -= d;
        if (world.biteTimer <= 0) {
          if (world.biteFish) { world.biteFish.ai = 'spooked'; world.biteFish.aiTimer = 2.4; }
          world.biteFish = null;
          world.phase = 'waiting';
          world.streak = 0;
          addPopup(world.bobber.x, WATER_Y - 30, 'MISSED BITE', '#ffbe86', 0.95);
        }
      }
    }

    if (world.phase === 'fighting') updateFight(d);

    if (world.phase === 'landing' && world.landing) {
      world.landing.progress += d / world.landing.duration;
      if (world.landing.progress >= 1) {
        world.phase = 'idle';
        world.overlay = 'catch';
        world.showLedgerWithCatch = false;
      }
    }

    const targetBend = world.phase === 'fighting' && world.fight
      ? clamp(0.28 + world.fight.tension * 0.95, 0.25, 1.25)
      : world.phase === 'charging' ? -0.25 * world.chargePower : world.phase === 'bite' ? 0.28 : 0.04;
    world.rodBend += (targetBend - world.rodBend) * Math.min(1, d * 10);

    updateFishSchool(d);
  }

  repopulateSchool(10);

  return {
    world, step, currentSpot, currentRod, currentLine, currentBait, currentDepthMode, hasMoonbell,
    setAimX, adjustAim, setDepthIndex, cycleDepth, switchSpot, startCharge, releaseAction,
    retrieveEarly, attemptHookSet, sellAllCatches, getUnsoldCatches, getUnsoldValue,
    getDayTotalValue, buyOrEquip, startNextDay, restartDay, setOverlay, closeOverlay,
    repopulateSchool, addSplash, addRipple, addBubbles, addPopup, showToast,
  };
}

export { SPOTS, RODS, LINES, BAITS, CHARMS, DEPTH_MODES };
