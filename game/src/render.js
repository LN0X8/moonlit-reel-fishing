/**
 * Canvas 2D painterly renderer for Moonlit Reel.
 * Draws shifting skies, sun/moon reflections, layered pine ridges, wooden pier
 * & brass lantern, bending-rod angler, shimmering water, underwater habitats,
 * species-accurate fish, taut/slack line physics, and particle effects.
 */

import { drawSpeciesFish } from './fish-art.js';
import { ANGLER_X, ANGLER_Y, BED_Y, PIER_EDGE_X, WATER_Y, WORLD_H, WORLD_W, depthRatioToY } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const lerpRgb = (a, b, t) => `rgb(${Math.round(lerp(a[0], b[0], t))}, ${Math.round(lerp(a[1], b[1], t))}, ${Math.round(lerp(a[2], b[2], t))})`;

function fillDisc(ctx, x, y, r, style) {
  if (style) ctx.fillStyle = style;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawGlow(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  fillDisc(ctx, x, y, r1, g);
}

const SKY_KEYS = [
  { m: 900, top: [34, 96, 152], mid: [94, 166, 206], hor: [222, 232, 214], far: [54, 96, 128], near: [28, 60, 74], star: 0, glow: 0.16, ray: [255, 246, 198] },
  { m: 1065, top: [36, 70, 124], mid: [148, 114, 132], hor: [252, 184, 108], far: [58, 66, 98], near: [26, 40, 56], star: 0.18, glow: 0.52, ray: [255, 214, 140] },
  { m: 1195, top: [14, 24, 58], mid: [54, 48, 96], hor: [216, 118, 92], far: [28, 34, 62], near: [14, 23, 38], star: 0.72, glow: 0.92, ray: [248, 206, 148] },
  { m: 1320, top: [7, 13, 34], mid: [18, 36, 74], hor: [48, 84, 122], far: [16, 28, 52], near: [9, 17, 30], star: 0.98, glow: 1.0, ray: [166, 224, 255] },
];

const STARS = Array.from({ length: 68 }, (_, i) => ({
  x: ((i * 197 + 43) % (WORLD_W - 40)) + 20,
  y: ((i * 89 + 23) % 210) + 18,
  r: 0.8 + (i % 4) * 0.45,
  twinkle: (i * 1.7) % (Math.PI * 2),
}));

function sampleSkyPalette(minutes) {
  const m = clamp(minutes, 900, 1440);
  let k0 = SKY_KEYS[SKY_KEYS.length - 1];
  let k1 = k0;
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (m >= SKY_KEYS[i].m && m <= SKY_KEYS[i + 1].m) { k0 = SKY_KEYS[i]; k1 = SKY_KEYS[i + 1]; break; }
  }
  const t = clamp((m - k0.m) / Math.max(1, k1.m - k0.m), 0, 1);
  return {
    top: lerpRgb(k0.top, k1.top, t), mid: lerpRgb(k0.mid, k1.mid, t), hor: lerpRgb(k0.hor, k1.hor, t),
    farHill: lerpRgb(k0.far, k1.far, t), nearHill: lerpRgb(k0.near, k1.near, t),
    starAlpha: lerp(k0.star, k1.star, t), lanternGlow: lerp(k0.glow, k1.glow, t),
    rayRgb: [0, 1, 2].map((i) => Math.round(lerp(k0.ray[i], k1.ray[i], t))),
  };
}

export function getRodGeometry(world) {
  const b = world.rodBend;
  const leanBack = clamp(b * 9, -4, 11);
  const buttX = ANGLER_X + 12 - leanBack * 0.4;
  const buttY = ANGLER_Y - 12;
  return { buttX, buttY, leanBack, ctrlX: buttX + 76 + b * 8, ctrlY: buttY - 94 + b * 14, tipX: buttX + 122 + b * 28, tipY: buttY - 98 + b * 86 };
}

export function getFightSurfaceX(world, rodGeo = getRodGeometry(world)) {
  const ratio = clamp((WATER_Y - rodGeo.tipY) / Math.max(1, world.hook.y - rodGeo.tipY), 0.12, 0.88);
  return lerp(rodGeo.tipX, world.hook.x, ratio);
}

export function renderWorld(ctx, sim) {
  const { world } = sim;
  const spot = sim.currentSpot();
  const pal = sampleSkyPalette(world.minutes);
  const t = world.clockSec;
  const rodGeo = getRodGeometry(world);

  ctx.save();
  const celestial = drawSkyAndCelestial(ctx, world, pal, t);
  drawLandscape(ctx, spot.id, pal, t);
  drawUnderwaterWorld(ctx, spot, pal, celestial, t);
  drawFishLayer(ctx, world, false);
  drawWaterSurface(ctx, world, spot, pal, celestial, t);
  drawPierAndLantern(ctx, world, pal, t);
  drawAnglerAndRod(ctx, world, sim.currentRod(), rodGeo, sim.hasMoonbell(), t);
  drawFishingRig(ctx, sim, rodGeo, sim.currentBait(), t);
  drawFishLayer(ctx, world, true);
  drawLandingLeap(ctx, world);
  drawParticlesAndEffects(ctx, world, pal, t);
  ctx.restore();
}

