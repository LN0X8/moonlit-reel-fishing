/**
 * Fishing spots, rods, lines, lures, and charms for Moonlit Reel.
 */

export const SPOTS = [
  {
    id: 'pier', name: 'Lantern Pier', shortName: '1 Pier', price: 0, unlockedByDefault: true, waterDepthM: 12,
    theme: { waterTop: '#164d68', waterMid: '#0e324d', waterDeep: '#07192b', bedColor: '#102436' },
    desc: 'Warm lantern-lit harbor pier with balanced depths and glowing dusk carp.',
  },
  {
    id: 'reeds', name: 'Whispering Reeds', shortName: '2 Reeds', price: 0, unlockedByDefault: true, waterDepthM: 8,
    theme: { waterTop: '#1d5d5c', waterMid: '#123e42', waterDeep: '#082126', bedColor: '#142d2b' },
    desc: 'Sunlit cattail shallows swarming with Amber Sunperch, Reed Pike, and Velvet Koi.',
  },
  {
    id: 'reef', name: 'Sunken Lantern Reef', shortName: '3 Reef', price: 110, unlockedByDefault: false, waterDepthM: 18,
    theme: { waterTop: '#173e6c', waterMid: '#0e254b', waterDeep: '#061028', bedColor: '#0c1830' },
    desc: 'Abyssal stone arches haunted by Glassfin Eels, Moonveil Sturgeon, and Astral Moonfin.',
  },
];

export const RODS = [
  { id: 'willow', name: 'Willow Pole', price: 0, castRange: 1.0, reelPower: 1.0, flexControl: 1.0, color: '#b4824d', statLine: 'Cast 1.0x · Reel 1.0x', desc: 'Supple hand-carved timber rod for steady near-pier casts.' },
  { id: 'cedar', name: 'Cedar Flex Rod', price: 95, castRange: 1.22, reelPower: 1.26, flexControl: 1.15, color: '#d47c45', statLine: 'Cast 1.22x · Reel 1.26x', desc: 'Laminated cedar spine reaches mid-channel currents and tires fish faster.' },
  { id: 'graphite', name: 'Moonlight Graphite', price: 240, castRange: 1.42, reelPower: 1.54, flexControl: 1.32, color: '#6ec5e6', statLine: 'Cast 1.42x · Reel 1.54x', desc: 'Featherweight graphite blank built for long wind-cutting casts and sharp hooksets.' },
  { id: 'sovereign', name: 'Sovereign Carbon', price: 460, castRange: 1.6, reelPower: 1.85, flexControl: 1.5, color: '#f7c85c', statLine: 'Cast 1.60x · Reel 1.85x', desc: 'Master-grade deep-water rod forged to tame legendary Astral Moonfin surges.' },
];

export const LINES = [
  { id: 'hemp', name: 'Hemp Twine 6lb', price: 0, tensionCap: 1.0, dragSmooth: 1.0, statLine: 'Strength 6lb · Std Drag', desc: 'Classic braided twine; demands careful easing on heavy fish.' },
  { id: 'silk', name: 'Braided Silk 14lb', price: 80, tensionCap: 1.38, dragSmooth: 1.2, statLine: 'Strength 14lb · +20% Drag', desc: 'Tightly woven silk cushions sudden pike and carp surges.' },
  { id: 'fluoro', name: 'Fluorocarbon 24lb', price: 205, tensionCap: 1.78, dragSmooth: 1.4, statLine: 'Strength 24lb · Stealth', desc: 'Low-visibility deep line with smooth drag recovery under heavy loads.' },
  { id: 'moonthread', name: 'Moonthread 40lb', price: 410, tensionCap: 2.3, dragSmooth: 1.65, statLine: 'Strength 40lb · Master', desc: 'Iridescent tournament filament rated for deep-water Sturgeon and Moonfin.' },
];

export const BAITS = [
  { id: 'dough', name: 'Crumb Dough', price: 0, attractRadius: 155, sinkRate: 1.0, rarityBonus: 0.0, color: '#f2dba0', glow: false, statLine: 'Attract 1.0x · Balanced', desc: 'Classic hand-rolled bait favored by Dace, Sunperch, Koi, and Carp.' },
  { id: 'minnow', name: 'Silver Minnow', price: 50, attractRadius: 205, sinkRate: 1.15, rarityBonus: 0.25, color: '#9ce3f5', glow: false, statLine: 'Attract 1.3x · +25% Rare', desc: 'Darting swimbait that triggers aggressive strikes from Pike, Brookie, and Walleye.' },
  { id: 'jig', name: 'Lantern Jig', price: 130, attractRadius: 245, sinkRate: 1.42, rarityBonus: 0.7, color: '#ffbe55', glow: true, statLine: 'Deep Sink · +70% Rare', desc: 'Warm glowing deep jig irresistible to Lantern Carp, Glassfin Eels, and Sturgeon.' },
  { id: 'spoon', name: 'Crescent Spoon', price: 280, attractRadius: 285, sinkRate: 1.32, rarityBonus: 1.35, color: '#d8f6ff', glow: true, statLine: 'Attract 1.8x · +135% Rare', desc: 'Moon-forged shimmering lure crafted to draw out Epic and Legendary trophies.' },
];

export const CHARMS = [
  { id: 'moonbell', name: 'Lucky Moonbell', price: 160, statLine: '+15% Value & Weight · +25% Strike Window', desc: 'Brass rod-tip chime that rings crisp on bites and brings heavier catches.' },
];

export const DEPTH_MODES = [
  { id: 'shallow', label: 'Shallow', targetDepth: 0.24, meters: '2-4m' },
  { id: 'mid', label: 'Mid', targetDepth: 0.54, meters: '5-8m' },
  { id: 'deep', label: 'Deep', targetDepth: 0.82, meters: '9-15m' },
];

export const getSpotById = (id) => SPOTS.find((s) => s.id === id) ?? SPOTS[0];
export const getRodById = (id) => RODS.find((r) => r.id === id) ?? RODS[0];
export const getLineById = (id) => LINES.find((l) => l.id === id) ?? LINES[0];
export const getBaitById = (id) => BAITS.find((b) => b.id === id) ?? BAITS[0];
