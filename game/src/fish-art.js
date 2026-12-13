/**
 * Procedural species-accurate fish anatomy renderer for Moonlit Reel.
 * Draws each of the 10 original species with distinct silhouettes, animated
 * tail/fin motion, markings, barbels, and trophy portrait compositions.
 */

export function getMouthOffset(species, facing, angle, scale) {
  const noseByShape = {
    minnow: 31,
    perch: 27,
    trout: 31,
    pike: 43,
    koi: 32,
    carp: 32,
    eel: 39,
    sturgeon: 45,
    moonfin: 38,
  };
  const nose = (noseByShape[species.art.shape] ?? 32) * (species.art.scale || 1) * scale;
  const localX = facing * nose;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { dx: localX * c, dy: localX * s };
}

export function drawSpeciesFish(ctx, species, opts = {}) {
  const {
    x = 0, y = 0, facing = 1, angle = 0, scale = 1, phase = 0,
    alpha = 1, depthTint = 0, surging = false, hooked = false, portrait = false,
  } = opts;
  const art = species.art;
  const s = (art.scale || 1) * scale;
  const wag = Math.sin(phase) * (surging ? 11 : hooked ? 8 : portrait ? 2.5 : 5);
  const finFlutter = Math.sin(phase * 1.45 + 0.8) * (surging ? 4.5 : 2.2);
  const finalAlpha = portrait || hooked ? alpha : alpha * (1 - depthTint * 0.16);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(facing * s, s);
  ctx.globalAlpha = finalAlpha;

  if (art.glow || surging) {
    const glowR = art.shape === 'moonfin' ? 68 : art.shape === 'sturgeon' ? 58 : 48;
    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, glowR);
    grad.addColorStop(0, surging ? 'rgba(255, 198, 102, 0.36)' : art.glow);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();
  }

  if (art.shape === 'eel') drawEelBody(ctx, art, phase, surging);
  else if (art.shape === 'sturgeon') drawSturgeonBody(ctx, art, wag, finFlutter);
  else if (art.shape === 'moonfin') drawMoonfinBody(ctx, art, phase, wag, finFlutter);
  else if (art.shape === 'pike') drawPikeBody(ctx, art, wag, finFlutter);
  else if (art.shape === 'koi' || art.shape === 'carp') drawCarpKoiBody(ctx, art, wag, finFlutter);
  else if (art.shape === 'perch') drawPerchBody(ctx, art, wag, finFlutter);
  else drawStreamlinedBody(ctx, art, wag, finFlutter);

  ctx.restore();
}

function bodyGrad(ctx, art, y0, y1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, art.bodyTop);
  g.addColorStop(0.55, art.bodyMid);
  g.addColorStop(1, art.belly);
  return g;
}