function drawSkyAndCelestial(ctx, world, pal, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, pal.top); sky.addColorStop(0.58, pal.mid); sky.addColorStop(1, pal.hor);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WATER_Y + 4);

  if (pal.starAlpha > 0.02) {
    for (const st of STARS) {
      fillDisc(ctx, st.x, st.y, st.r, `rgba(244, 249, 255, ${(pal.starAlpha * (0.55 + 0.45 * Math.sin(t * 2.1 + st.twinkle))).toFixed(3)})`);
    }
  }

  const sunX = 760 + clamp((world.minutes - 900) / 540, 0, 1) * 190;
  const sunY = lerp(108, WATER_Y + 42, clamp((world.minutes - 900) / 310, 0, 1));
  if (world.minutes < 1215) {
    const sa = clamp((1215 - world.minutes) / 90, 0, 1);
    drawGlow(ctx, sunX, sunY, 12, 155, [[0, `rgba(255,242,188,${(0.72 * sa).toFixed(3)})`], [0.35, `rgba(255,178,96,${(0.32 * sa).toFixed(3)})`], [1, 'rgba(255,140,80,0)']]);
    fillDisc(ctx, sunX, sunY, 27, `rgba(255, 246, 210, ${(0.95 * sa).toFixed(3)})`);
  }

  const moonVisible = world.minutes >= 1110;
  const moonT = clamp((world.minutes - 1110) / 280, 0, 1);
  const moonX = lerp(805, 675, moonT);
  const moonY = lerp(228, 108, Math.sin(moonT * Math.PI * 0.65));

  if (moonVisible) {
    const ma = clamp((world.minutes - 1110) / 70, 0, 1);
    drawGlow(ctx, moonX, moonY, 14, 150, [[0, `rgba(255,248,218,${(0.52 * ma).toFixed(3)})`], [0.45, `rgba(148,204,255,${(0.22 * ma).toFixed(3)})`], [1, 'rgba(110,168,240,0)']]);
    ctx.save();
    ctx.globalAlpha = ma;
    const dg = ctx.createRadialGradient(moonX - 8, moonY - 8, 4, moonX, moonY, 30);
    dg.addColorStop(0, '#fffdf0'); dg.addColorStop(0.75, '#f9ecc7'); dg.addColorStop(1, '#dfd2ad');
    fillDisc(ctx, moonX, moonY, 28, dg);
    ctx.fillStyle = 'rgba(168, 160, 142, 0.2)';
    for (const [ox, oy, or] of [[-7, -5, 7], [9, 6, 5.5], [2, -10, 4]]) fillDisc(ctx, moonX + ox, moonY + oy, or);
    ctx.restore();
  }

  // Smooth single-silhouette misty clouds (no overlapping oval alpha seams)
  const drift = (t * (4 + world.windKnots * 1.4)) % (WORLD_W + 320);
  ctx.fillStyle = world.minutes > 1230 ? 'rgba(132,174,224,0.14)' : world.minutes > 1050 ? 'rgba(255,202,154,0.22)' : 'rgba(255,255,255,0.28)';
  for (const [bx, cy, cw, ch] of [[190, 118, 185, 22], [530, 92, 215, 24], [990, 132, 175, 20]]) {
    const cx = ((bx + drift) % (WORLD_W + 260)) - 130;
    ctx.beginPath();
    ctx.moveTo(cx - cw * 0.5, cy + ch * 0.35);
    ctx.bezierCurveTo(cx - cw * 0.45, cy - ch * 0.45, cx - cw * 0.2, cy - ch * 0.55, cx - cw * 0.08, cy - ch * 0.32);
    ctx.bezierCurveTo(cx + cw * 0.02, cy - ch * 0.95, cx + cw * 0.28, cy - ch * 0.75, cx + cw * 0.32, cy - ch * 0.22);
    ctx.bezierCurveTo(cx + cw * 0.48, cy - ch * 0.25, cx + cw * 0.54, cy + ch * 0.15, cx + cw * 0.46, cy + ch * 0.38);
    ctx.quadraticCurveTo(cx, cy + ch * 0.52, cx - cw * 0.5, cy + ch * 0.35);
    ctx.fill();
  }
  return { x: world.minutes >= 1175 ? moonX : sunX, moonVisible };
}

