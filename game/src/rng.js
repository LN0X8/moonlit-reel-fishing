/**
 * Deterministic seeded PRNG (Mulberry32) so `?seed=` reproduces fish spawns,
 * weights, wind gusts, and screenshot showcases identically across runs.
 */

export function hashSeed(input) {
  if (typeof input === 'number' && Number.isFinite(input)) {
    return (input >>> 0) || 1;
  }
  const str = String(input ?? 'moonlit');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0 || 1;
}

export function createRng(seedValue = Date.now()) {
  let state = hashSeed(seedValue);

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function range(min, max) {
    return min + (max - min) * next();
  }

  function int(min, max) {
    return Math.floor(range(min, max + 1));
  }

  function pick(items) {
    return items[Math.floor(next() * items.length)];
  }

  function weightedPick(items, weightFn) {
    let total = 0;
    const weights = new Array(items.length);
    for (let i = 0; i < items.length; i++) {
      const w = Math.max(0, weightFn(items[i]));
      weights[i] = w;
      total += w;
    }
    if (total <= 0) return items[0];
    let roll = next() * total;
    for (let i = 0; i < items.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return items[i];
    }
    return items[items.length - 1];
  }

  return { next, range, int, pick, weightedPick };
}