function drawEyeAndGill(ctx, ex, ey, r, gx, iris = '#ffd87a') {
  ctx.strokeStyle = 'rgba(14, 24, 38, 0.38)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(gx, ey + 1, r * 2.7, -0.65, 0.85);
  ctx.stroke();

  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(ex, ey, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0c1320';
  ctx.beginPath();
  ctx.arc(ex + r * 0.2, ey, r * 0.56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ex + r * 0.38, ey - r * 0.32, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
}

function drawStreamlinedBody(ctx, art, wag, fin) {
  ctx.fillStyle = art.fin;
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.quadraticCurveTo(-36, -12 + wag * 0.8, -42, -14 + wag);
  ctx.quadraticCurveTo(-34, wag * 0.45, -42, 14 + wag);
  ctx.quadraticCurveTo(-36, 12 + wag * 0.8, -24, 0);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-8, -10);
  ctx.quadraticCurveTo(0, -21 - fin * 0.4, 9, -11);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-16, 8);
  ctx.lineTo(-22, 15 + fin * 0.3);
  ctx.lineTo(-9, 10);
  ctx.fill();

  ctx.fillStyle = bodyGrad(ctx, art, -12, 12);
  ctx.beginPath();
  ctx.moveTo(31, 0);
  ctx.bezierCurveTo(22, -13, -8, -14, -27, -2 + wag * 0.2);
  ctx.lineTo(-27, 2 + wag * 0.2);
  ctx.bezierCurveTo(-8, 14, 22, 13, 31, 0);
  ctx.fill();

  if (art.pattern === 'stripe') {
    ctx.strokeStyle = art.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(22, -1);
    ctx.quadraticCurveTo(0, -3, -23, wag * 0.12);
    ctx.stroke();
  } else if (art.pattern === 'spots') {
    for (let i = -14; i <= 14; i += 6) {
      const sy = Math.sin(i * 0.7) * 4 - 2;
      ctx.fillStyle = 'rgba(255, 220, 175, 0.78)';
      ctx.beginPath();
      ctx.arc(i, sy, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = art.accent;
      ctx.beginPath();
      ctx.arc(i, sy, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (art.pattern === 'bars') {
    ctx.fillStyle = 'rgba(30, 38, 22, 0.26)';
    for (let i = -14; i <= 10; i += 7) {
      ctx.beginPath();
      ctx.roundRect(i, -11, 3.4, 14, 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = art.fin;
  ctx.beginPath();
  ctx.moveTo(12, 4);
  ctx.quadraticCurveTo(4, 14 + fin * 0.5, 1, 9);
  ctx.fill();
  drawEyeAndGill(ctx, 21, -2.5, 2.8, 12, art.pattern === 'bars' ? '#d9fbff' : '#fce09b');
}

function drawPerchBody(ctx, art, wag, fin) {
  ctx.fillStyle = art.fin;
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.quadraticCurveTo(-34, -14 + wag * 0.75, -39, -15 + wag);
  ctx.quadraticCurveTo(-31, wag * 0.4, -39, 15 + wag);
  ctx.quadraticCurveTo(-34, 14 + wag * 0.75, -22, 0);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-14, -12);
  ctx.lineTo(-10, -24 - fin * 0.3);
  ctx.lineTo(-3, -21);
  ctx.lineTo(3, -25 - fin * 0.2);
  ctx.lineTo(10, -21);
  ctx.lineTo(15, -13);
  ctx.fill();

  ctx.fillStyle = bodyGrad(ctx, art, -17, 17);
  ctx.beginPath();
  ctx.moveTo(27, 1);
  ctx.bezierCurveTo(18, -19, -8, -20, -25, -2 + wag * 0.16);
  ctx.lineTo(-25, 3 + wag * 0.16);
  ctx.bezierCurveTo(-8, 20, 18, 19, 27, 1);
  ctx.fill();

  ctx.fillStyle = 'rgba(42, 62, 28, 0.34)';
  for (let i = -14; i <= 12; i += 6.5) {
    ctx.beginPath();
    ctx.roundRect(i, -15, 3.2, 23, 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e55c2e';
  ctx.beginPath();
  ctx.arc(13, 1, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = art.fin;
  ctx.beginPath();
  ctx.moveTo(9, 6);
  ctx.quadraticCurveTo(0, 18 + fin * 0.45, -4, 12);
  ctx.fill();
  drawEyeAndGill(ctx, 18, -3.5, 3.1, 10, '#ffe47d');
}

function drawPikeBody(ctx, art, wag, fin) {
  ctx.fillStyle = art.fin;
  ctx.beginPath();
  ctx.moveTo(-19, -7);
  ctx.quadraticCurveTo(-24, -18 - fin * 0.35, -31, -7);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-18, 7);
  ctx.quadraticCurveTo(-24, 17 + fin * 0.35, -30, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-33, 0);
  ctx.lineTo(-49, -14 + wag);
  ctx.lineTo(-42, wag * 0.55);
  ctx.lineTo(-49, 14 + wag);
  ctx.fill();

  ctx.fillStyle = bodyGrad(ctx, art, -10, 10);
  ctx.beginPath();
  ctx.moveTo(43, 1);
  ctx.bezierCurveTo(36, -6, 28, -9, 16, -10);
  ctx.bezierCurveTo(-4, -11, -22, -9, -36, -2 + wag * 0.16);
  ctx.lineTo(-36, 2 + wag * 0.16);
  ctx.bezierCurveTo(-20, 10, 4, 11, 24, 9);
  ctx.bezierCurveTo(33, 8, 39, 5, 43, 1);
  ctx.fill();

  ctx.fillStyle = 'rgba(205, 224, 137, 0.55)';
  for (let i = -24; i <= 16; i += 8) {
    ctx.beginPath();
    ctx.ellipse(i, -2 + (i % 16 === 0 ? 3 : -2), 4.2, 1.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(15, 32, 22, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(41, 2.5);
  ctx.lineTo(28, 3.5);
  ctx.stroke();

  ctx.fillStyle = art.fin;
  ctx.beginPath();
  ctx.moveTo(14, 5);
  ctx.quadraticCurveTo(5, 14 + fin * 0.4, 2, 9);
  ctx.fill();
  drawEyeAndGill(ctx, 27, -3, 2.8, 17, '#e8f582');
}

function drawCarpKoiBody(ctx, art, wag, fin) {
  const isKoi = art.shape === 'koi';
  ctx.fillStyle = art.fin;
  ctx.beginPath();
  ctx.moveTo(-25, 0);
  ctx.bezierCurveTo(-37, -17 + wag * 0.7, -48, -20 + wag, -46, -8 + wag * 0.9);
  ctx.quadraticCurveTo(-39, wag * 0.5, -46, 10 + wag * 0.9);
  ctx.bezierCurveTo(-48, 21 + wag, -37, 17 + wag * 0.7, -25, 0);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-16, -12);
  ctx.bezierCurveTo(-6, -26 - fin * 0.4, 10, -24 - fin * 0.2, 14, -12);
  ctx.fill();

  ctx.fillStyle = bodyGrad(ctx, art, -16, 16);
  ctx.beginPath();
  ctx.moveTo(32, 2);
  ctx.bezierCurveTo(24, -17, -6, -19, -28, -3 + wag * 0.16);
  ctx.lineTo(-28, 3 + wag * 0.16);
  ctx.bezierCurveTo(-6, 18, 23, 17, 32, 2);
  ctx.fill();

  if (isKoi) {
    ctx.fillStyle = art.accent;
    ctx.beginPath();
    ctx.ellipse(10, -5, 11, 7, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-11, -3, 8, 6, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = art.accent2;
    ctx.beginPath();
    ctx.ellipse(-1, 3, 5.5, 4, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-19, -1, 4, 3.2, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255, 245, 178, 0.56)';
    ctx.lineWidth = 1.25;
    for (let sx = -16; sx <= 12; sx += 7) {
      for (let sy = -7; sy <= 6; sy += 6.5) {
        ctx.beginPath();
        ctx.arc(sx + (sy > 0 ? 3 : 0), sy, 3.2, -1.1, 1.1);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(255, 248, 190, 0.72)';
    ctx.beginPath();
    ctx.ellipse(4, -9, 13, 2.5, -0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = art.fin;
  ctx.beginPath();
  ctx.moveTo(13, 5);
  ctx.quadraticCurveTo(3, 21 + fin * 0.55, -5, 13);
  ctx.fill();

  ctx.strokeStyle = art.fin;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(29, 5);
  ctx.quadraticCurveTo(34, 11, 30, 14);
  ctx.moveTo(27, 6);
  ctx.quadraticCurveTo(30, 12, 26, 14);
  ctx.stroke();
  drawEyeAndGill(ctx, 21, -2.5, 3.2, 13, '#fff0b3');
}

function drawEelBody(ctx, art, phase, surging) {
  const segs = 9;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const wave = Math.sin(phase - t * 4.4) * (2.5 + t * (surging ? 10 : 6.5));
    pts.push({ x: 34 - t * 84, y: wave, r: Math.max(1.5, 8.5 * Math.pow(1 - t * 0.84, 0.75)) });
  }

  ctx.fillStyle = 'rgba(122, 247, 255, 0.42)';
  ctx.beginPath();
  ctx.moveTo(pts[1].x, pts[1].y - pts[1].r);
  for (let i = 1; i <= segs; i++) ctx.lineTo(pts[i].x, pts[i].y - pts[i].r - 6.5 * (1 - i / (segs + 3)));
  for (let i = segs; i >= 1; i--) ctx.lineTo(pts[i].x, pts[i].y + pts[i].r + 3.5 * (1 - i / (segs + 2)));
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = bodyGrad(ctx, art, -10, 10);
  ctx.beginPath();
  ctx.moveTo(pts[0].x + 6, pts[0].y);
  for (let i = 0; i <= segs; i++) ctx.lineTo(pts[i].x, pts[i].y - pts[i].r);
  for (let i = segs; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y + pts[i].r);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = art.accent;
  for (let i = 1; i < segs - 1; i++) {
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  drawEyeAndGill(ctx, pts[0].x - 2, pts[0].y - 2, 2.7, pts[0].x - 10, '#a6ffff');
}

function drawSturgeonBody(ctx, art, wag, fin) {
  ctx.fillStyle = art.fin;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.quadraticCurveTo(-48, -16 + wag * 0.8, -58, -22 + wag);
  ctx.quadraticCurveTo(-47, -4 + wag * 0.6, -45, 3 + wag * 0.5);
  ctx.lineTo(-49, 13 + wag * 0.7);
  ctx.quadraticCurveTo(-40, 8 + wag * 0.4, -34, 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-18, -9);
  ctx.lineTo(-27, -21 - fin * 0.3);
  ctx.lineTo(-32, -8);
  ctx.fill();

  ctx.fillStyle = bodyGrad(ctx, art, -13, 13);
  ctx.beginPath();
  ctx.moveTo(46, 2);
  ctx.bezierCurveTo(36, -6, 20, -13, -2, -13);
  ctx.bezierCurveTo(-18, -12, -29, -7, -38, -2 + wag * 0.14);
  ctx.lineTo(-38, 3 + wag * 0.14);
  ctx.bezierCurveTo(-22, 11, 6, 13, 28, 10);
  ctx.bezierCurveTo(37, 8, 42, 6, 46, 2);
  ctx.fill();

  ctx.fillStyle = art.accent;
  for (let i = -24; i <= 18; i += 7) {
    ctx.beginPath();
    ctx.moveTo(i - 2.6, -11);
    ctx.lineTo(i, -15.2);
    ctx.lineTo(i + 2.6, -11);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(i - 2.5, 0);
    ctx.lineTo(i, -2.5);
    ctx.lineTo(i + 2.5, 0);
    ctx.lineTo(i, 2.5);
    ctx.fill();
  }

  ctx.fillStyle = art.fin;
  ctx.beginPath();
  ctx.moveTo(15, 7);
  ctx.quadraticCurveTo(4, 23 + fin * 0.45, -6, 14);
  ctx.fill();
  ctx.strokeStyle = art.accent;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(35, 7);
  ctx.lineTo(34, 14);
  ctx.moveTo(31, 8);
  ctx.lineTo(30, 15);
  ctx.stroke();
  drawEyeAndGill(ctx, 26, -3, 2.6, 16, '#cfe6ff');
}

function drawMoonfinBody(ctx, art, phase, wag, fin) {
  const tailGrad = ctx.createLinearGradient(-28, -24, -56, 24);
  tailGrad.addColorStop(0, art.accent2);
  tailGrad.addColorStop(0.55, art.fin);
  tailGrad.addColorStop(1, '#fff6cc');
  ctx.fillStyle = tailGrad;

  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.bezierCurveTo(-38, -22 + wag * 0.7, -56, -28 + wag, -60, -24 + wag);
  ctx.bezierCurveTo(-48, -12 + wag * 0.65, -45, wag * 0.45, -45, wag * 0.45);
  ctx.bezierCurveTo(-45, wag * 0.45, -48, 12 + wag * 0.65, -60, 24 + wag);
  ctx.bezierCurveTo(-56, 28 + wag, -38, 22 + wag * 0.7, -26, 0);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-22, -11);
  ctx.bezierCurveTo(-10, -32 - fin * 0.5, 12, -29 - fin * 0.3, 18, -11);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-18, 10);
  ctx.bezierCurveTo(-26, 25 + fin * 0.4, -36, 22 + wag * 0.5, -28, 8);
  ctx.fill();

  ctx.fillStyle = bodyGrad(ctx, art, -16, 16);
  ctx.beginPath();
  ctx.moveTo(38, 0);
  ctx.bezierCurveTo(28, -18, -6, -19, -30, -3 + wag * 0.15);
  ctx.lineTo(-30, 3 + wag * 0.15);
  ctx.bezierCurveTo(-6, 19, 28, 18, 38, 0);
  ctx.fill();

  ctx.fillStyle = art.accent;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc(-18 + i * 5.2, Math.sin(i * 1.3 + phase * 0.3) * 6 - 2, i % 3 === 0 ? 1.9 : 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = art.fin;
  ctx.beginPath();
  ctx.moveTo(14, 5);
  ctx.quadraticCurveTo(0, 23 + fin * 0.55, -10, 14);
  ctx.fill();
  drawEyeAndGill(ctx, 25, -3, 3.4, 15, '#fff5b8');
}

export function renderFishPortrait(canvas, species, specimen) {
  if (!canvas || !species) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);

  const bg = ctx.createRadialGradient(w * 0.52, h * 0.48, 16, w * 0.5, h * 0.5, w * 0.6);
  bg.addColorStop(0, 'rgba(95, 214, 232, 0.24)');
  bg.addColorStop(0.6, 'rgba(20, 56, 86, 0.24)');
  bg.addColorStop(1, 'rgba(7, 18, 33, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 14; i++) {
    ctx.strokeStyle = 'rgba(186, 236, 255, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(((i * 83 + 29) % (w - 40)) + 20, ((i * 47 + 19) % (h - 32)) + 16, 2 + (i % 4) * 1.4, 0, Math.PI * 2);
    ctx.stroke();
  }

  const sizeBoost = specimen ? 0.94 + (specimen.sizeRatio ?? 0.5) * 0.26 : 1.05;
  const baseScale = species.art.shape === 'sturgeon' || species.art.shape === 'moonfin' ? 2.25 : 2.65;
  drawSpeciesFish(ctx, species, {
    x: w * 0.52, y: h * 0.52, facing: 1, angle: -0.05, scale: baseScale * sizeBoost, phase: 0.9, portrait: true,
  });

  ctx.strokeStyle = 'rgba(184, 216, 240, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(32, h - 18);
  ctx.lineTo(w - 32, h - 18);
  ctx.stroke();
  for (let tx = 32; tx <= w - 32; tx += 24) {
    ctx.beginPath();
    ctx.moveTo(tx, h - 18);
    ctx.lineTo(tx, h - ((tx - 32) % 96 === 0 ? 25 : 22));
    ctx.stroke();
  }
}
