/**
 * Original species catalog for Moonlit Reel (10 handcrafted species).
 * Defines spot/time-of-day spawn tables, depth bands, fight profiles,
 * weight/length/value scaling, and anatomical palette metadata.
 */

export const RARITY_INFO = {
  common: { label: 'Common', color: '#b7d4ec', mult: 1.0, stars: 1 },
  uncommon: { label: 'Uncommon', color: '#69e8a8', mult: 1.45, stars: 2 },
  rare: { label: 'Rare', color: '#63e3f5', mult: 2.15, stars: 3 },
  epic: { label: 'Epic', color: '#c89eff', mult: 3.1, stars: 4 },
  legendary: { label: 'Legendary', color: '#ffd966', mult: 4.8, stars: 5 },
};

export const SPECIES = [
  {
    id: 'silver-dace', name: 'Silver Dace', rarity: 'common',
    spots: { pier: 1.3, reeds: 1.5, reef: 0.6 }, times: { afternoon: 1.5, golden: 1.3, dusk: 0.7, moonlit: 0.35 },
    depthMin: 0.08, depthMax: 0.38, minKg: 0.25, maxKg: 0.95, minCm: 18, maxCm: 34,
    baseValue: 26, stamina: 28, strength: 0.36, agility: 0.9, surgeChance: 0.22, baitPrefs: ['dough', 'minnow'],
    note: 'Quick shallow shoaler that flashes like hammered tin in sunlit ripples.',
    art: { shape: 'minnow', bodyTop: '#5b8fb8', bodyMid: '#c9e2f2', belly: '#eef7fc', fin: '#8eb8d4', accent: '#7de5ff', pattern: 'stripe', scale: 0.72 },
  },
  {
    id: 'amber-sunperch', name: 'Amber Sunperch', rarity: 'common',
    spots: { pier: 1.25, reeds: 1.65, reef: 0.5 }, times: { afternoon: 1.6, golden: 1.45, dusk: 0.65, moonlit: 0.25 },
    depthMin: 0.14, depthMax: 0.52, minKg: 0.42, maxKg: 1.65, minCm: 20, maxCm: 36,
    baseValue: 34, stamina: 36, strength: 0.44, agility: 0.82, surgeChance: 0.28, baitPrefs: ['dough', 'minnow'],
    note: 'Broad-sided panfish with warm sunset flanks and bold olive tiger bars.',
    art: { shape: 'perch', bodyTop: '#566f3e', bodyMid: '#e89d3e', belly: '#fce29c', fin: '#d96f2d', accent: '#3e542a', pattern: 'bars', scale: 0.85 },
  },
  {
    id: 'copper-brookie', name: 'Copper Brookie', rarity: 'uncommon',
    spots: { pier: 1.35, reeds: 1.15, reef: 0.85 }, times: { afternoon: 1.1, golden: 1.55, dusk: 1.25, moonlit: 0.55 },
    depthMin: 0.28, depthMax: 0.68, minKg: 0.75, maxKg: 2.55, minCm: 28, maxCm: 52,
    baseValue: 54, stamina: 52, strength: 0.58, agility: 1.05, surgeChance: 0.36, baitPrefs: ['minnow', 'dough', 'jig'],
    note: 'Cold-current trout prized for crisp runs and crimson-ringed flank spots.',
    art: { shape: 'trout', bodyTop: '#3e5d52', bodyMid: '#ba7a4b', belly: '#f5d2a8', fin: '#c66838', accent: '#ff6454', pattern: 'spots', scale: 0.98 },
  },
  {
    id: 'reed-pike', name: 'Reed Pike', rarity: 'uncommon',
    spots: { pier: 0.9, reeds: 1.85, reef: 0.65 }, times: { afternoon: 1.3, golden: 1.5, dusk: 1.1, moonlit: 0.45 },
    depthMin: 0.16, depthMax: 0.58, minKg: 1.8, maxKg: 5.4, minCm: 48, maxCm: 92,
    baseValue: 68, stamina: 68, strength: 0.74, agility: 1.18, surgeChance: 0.48, baitPrefs: ['minnow', 'spoon'],
    note: 'Ambush hunter lurking among cattails; strikes hard and bolts in explosive bursts.',
    art: { shape: 'pike', bodyTop: '#2c5a44', bodyMid: '#588c5e', belly: '#d6e3c2', fin: '#b85a3a', accent: '#cde089', pattern: 'mottle', scale: 1.22 },
  },
  {
    id: 'dusk-walleye', name: 'Dusk Walleye', rarity: 'uncommon',
    spots: { pier: 1.35, reeds: 0.65, reef: 1.5 }, times: { afternoon: 0.4, golden: 1.15, dusk: 1.7, moonlit: 1.4 },
    depthMin: 0.46, depthMax: 0.86, minKg: 1.4, maxKg: 4.3, minCm: 38, maxCm: 72,
    baseValue: 76, stamina: 64, strength: 0.68, agility: 0.92, surgeChance: 0.38, baitPrefs: ['minnow', 'jig'],
    note: 'Glass-eyed twilight hunter that hugs stone ledges and fights with steady deep pulls.',
    art: { shape: 'trout', bodyTop: '#4a5534', bodyMid: '#b59d4a', belly: '#e7e2c8', fin: '#867838', accent: '#dff7ff', pattern: 'bars', scale: 1.1 },
  },
  {
    id: 'velvet-koi', name: 'Velvet Koi', rarity: 'rare',
    spots: { pier: 1.1, reeds: 1.55, reef: 0.55 }, times: { afternoon: 0.9, golden: 1.4, dusk: 1.45, moonlit: 1.15 },
    depthMin: 0.18, depthMax: 0.56, minKg: 1.6, maxKg: 4.9, minCm: 36, maxCm: 68,
    baseValue: 112, stamina: 74, strength: 0.72, agility: 1.12, surgeChance: 0.42, baitPrefs: ['dough', 'jig', 'spoon'],
    note: 'Ornamental wanderer with trailing silk fins and calico patches of vermilion and ink.',
    art: { shape: 'koi', bodyTop: '#f2f4f8', bodyMid: '#fff9ee', belly: '#e4e8f0', fin: '#f7d8b5', accent: '#e64c35', accent2: '#232c3d', pattern: 'koi', scale: 1.14 },
  },
  {
    id: 'lantern-carp', name: 'Lantern Carp', rarity: 'rare',
    spots: { pier: 1.6, reeds: 0.95, reef: 1.25 }, times: { afternoon: 0.3, golden: 0.95, dusk: 1.85, moonlit: 1.75 },
    depthMin: 0.34, depthMax: 0.76, minKg: 2.5, maxKg: 6.9, minCm: 44, maxCm: 78,
    baseValue: 128, stamina: 88, strength: 0.84, agility: 1.05, surgeChance: 0.48, baitPrefs: ['jig', 'dough', 'spoon'],
    note: 'Drawn to pier lanterns after sundown; its amber scales glow warm beneath the surface.',
    art: { shape: 'carp', bodyTop: '#a84220', bodyMid: '#f29233', belly: '#ffe094', fin: '#ffae42', accent: '#fff3a1', pattern: 'glow-scales', scale: 1.24, glow: 'rgba(255,198,86,0.34)' },
  },
  {
    id: 'glassfin-eel', name: 'Glassfin Eel', rarity: 'rare',
    spots: { pier: 0.85, reeds: 0.45, reef: 1.85 }, times: { afternoon: 0.15, golden: 0.55, dusk: 1.5, moonlit: 1.95 },
    depthMin: 0.58, depthMax: 0.94, minKg: 1.2, maxKg: 3.9, minCm: 62, maxCm: 118,
    baseValue: 136, stamina: 82, strength: 0.78, agility: 1.38, surgeChance: 0.54, baitPrefs: ['jig', 'minnow', 'spoon'],
    note: 'Sinuous reef prowler with a translucent cyan crest that coils and headshakes relentlessly.',
    art: { shape: 'eel', bodyTop: '#1d4760', bodyMid: '#378099', belly: '#9de5f0', fin: '#7af7ff', accent: '#9cfdff', pattern: 'biolum', scale: 1.26, glow: 'rgba(110,244,255,0.28)' },
  },
  {
    id: 'moonveil-sturgeon', name: 'Moonveil Sturgeon', rarity: 'epic',
    spots: { pier: 0.8, reeds: 0.2, reef: 2.0 }, times: { afternoon: 0.2, golden: 0.55, dusk: 1.45, moonlit: 1.9 },
    depthMin: 0.64, depthMax: 0.96, minKg: 6.5, maxKg: 16.4, minCm: 84, maxCm: 148,
    baseValue: 210, stamina: 126, strength: 1.06, agility: 0.92, surgeChance: 0.56, baitPrefs: ['jig', 'spoon'],
    note: 'Ancient armored bottom-dweller that tests line drag with heavy, relentless deep dives.',
    art: { shape: 'sturgeon', bodyTop: '#2f3d56', bodyMid: '#687d9c', belly: '#cfdceb', fin: '#52688a', accent: '#b8d7ff', pattern: 'scutes', scale: 1.46, glow: 'rgba(164,206,255,0.22)' },
  },
  {
    id: 'astral-moonfin', name: 'Astral Moonfin', rarity: 'legendary',
    spots: { pier: 0.65, reeds: 0.15, reef: 2.2 }, times: { afternoon: 0.0, golden: 0.1, dusk: 0.75, moonlit: 2.4 },
    depthMin: 0.42, depthMax: 0.88, minKg: 8.2, maxKg: 21.5, minCm: 92, maxCm: 162,
    baseValue: 380, stamina: 158, strength: 1.22, agility: 1.28, surgeChance: 0.64, baitPrefs: ['spoon', 'jig'],
    note: 'Mythic sovereign of the midnight tide whose crescent tail trails ribbons of starlight.',
    art: { shape: 'moonfin', bodyTop: '#20265c', bodyMid: '#4c65b8', belly: '#d9ecff', fin: '#ffd86e', accent: '#fff3b8', accent2: '#8af4ff', pattern: 'stardust', scale: 1.54, glow: 'rgba(182,224,255,0.42)' },
  },
];