function drawLandscape(ctx, spotId, pal, t) {
  ctx.fillStyle = pal.farHill;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  const far = spotId === 'reef'
    ? [[0, 255], [160, 215], [320, 248], [520, 196], [710, 232], [890, 178], [1070, 224], [1280, 192]]
    : spotId === 'reeds'
      ? [[0, 270], [180, 242], [390, 258], [620, 226], [850, 248], [1090, 220], [1280, 246]]
      : [[0, 260], [170, 212], [350, 242], [580, 188], [790, 236], [1010, 200], [1280, 234]];
  for (const [x, y] of far) ctx.lineTo(x, y);
  ctx.lineTo(WORLD_W, WATER_Y);
  ctx.fill();

  const mist = ctx.createLinearGradient(0, 245, 0, WATER_Y);
  mist.addColorStop(0, 'rgba(255,255,255,0)'); mist.addColorStop(1, 'rgba(205,228,245,0.14)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 245, WORLD_W, WATER_Y - 245);

  ctx.fillStyle = pal.nearHill;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y); ctx.lineTo(0, 274);
  ctx.quadraticCurveTo(220, 258, 430, 294);
  ctx.quadraticCurveTo(640, 314, 860, 286);
  ctx.quadraticCurveTo(1080, 256, WORLD_W, 278);
  ctx.lineTo(WORLD_W, WATER_Y);
  ctx.fill();

  for (let px = 14; px < WORLD_W; px += 20) {
    if (px > 480 && px < 810 && spotId !== 'reeds') continue;
    const h = 18 + ((px * 37) % 26);
    const by = px < 440 ? 287 : 290;
    const w = 7 + ((px * 13) % 5);
    ctx.beginPath();
    ctx.moveTo(px, by - h); ctx.lineTo(px - w * 0.65, by - h * 0.45); ctx.lineTo(px - w * 0.35, by - h * 0.45);
    ctx.lineTo(px - w, by); ctx.lineTo(px + w, by); ctx.lineTo(px + w * 0.35, by - h * 0.45); ctx.lineTo(px + w * 0.65, by - h * 0.45);
    ctx.fill();
  }

  if (spotId === 'pier') {
    ctx.fillRect(1096, 270, 38, 22);
    ctx.beginPath(); ctx.moveTo(1090, 270); ctx.lineTo(1115, 254); ctx.lineTo(1140, 270); ctx.fill();
    ctx.fillStyle = `rgba(255, 206, 108, ${(0.35 + pal.lanternGlow * 0.65).toFixed(2)})`;
    ctx.fillRect(1110, 277, 9, 8);
  } else if (spotId === 'reef') {
    ctx.beginPath(); ctx.moveTo(1112, WATER_Y); ctx.lineTo(1124, 286); ctx.lineTo(1162, 290); ctx.lineTo(1180, WATER_Y); ctx.fill();
    ctx.fillRect(1134, 248, 12, 40);
    drawGlow(ctx, 1140, 248, 2, 42, [[0, `rgba(255,240,175,${(0.85 * (0.65 + 0.35 * Math.sin(t * 2.4))).toFixed(2)})`], [1, 'rgba(255,220,140,0)']]);
  } else if (spotId === 'reeds') {
    for (const cx of [320, 345, 960, 1010, 1140, 1190, 1225]) {
      for (let k = -2; k <= 2; k++) {
        const sw = Math.sin(t * 1.6 + cx * 0.03 + k) * 5;
        const rx = cx + k * 7;
        const rh = 38 + Math.abs(k * 7);
        ctx.strokeStyle = '#1b3f36'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(rx, WATER_Y + 4); ctx.quadraticCurveTo(rx + sw * 0.5, WATER_Y - rh * 0.5, rx + sw, WATER_Y - rh); ctx.stroke();
        if (k === 0 || k === 1) {
          ctx.fillStyle = '#5c3824';
          ctx.beginPath(); ctx.ellipse(rx + sw * 0.85, WATER_Y - rh + 9, 3.2, 8.5, sw * 0.02, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }
}

function drawUnderwaterWorld(ctx, spot, pal, celestial, t) {
  const ug = ctx.createLinearGradient(0, WATER_Y, 0, WORLD_H);
  ug.addColorStop(0, spot.theme.waterTop); ug.addColorStop(0.42, spot.theme.waterMid); ug.addColorStop(1, spot.theme.waterDeep);
  ctx.fillStyle = ug;
  ctx.fillRect(0, WATER_Y, WORLD_W, WORLD_H - WATER_Y);

  const [rr, rg, rb] = pal.rayRgb;
  for (const [i, off] of [-280, -140, 10, 165, 310].entries()) {
    const topX = clamp(celestial.x + off + Math.sin(t * 0.7 + i * 1.4) * 18, 260, WORLD_W - 60);
    const wTop = 26 + (i % 3) * 14;
    const spread = 95 + (i % 2) * 35;
    const slant = (topX - celestial.x) * 0.16 + 38;
    const rgd = ctx.createLinearGradient(topX, WATER_Y, topX + slant, BED_Y - 20);
    rgd.addColorStop(0, `rgba(${rr},${rg},${rb},0.14)`); rgd.addColorStop(0.65, `rgba(${rr},${rg},${rb},0.045)`); rgd.addColorStop(1, `rgba(${rr},${rg},${rb},0)`);
    ctx.fillStyle = rgd;
    ctx.beginPath(); ctx.moveTo(topX - wTop * 0.5, WATER_Y); ctx.lineTo(topX + wTop * 0.5, WATER_Y); ctx.lineTo(topX + slant + spread, BED_Y); ctx.lineTo(topX + slant - spread * 0.45, BED_Y); ctx.fill();
  }

  for (const px of [44, 126, 214]) {
    const pg = ctx.createLinearGradient(px - 10, 0, px + 10, 0);
    pg.addColorStop(0, '#10202d'); pg.addColorStop(0.6, '#1f3340'); pg.addColorStop(1, '#0c1824');
    ctx.fillStyle = pg; ctx.fillRect(px - 9, WATER_Y, 18, WORLD_H - WATER_Y);
    ctx.fillStyle = 'rgba(54, 118, 92, 0.45)'; ctx.fillRect(px - 10, WATER_Y + 4, 20, 26);
  }

  if (spot.id === 'reef') {
    ctx.fillStyle = '#0e1d36';
    ctx.beginPath(); ctx.arc(870, BED_Y + 12, 132, Math.PI, 0); ctx.lineTo(966, BED_Y + 12); ctx.arc(870, BED_Y + 12, 86, 0, Math.PI, true); ctx.fill();
    const ly = BED_Y - 42;
    const p = 0.8 + 0.2 * Math.sin(t * 2.2);
    drawGlow(ctx, 870, ly, 4, 118, [[0, `rgba(128,245,255,${(0.38 * p).toFixed(3)})`], [0.5, `rgba(92,188,255,${(0.12 * p).toFixed(3)})`], [1, 'rgba(60,140,220,0)']]);
    ctx.fillStyle = '#243c5e'; ctx.fillRect(860, ly + 8, 20, 34);
    ctx.fillStyle = '#a6fbff'; ctx.fillRect(864, ly - 5, 12, 13);
    ctx.fillStyle = '#2c496e';
    ctx.beginPath(); ctx.moveTo(855, ly - 5); ctx.lineTo(870, ly - 18); ctx.lineTo(885, ly - 5); ctx.fill();
  }

  const weedXs = spot.id === 'reeds' ? [305, 336, 378, 492, 650, 815, 955, 1005, 1110, 1175, 1215] : spot.id === 'reef' ? [285, 360, 560, 720, 990, 1055, 1180, 1235] : [275, 340, 485, 675, 895, 1065, 1190];
  ctx.lineCap = 'round';
  for (let i = 0; i < weedXs.length; i++) {
    const tall = spot.id === 'reeds' ? 145 + (i % 3) * 48 : 84 + (i % 4) * 32;
    for (let b = 0; b < 3; b++) {
      const sw = Math.sin(t * 1.45 + i + b * 0.9) * 14;
      const bx = weedXs[i] + (b - 1) * 9;
      ctx.strokeStyle = spot.id === 'reef' ? 'rgba(34,104,122,0.65)' : 'rgba(34,120,92,0.62)';
      ctx.lineWidth = 4 - b * 0.5;
      ctx.beginPath(); ctx.moveTo(bx, BED_Y + 8); ctx.bezierCurveTo(bx + sw * 0.4, BED_Y - tall * 0.35, bx - sw * 0.3, BED_Y - tall * 0.72, bx + sw, BED_Y - tall); ctx.stroke();
    }
  }

  ctx.fillStyle = spot.theme.bedColor;
  ctx.beginPath(); ctx.moveTo(0, WORLD_H); ctx.lineTo(0, BED_Y - 12);
  ctx.quadraticCurveTo(220, BED_Y - 26, 440, BED_Y - 4); ctx.quadraticCurveTo(720, BED_Y + 14, 980, BED_Y - 10);
  ctx.quadraticCurveTo(1160, BED_Y - 22, WORLD_W, BED_Y - 6); ctx.lineTo(WORLD_W, WORLD_H); ctx.fill();

  for (const [rx, ry, rw, rh] of [[295, BED_Y - 2, 34, 17], [540, BED_Y + 4, 46, 20], [760, BED_Y + 6, 38, 16], [1040, BED_Y - 4, 52, 22], [1195, BED_Y - 2, 42, 18]]) {
    ctx.fillStyle = 'rgba(26,52,74,0.85)'; ctx.beginPath(); ctx.ellipse(rx, ry, rw, rh, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(130,198,224,0.1)'; ctx.beginPath(); ctx.ellipse(rx - rw * 0.16, ry - rh * 0.45, rw * 0.45, rh * 0.28, -0.1, 0, Math.PI * 2); ctx.fill();
  }

  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  for (const d of [0.24, 0.54, 0.82]) {
    const ty = depthRatioToY(d);
    ctx.strokeStyle = 'rgba(182,226,248,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(WORLD_W - 14, ty); ctx.lineTo(WORLD_W - 6, ty); ctx.stroke();
    ctx.fillStyle = 'rgba(182,226,248,0.36)'; ctx.fillText(`${Math.round(spot.waterDepthM * d)}m`, WORLD_W - 18, ty + 3);
  }
}

function drawWaterSurface(ctx, world, spot, pal, celestial, t) {
  ctx.save();
  for (let i = 0; i < 12; i++) {
    const w = Math.max(8, 74 - i * 4.5 + Math.sin(t * 2.6 + i * 1.1) * 14);
    ctx.fillStyle = celestial.moonVisible ? `rgba(214,240,255,${(0.28 - i * 0.018).toFixed(3)})` : `rgba(255,226,152,${(0.34 - i * 0.022).toFixed(3)})`;
    ctx.beginPath(); ctx.roundRect(celestial.x - w * 0.5 + Math.sin(t * 1.9 + i * 0.8) * 10, WATER_Y + 3 + i * 5.2, w, 2.5, 2); ctx.fill();
  }
  if (pal.lanternGlow > 0.15) {
    for (let i = 0; i < 8; i++) {
      const w = Math.max(8, 46 - i * 3.8 + Math.sin(t * 3.1 + i) * 7);
      ctx.fillStyle = `rgba(255,198,92,${((0.36 - i * 0.036) * pal.lanternGlow).toFixed(3)})`;
      ctx.beginPath(); ctx.roundRect(148 - w * 0.5 + Math.sin(t * 2.4 + i) * 6, WATER_Y + 4 + i * 4.8, w, 2.3, 2); ctx.fill();
    }
  }

  ctx.beginPath(); ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= WORLD_W; x += 20) ctx.lineTo(x, WATER_Y + Math.sin(x * 0.025 + t * 2.2) * 2.4 + Math.cos(x * 0.06 - t * 1.4) * 1.1);
  ctx.strokeStyle = 'rgba(220,246,255,0.72)'; ctx.lineWidth = 2.6; ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 16; i++) {
    const sx = ((i * 97 + t * (14 + world.windKnots * 4)) % (WORLD_W - PIER_EDGE_X)) + PIER_EDGE_X;
    const sy = WATER_Y + 8 + (i % 4) * 6;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 18 + (i % 3) * 8, sy); ctx.stroke();
  }

  if (spot.id === 'reeds') {
    ctx.fillStyle = '#2d7a56';
    for (const [px, py, pr] of [[352, WATER_Y + 1, 18], [392, WATER_Y + 3, 14], [948, WATER_Y + 2, 20], [996, WATER_Y + 1, 15], [1146, WATER_Y + 2, 19]]) {
      ctx.beginPath(); ctx.ellipse(px, py + Math.sin(t * 2 + px * 0.04) * 1.5, pr, 4.5, 0, 0.25, Math.PI * 1.9); ctx.fill();
    }
  }

  for (const r of world.ripples) {
    ctx.strokeStyle = r.color; ctx.globalAlpha = r.alpha; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, WATER_Y + 1, r.r, r.r * 0.24, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawPierAndLantern(ctx, world, pal, t) {
  ctx.save();
  for (const px of [44, 126, 214]) {
    ctx.fillStyle = '#2c221d'; ctx.fillRect(px - 9, 274, 18, WATER_Y - 270);
    ctx.fillStyle = '#47362b'; ctx.fillRect(px - 6, 274, 5, WATER_Y - 270);
  }
  ctx.strokeStyle = '#291f1a'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(50, 286); ctx.lineTo(122, 326); ctx.moveTo(130, 286); ctx.lineTo(208, 326); ctx.stroke();

  const dg = ctx.createLinearGradient(0, 266, 0, 286);
  dg.addColorStop(0, '#6a4d37'); dg.addColorStop(0.5, '#4c3627'); dg.addColorStop(1, '#2b1e16');
  ctx.fillStyle = dg; ctx.fillRect(0, 268, PIER_EDGE_X, 16);
  ctx.fillStyle = '#8b684b';
  for (let x = 6; x < PIER_EDGE_X - 8; x += 22) ctx.fillRect(x, 266, 18, 4);
  ctx.fillStyle = '#382a22'; ctx.fillRect(228, 252, 12, 16);
  ctx.fillStyle = '#5c4638'; ctx.fillRect(226, 250, 16, 4);
  ctx.fillStyle = '#314f5e'; ctx.fillRect(128, 250, 28, 17);
  ctx.fillStyle = '#c88c42'; ctx.fillRect(128, 248, 28, 4);
  ctx.fillStyle = '#f5d487'; ctx.fillRect(139, 255, 6, 3);

  ctx.strokeStyle = '#36271e'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(96, 268); ctx.lineTo(96, 178); ctx.quadraticCurveTo(96, 162, 118, 164); ctx.lineTo(142, 170); ctx.stroke();

  const lx = 142 + Math.sin(t * 2.1) * (1.8 + Math.abs(world.windKnots) * 0.45);
  const ly = 192;
  ctx.strokeStyle = '#6c5a46'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(142, 170); ctx.lineTo(lx, ly - 10); ctx.stroke();

  const fl = 0.92 + 0.08 * Math.sin(t * 9.5);
  drawGlow(ctx, lx, ly, 4, 96 * (0.65 + pal.lanternGlow * 0.55), [
    [0, `rgba(255,224,132,${(0.72 * pal.lanternGlow * fl).toFixed(3)})`],
    [0.4, `rgba(255,166,68,${(0.26 * pal.lanternGlow * fl).toFixed(3)})`],
    [1, 'rgba(255,130,40,0)'],
  ]);

  ctx.fillStyle = '#2d241e';
  ctx.beginPath(); ctx.moveTo(lx - 9, ly - 8); ctx.lineTo(lx, ly - 15); ctx.lineTo(lx + 9, ly - 8); ctx.fill();
  ctx.fillRect(lx - 7, ly + 8, 14, 4);
  ctx.fillStyle = '#fff1b3'; ctx.fillRect(lx - 5.5, ly - 8, 11, 16);
  ctx.strokeStyle = '#3a2a1f'; ctx.lineWidth = 1.6; ctx.strokeRect(lx - 5.5, ly - 8, 11, 16);
  ctx.restore();
}

function drawAnglerAndRod(ctx, world, rod, rodGeo, hasMoonbell, t) {
  ctx.save();
  const lean = rodGeo.leanBack;
  const ax = ANGLER_X - lean * 0.45;
  const ay = ANGLER_Y;

  ctx.strokeStyle = '#1b2736'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax - 4, ay - 22); ctx.lineTo(ax - 10, ay - 2); ctx.moveTo(ax + 6, ay - 22); ctx.lineTo(ax + 14, ay - 2); ctx.stroke();

  ctx.fillStyle = '#243c52';
  ctx.beginPath(); ctx.moveTo(ax - 15, ay - 18); ctx.lineTo(ax - 12 - lean * 0.35, ay - 52); ctx.lineTo(ax + 12 - lean * 0.2, ay - 50); ctx.lineTo(ax + 15, ay - 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,206,116,0.55)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(ax - 13, ay - 22); ctx.lineTo(ax - 11 - lean * 0.35, ay - 50); ctx.stroke();

  ctx.fillStyle = '#c86442'; ctx.fillRect(ax - 8 - lean * 0.25, ay - 54, 17, 6);
  const hx = ax - lean * 0.35; const hy = ay - 62;
  fillDisc(ctx, hx + 2, hy, 8.5, '#e5b792');

  ctx.fillStyle = '#332820';
  ctx.beginPath(); ctx.ellipse(hx + 1, hy - 5, 17, 4.2, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx, hy - 6, 9.5, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#d49a45'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(hx - 8, hy - 6); ctx.lineTo(hx + 8, hy - 6); ctx.stroke();

  ctx.strokeStyle = '#2c4a63'; ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.moveTo(ax + 5 - lean * 0.2, ay - 46); ctx.lineTo(rodGeo.buttX + 12, rodGeo.buttY - 7); ctx.stroke();

  ctx.strokeStyle = rod.color; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(rodGeo.buttX - 6, rodGeo.buttY + 4); ctx.quadraticCurveTo(rodGeo.ctrlX, rodGeo.ctrlY, rodGeo.tipX, rodGeo.tipY); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,245,224,0.45)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(rodGeo.buttX, rodGeo.buttY); ctx.quadraticCurveTo(rodGeo.ctrlX, rodGeo.ctrlY - 1.5, rodGeo.tipX, rodGeo.tipY); ctx.stroke();

  fillDisc(ctx, rodGeo.buttX + 11, rodGeo.buttY + 2, 5.2, '#d9a441');
  fillDisc(ctx, rodGeo.buttX + 11, rodGeo.buttY + 2, 2.2, '#332518');
  if (hasMoonbell) {
    const sw = Math.sin(t * 8) * (world.phase === 'bite' || world.phase === 'fighting' ? 4 : 1.2);
    fillDisc(ctx, rodGeo.tipX - 8 + sw, rodGeo.tipY + 9, 3.8, '#ffd966');
  }
  ctx.restore();
}

function drawFishingRig(ctx, sim, rodGeo, bait, t) {
  const { world } = sim;
  ctx.save();

  if ((world.phase === 'idle' || world.phase === 'charging') && !world.overlay) {
    const minX = PIER_EDGE_X + 115;
    const maxX = Math.min(WORLD_W - 95, PIER_EDGE_X + 540 * sim.currentRod().castRange);
    const ch = world.phase === 'charging';
    const targetX = clamp(minX + (world.aimTargetX - minX) * (ch ? 0.45 + 0.55 * world.chargePower : 1) + world.windKnots * 19, minX, maxX);
    const arcH = 100 + (targetX - rodGeo.tipX) * 0.13;

    ctx.strokeStyle = ch ? 'rgba(255,224,128,0.78)' : 'rgba(216,240,255,0.34)';
    ctx.lineWidth = ch ? 2.2 : 1.6;
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const px = lerp(rodGeo.tipX, targetX, u);
      const py = lerp(rodGeo.tipY, WATER_Y, u) - Math.sin(u * Math.PI) * arcH;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = ch ? '#ffd966' : 'rgba(210,242,255,0.52)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(targetX, WATER_Y + 1, 18, 5, 0, 0, Math.PI * 2); ctx.stroke();

    if (ch) {
      ctx.fillStyle = 'rgba(10,19,32,0.85)'; ctx.beginPath(); ctx.roundRect(250, 148, 14, 96, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(246,196,83,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      const fh = Math.max(6, 92 * world.chargePower);
      const pg = ctx.createLinearGradient(0, 244, 0, 148);
      pg.addColorStop(0, '#5be09d'); pg.addColorStop(0.65, '#f6c453'); pg.addColorStop(1, '#ff7f50');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.roundRect(252, 242 - fh, 10, fh, 5); ctx.fill();
      ctx.fillStyle = '#fff3cf'; ctx.font = '800 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('CAST', 257, 141);
    }
  }

  if (world.phase === 'casting') {
    ctx.strokeStyle = 'rgba(232,246,255,0.72)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(rodGeo.tipX, rodGeo.tipY);
    ctx.quadraticCurveTo((rodGeo.tipX + world.bobber.x) * 0.5, Math.min(rodGeo.tipY, world.bobber.y) - 26, world.bobber.x, world.bobber.y);
    ctx.stroke();
    drawBobberSprite(ctx, world.bobber.x, world.bobber.y, 0);
  }

  if (world.phase === 'waiting' || world.phase === 'bite') {
    const bx = world.bobber.x;
    const by = WATER_Y + Math.sin(t * 3.1 + bx * 0.04) * 2.2 + Math.sin(world.bobber.twitch * Math.PI * 3) * 5 * world.bobber.twitch + world.bobber.submerge * 13;
    ctx.strokeStyle = world.phase === 'bite' ? '#ffe08a' : 'rgba(232,246,255,0.78)';
    ctx.lineWidth = world.phase === 'bite' ? 2.2 : 1.6;
    ctx.beginPath(); ctx.moveTo(rodGeo.tipX, rodGeo.tipY);
    ctx.quadraticCurveTo((rodGeo.tipX + bx) * 0.5, (rodGeo.tipY + by) * 0.5 + (world.phase === 'bite' ? 6 : 38), bx, by - 6);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(206,240,255,0.56)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(bx, by + 6); ctx.quadraticCurveTo((bx + world.hook.x) * 0.5 + 4, (by + world.hook.y) * 0.5, world.hook.x, world.hook.y); ctx.stroke();

    drawBaitLure(ctx, world.hook.x, world.hook.y, bait, t);
    drawBobberSprite(ctx, bx, by, world.bobber.submerge);

    if (world.phase === 'bite') {
      const pulse = 1 + Math.sin(t * 18) * 0.08;
      const frac = clamp(world.biteTimer / Math.max(0.01, world.biteWindow), 0, 1);
      ctx.save();
      ctx.translate(bx, WATER_Y - 52); ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(20,14,10,0.88)'; ctx.strokeStyle = '#ffcf5c'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(-72, -20, 144, 34, 17); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff7d54'; ctx.beginPath(); ctx.roundRect(-62, 7, 124 * frac, 4, 2); ctx.fill();
      ctx.fillStyle = '#fff3c4'; ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!  BITE — STRIKE!', 0, 1);
      ctx.restore();
    }
  }

  if (world.phase === 'fighting' && world.fight) {
    const { x: hx, y: hy } = world.hook;
    const ten = world.fight.tension;
    const col = ten > 0.84 ? '#ff6b6b' : ten > 0.68 ? '#ffc857' : ten < 0.16 ? '#a8c8df' : '#e6f9ff';
    const sag = (ten < 0.2 ? (0.2 - ten) * 210 : 0) + (ten > 0.72 ? Math.sin(t * 55) * (ten - 0.65) * 6 : 0);
    const surfX = getFightSurfaceX(world, rodGeo);

    if (ten > 0.55) {
      ctx.strokeStyle = ten > 0.84 ? 'rgba(255,92,92,0.36)' : 'rgba(255,214,108,0.28)'; ctx.lineWidth = 6.2;
      ctx.beginPath(); ctx.moveTo(rodGeo.tipX, rodGeo.tipY); ctx.quadraticCurveTo((rodGeo.tipX + hx) * 0.5, (rodGeo.tipY + hy) * 0.5 + sag, hx, hy); ctx.stroke();
    }
    ctx.strokeStyle = col; ctx.lineWidth = ten > 0.72 ? 2.5 : 2.0;
    ctx.beginPath(); ctx.moveTo(rodGeo.tipX, rodGeo.tipY); ctx.quadraticCurveTo((rodGeo.tipX + hx) * 0.5, (rodGeo.tipY + hy) * 0.5 + sag, hx, hy); ctx.stroke();

    ctx.strokeStyle = 'rgba(235,250,255,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(surfX, WATER_Y + 1, 14 + ten * 14, 3.5 + ten * 2.5, 0, 0, Math.PI * 2); ctx.stroke();
    drawBaitLure(ctx, hx, hy, bait, t);
  }
  ctx.restore();
}

function drawBobberSprite(ctx, x, y, sub) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#e8483c'; ctx.beginPath(); ctx.arc(0, 0, 7.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f8f5ec'; ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = '#ffdf78'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, -13); ctx.stroke();
  if (sub > 0.2) {
    ctx.strokeStyle = 'rgba(255,232,162,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, -sub * 7, 13, 3.5, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawBaitLure(ctx, x, y, bait, t) {
  ctx.save(); ctx.translate(x, y);
  if (bait.glow) drawGlow(ctx, 0, 0, 2, 22, [[0, `rgba(255,214,118,${(0.52 * (0.75 + 0.25 * Math.sin(t * 4.5))).toFixed(3)})`], [1, 'rgba(255,214,118,0)']]);
  ctx.strokeStyle = '#d4e6f2'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 4); ctx.arc(-3, 4, 3, 0, Math.PI); ctx.stroke();
  ctx.fillStyle = bait.color;
  ctx.beginPath(); ctx.ellipse(0, 1, bait.id === 'minnow' || bait.id === 'spoon' ? 7 : 4.5, 3.4, Math.sin(t * 4) * 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFishLayer(ctx, world, hookedOnly) {
  for (const f of world.fish) {
    const isHooked = f.ai === 'hooked' || f.ai === 'bite';
    if (hookedOnly !== isHooked) continue;
    const surging = isHooked && world.fight && (world.fight.state === 'surging' || world.fight.state === 'telegraph');
    if (hookedOnly && world.fight) {
      ctx.save();
      ctx.strokeStyle = surging ? 'rgba(255,214,130,0.55)' : 'rgba(182,238,255,0.36)'; ctx.lineWidth = 2.4;
      const td = -f.facing;
      for (let k = 0; k < 3; k++) {
        const wy = f.y + (k - 1) * 12;
        ctx.beginPath(); ctx.moveTo(f.x + td * 52, wy); ctx.lineTo(f.x + td * (82 + k * 14), wy + Math.sin(world.clockSec * 14 + k) * 4); ctx.stroke();
      }
      ctx.restore();
    }
    drawSpeciesFish(ctx, f.species, {
      x: f.x, y: f.y, facing: f.facing, angle: f.angle,
      scale: f.sizeScale * (hookedOnly ? 1.18 : 0.96), phase: f.phase,
      alpha: hookedOnly ? 1.0 : 0.92, depthTint: hookedOnly ? 0 : clamp((f.y - WATER_Y) / (BED_Y - WATER_Y), 0, 1),
      surging, hooked: hookedOnly,
    });
  }
}

function drawLandingLeap(ctx, world) {
  if (world.phase !== 'landing' || !world.landing) return;
  const u = clamp(world.landing.progress, 0, 1);
  drawSpeciesFish(ctx, world.landing.species, {
    x: lerp(world.landing.startX, ANGLER_X + 70, u), y: lerp(world.landing.startY, WATER_Y - 12, u) - Math.sin(u * Math.PI) * 148,
    facing: -1, angle: (0.5 - u) * 1.4, scale: 1.24, phase: u * 24, hooked: true,
  });
}

function drawParticlesAndEffects(ctx, world, pal, t) {
  ctx.save();
  for (const b of world.bubbles) {
    ctx.strokeStyle = `rgba(204,244,255,${b.alpha.toFixed(3)})`; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
    fillDisc(ctx, b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.32, `rgba(255,255,255,${(b.alpha * 0.55).toFixed(3)})`);
  }
  for (const p of world.particles) {
    ctx.globalAlpha = clamp(1 - p.age / p.life, 0, 1);
    fillDisc(ctx, p.x, p.y, p.r, p.color);
  }
  ctx.globalAlpha = 1;
  if (pal.lanternGlow > 0.45) {
    const ffa = (pal.lanternGlow - 0.45) * 1.3;
    for (let i = 0; i < 12; i++) {
      const fx = 60 + ((i * 113 + Math.sin(t * 0.7 + i) * 32) % (WORLD_W - 120));
      const fy = 188 + Math.sin(t * 1.4 + i * 2.1) * 42 + (i % 3) * 28;
      fillDisc(ctx, fx, fy, 2.2, `rgba(255,232,134,${(ffa * (0.4 + 0.6 * Math.abs(Math.sin(t * 2.5 + i * 1.7))) * 0.75).toFixed(3)})`);
    }
  }
  ctx.textAlign = 'center';
  for (const pop of world.popups) {
    ctx.globalAlpha = clamp(1 - Math.pow(pop.age / pop.life, 1.8), 0, 1);
    ctx.font = `900 ${Math.round(15 * pop.scale)}px system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(6,13,24,0.78)'; ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
    ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.restore();
}