export const getSpeciesById = (id) => SPECIES.find((s) => s.id === id) ?? SPECIES[0];

export function computeSpawnWeight(species, spotId, timePhase, bait, dayNumber) {
  const sf = species.spots[spotId] ?? 0.4;
  const tf = species.times[timePhase] ?? 0.3;
  if (sf <= 0 || tf <= 0) return 0;
  const base = { common: 1, uncommon: 0.68, rare: 0.34, epic: 0.16, legendary: 0.065 }[species.rarity] ?? 1;
  const rarePlus = species.rarity === 'rare' || species.rarity === 'epic' || species.rarity === 'legendary';
  return sf * tf * base * (rarePlus ? 1 + bait.rarityBonus : 1) * (species.baitPrefs.includes(bait.id) ? 1.45 : 0.85) * (rarePlus ? 1 + Math.min(dayNumber - 1, 5) * 0.18 : 1);
}

export function rollSpecimenStats(species, rng, hasLuckyCharm, streakCount = 0) {
  const sizeRatio = Math.min(1, Math.max(0, (rng.next() + rng.next()) * 0.46 + rng.next() * 0.18 + (hasLuckyCharm ? 0.12 : 0)));
  const kg = Number((species.minKg + (species.maxKg - species.minKg) * sizeRatio).toFixed(2));
  const cm = Math.round(species.minCm + (species.maxCm - species.minCm) * (0.15 + sizeRatio * 0.85));
  const streakBonusPct = Math.min(streakCount, 5) * 0.12;
  const value = Math.round(species.baseValue * (0.78 + sizeRatio * 0.72) * (hasLuckyCharm ? 1.15 : 1) * (1 + streakBonusPct));
  return { kg, cm, sizeRatio, value, streakBonusPct, isTrophy: sizeRatio >= 0.78 };
}
