import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const TWO_PI = Math.PI * 2;
const DRAG_THRESHOLD_PX = 10;
const SWIPE_UP_THRESHOLD_PX = 38;

// Canonical dimensions shared across the single continuous 3D object tree
const BOX2_SIZE = 1.62;
const ENV_W = 3.20;
const ENV_H = 2.08;
const ENV_DEPTH = 0.172; // z spans [-0.086, +0.086] -> hermetic side & bottom walls
const ENV_WALL_T = 0.024;
const ENV_INNER_CARD_SCALE = 0.78;
const SCRATCH_CARD_W = 3.10;
const SCRATCH_CARD_H = 2.00;
const SCRATCH_CARD_DEPTH = 0.092;

const FONT_DISPLAY = '"Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
const FONT_BODY = '"Plus Jakarta Sans", "Outfit", system-ui, sans-serif';
const FONT_SERIF = '"Cormorant Garamond", Georgia, "Times New Roman", serif';
const FONT_SIGNATURE = '"Great Vibes", "Cormorant Garamond", cursive';

function getVariantKey(profile) {
  const k = String(profile?.key || '').trim().toLowerCase();
  if (k === 'ga' || k === 'gabriela') return 'ga';
  if (k === 's' || k === 'santi' || k === 'santiago') return 's';
  return 'g';
}

function getVariantTheme(variant) {
  if (variant === 'ga') {
    return {
      paperBase: '#0d523d',
      paperLight: 'rgba(220,255,240,0.028)',
      paperDark: 'rgba(2,22,16,0.036)',
      paperStroke: 'rgba(240, 194, 174, 0.13)',
      paperDot: 'rgba(255, 218, 200, 0.15)',
      velvetColor: 0x052219,
      ribbonStops: ['#b97d68', '#ecc0ad', '#ffe4d6', '#dfab95', '#9f6753'],
      ribbonStitch: 'rgba(116,66,48,0.52)',
      ribbonEdge: 'rgba(255,232,220,0.68)',
      ribbonTint: 0xffd9c8,
      bowTint: 0xf4c2ad,
      trimColor: 0xe8b4a0,
      knotColor: 0xedb8a2,
      tagBorder: '#cf927d',
      tagBorderSoft: 'rgba(198,136,114,0.58)',
      tagEyeletBg: '#0c4634',
      tagTextDark: '#102a22',
      tagMeta: '#735042',
      tagCrown: '#c98870',
      tagEdgeHex: 0xd49a84,
      seamHex: 0xffd0b8,
      box1Burst: [0xffd9c8, 0xf4c2ad, 0xc8a4ff, 0xffffff],
      box2InnerGlow: 0xd4a4ff,
      box2Burst: [0xf7c5b4, 0xc97eff, 0xffe8b2, 0xffffff],
    };
  }
  if (variant === 's') {
    return {
      paperBase: '#112b66',
      paperLight: 'rgba(225,240,255,0.030)',
      paperDark: 'rgba(4,12,34,0.036)',
      paperStroke: 'rgba(218, 232, 250, 0.12)',
      paperDot: 'rgba(235, 244, 255, 0.14)',
      velvetColor: 0x08132e,
      ribbonStops: ['#8d9db4', '#d8e3f2', '#ffffff', '#c4d2e5', '#7c8da5'],
      ribbonStitch: 'rgba(54,72,98,0.50)',
      ribbonEdge: 'rgba(248,252,255,0.75)',
      ribbonTint: 0xeef4fc,
      bowTint: 0xe8f0fa,
      trimColor: 0xe2eaf4,
      knotColor: 0xdbe6f4,
      tagBorder: '#8fa4bf',
      tagBorderSoft: 'rgba(128,150,178,0.58)',
      tagEyeletBg: '#112b66',
      tagTextDark: '#0e1e42',
      tagMeta: '#4a5f7d',
      tagCrown: '#92a8c4',
      tagEdgeHex: 0xadbcd0,
      seamHex: 0xcbe4ff,
      box1Burst: [0xeef6ff, 0x8bc9ff, 0xd8a852, 0xffffff],
      box2InnerGlow: 0xe0aa4c,
      box2Burst: [0xd9a84e, 0x72d4ff, 0xffe49c, 0xffffff],
    };
  }
  return {
    paperBase: '#730f25',
    paperLight: 'rgba(255,215,170,0.024)',
    paperDark: 'rgba(20,0,6,0.032)',
    paperStroke: 'rgba(244, 198, 104, 0.085)',
    paperDot: 'rgba(255, 224, 148, 0.09)',
    velvetColor: 0x260510,
    ribbonStops: ['#c8922d', '#f6d57c', '#ffeab0', '#e8b954', '#b98020'],
    ribbonStitch: 'rgba(125,78,10,0.55)',
    ribbonEdge: 'rgba(255,244,200,0.68)',
    ribbonTint: 0xffe6a3,
    bowTint: 0xffdf78,
    trimColor: 0xf4c861,
    knotColor: 0xf6cc68,
    tagBorder: '#c99330',
    tagBorderSoft: 'rgba(176,120,26,0.55)',
    tagEyeletBg: '#4e1222',
    tagTextDark: '#2d0c18',
    tagMeta: '#8d6424',
    tagCrown: '#c68d26',
    tagEdgeHex: 0xc99330,
    seamHex: 0xffdd78,
    box1Burst: [0xffe796, 0xffc64b, 0xffffff],
    box2InnerGlow: 0x69cbff,
    box2Burst: [0x6ce2ff, 0xffe48e, 0xffffff, 0x4bc8ff],
  };
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp(t, 0, 1);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function dampAngle(current, target, lambda, dt) {
  const diff = ((target - current + Math.PI) % TWO_PI + TWO_PI) % TWO_PI - Math.PI;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function makeRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function makeRoundedRectHole(w, h, r) {
  const p = new THREE.Path();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
  p.moveTo(-hw + cr, -hh);
  p.lineTo(hw - cr, -hh);
  p.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  p.lineTo(hw, hh - cr);
  p.quadraticCurveTo(hw, hh, hw - cr, hh);
  p.lineTo(-hw + cr, hh);
  p.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  p.lineTo(-hw, -hh + cr);
  p.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return p;
}

function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const cr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + cr, y);
  ctx.lineTo(x + w - cr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + cr);
  ctx.lineTo(x + w, y + h - cr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
  ctx.lineTo(x + cr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - cr);
  ctx.lineTo(x, y + cr);
  ctx.quadraticCurveTo(x, y, x + cr, y);
  ctx.closePath();
}

function drawTrackedText(ctx, text, cx, cy, tracking = 0) {
  if (!tracking) {
    ctx.fillText(text, cx, cy);
    return;
  }
  const chars = Array.from(text);
  let totalW = 0;
  const widths = chars.map((ch) => {
    const w = ctx.measureText(ch).width;
    totalW += w;
    return w;
  });
  totalW += tracking * Math.max(0, chars.length - 1);
  let cursor = cx - totalW / 2;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, cy);
    cursor += widths[i] + tracking;
  }
  ctx.textAlign = prevAlign;
}

function drawFourPointStar(ctx, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 === 0 ? r : r * 0.3;
    const a = (i * Math.PI) / 4;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawEightPointStar(ctx, x, y, outerR, innerR, color, accentColor = null) {
  ctx.save();
  ctx.translate(x, y);
  // Secondary diagonal rays
  ctx.fillStyle = accentColor || color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const rr = i % 2 === 0 ? outerR * 0.72 : innerR * 0.9;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Primary cardinal 4-point star
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rr = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Tiny center diamond glint
  ctx.fillStyle = 'rgba(255, 252, 235, 0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.8, innerR * 0.48), 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawFiligreeCorner(ctx, x, y, sx, sy, color, subtleColor) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer curled bracket along X and Y
  ctx.beginPath();
  ctx.moveTo(0, 52);
  ctx.bezierCurveTo(0, 26, 8, 12, 22, 12);
  ctx.bezierCurveTo(30, 12, 34, 18, 28, 24);
  ctx.bezierCurveTo(22, 28, 15, 24, 16, 17);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(52, 0);
  ctx.bezierCurveTo(26, 0, 12, 8, 12, 22);
  ctx.bezierCurveTo(12, 30, 18, 34, 24, 28);
  ctx.bezierCurveTo(28, 22, 24, 15, 17, 16);
  ctx.stroke();

  // Delicate diagonal leaf/fleur curl
  ctx.strokeStyle = subtleColor || color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.quadraticCurveTo(30, 18, 38, 38);
  ctx.quadraticCurveTo(18, 30, 8, 8);
  ctx.stroke();

  // Corner star dot
  drawFourPointStar(ctx, 18, 18, 6.2, color);
  ctx.restore();
}

function drawCalligraphicSignature(ctx, cx, cy, king, opts = {}) {
  const {
    fontSize = 48,
    colorStart = '#8c5d0c',
    colorMid = '#d4a13a',
    colorEnd = '#7c5008',
    flourishColor = 'rgba(158, 108, 20, 0.55)',
    prefix = '— ',
    align = 'center',
    shadowColor = null,
    flourishWidth = 135,
  } = opts;
  const label = `${prefix}${king || 'Gaspar'}`;
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `italic 600 ${fontSize}px ${FONT_SIGNATURE}`;

  const metrics = ctx.measureText(label);
  const textW = Math.max(metrics.width, 90);
  const drawX = cx;
  const centerLineX = align === 'right' ? cx - textW * 0.5 : align === 'left' ? cx + textW * 0.5 : cx;

  if (shadowColor) {
    ctx.fillStyle = shadowColor;
    ctx.fillText(label, drawX + 1.2, cy + 1.8);
  }

  const grad = ctx.createLinearGradient(centerLineX - textW * 0.55, cy - fontSize * 0.4, centerLineX + textW * 0.55, cy + fontSize * 0.4);
  grad.addColorStop(0.0, colorStart);
  grad.addColorStop(0.5, colorMid);
  grad.addColorStop(1.0, colorEnd);
  ctx.fillStyle = grad;
  ctx.fillText(label, drawX, cy);

  // Delicate calligraphic flourish underline sweeping beneath the signature
  const lineY = cy + fontSize * 0.42;
  const halfF = Math.max(flourishWidth * 0.5, textW * 0.44);
  ctx.strokeStyle = flourishColor;
  ctx.lineWidth = Math.max(1.2, fontSize * 0.032);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(centerLineX - halfF * 0.92, lineY + 1);
  ctx.bezierCurveTo(
    centerLineX - halfF * 0.35, lineY + 6,
    centerLineX + halfF * 0.40, lineY - 3.5,
    centerLineX + halfF * 1.05, lineY + 0.5,
  );
  ctx.stroke();

  // Tiny tapered curl at tail end
  ctx.beginPath();
  ctx.arc(centerLineX + halfF * 1.05, lineY - 2.5, 3.0, Math.PI * 0.5, Math.PI * 1.9, true);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a museum-grade Three Kings Star of the East crest (8-point star + 3 interlocking royal arches/crowns)
 * for the front brushed-gold foil (representing all Three Kings).
 */
function drawThreeKingsCrest(ctx, cx, cy, scale, darkBronze, midBronze, highlightGold) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Subtle concentric halo rings
  ctx.strokeStyle = midBronze;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = darkBronze;
  ctx.globalAlpha = 0.36;
  ctx.setLineDash([4, 6]);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 66, 0, TWO_PI);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Radiant light rays behind the Star of the East
  ctx.strokeStyle = highlightGold;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TWO_PI;
    const r1 = 22;
    const r2 = i % 2 === 0 ? 48 : 34;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r1, -24 + Math.sin(a) * r1);
    ctx.lineTo(Math.cos(a) * r2, -24 + Math.sin(a) * r2);
    ctx.stroke();
  }

  // Prominent 8-point Star of the East at apex
  drawEightPointStar(ctx, 0, -28, 22, 6.2, darkBronze, midBronze);

  // Three interlocking royal arches / crowns beneath the star
  const drawMiniCrown = (ox, oy, w, h, lineW, fillAlpha) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.strokeStyle = darkBronze;
    ctx.lineWidth = lineW;
    ctx.fillStyle = fillAlpha;
    ctx.beginPath();
    ctx.moveTo(-w * 0.44, h * 0.45);
    ctx.lineTo(-w * 0.56, -h * 0.25);
    ctx.lineTo(-w * 0.22, h * 0.05);
    ctx.lineTo(0, -h * 0.56);
    ctx.lineTo(w * 0.22, h * 0.05);
    ctx.lineTo(w * 0.56, -h * 0.25);
    ctx.lineTo(w * 0.44, h * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Base band
    ctx.beginPath();
    ctx.moveTo(-w * 0.44, h * 0.26);
    ctx.lineTo(w * 0.44, h * 0.26);
    ctx.stroke();

    // Spire pearls
    ctx.fillStyle = darkBronze;
    for (const [px, py, pr] of [[-w * 0.56, -h * 0.30, 2.3], [0, -h * 0.62, 3.0], [w * 0.56, -h * 0.30, 2.3]]) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  };

  // Three interlocking pointed arches behind the crowns
  ctx.strokeStyle = midBronze;
  ctx.lineWidth = 2.0;
  for (const ax of [-24, 0, 24]) {
    ctx.beginPath();
    ctx.moveTo(ax - 18, 42);
    ctx.quadraticCurveTo(ax - 18, 4, ax, -4);
    ctx.quadraticCurveTo(ax + 18, 4, ax + 18, 42);
    ctx.stroke();
  }

  // Left & right tilted royal crowns flanking the sovereign center crown
  ctx.save();
  ctx.translate(-32, 20);
  ctx.rotate(-0.22);
  drawMiniCrown(0, 0, 30, 24, 2.2, 'rgba(92, 48, 8, 0.16)');
  ctx.restore();

  ctx.save();
  ctx.translate(32, 20);
  ctx.rotate(0.22);
  drawMiniCrown(0, 0, 30, 24, 2.2, 'rgba(92, 48, 8, 0.16)');
  ctx.restore();

  // Center hero royal crown slightly higher & overlapping
  drawMiniCrown(0, 14, 40, 30, 2.8, 'rgba(255, 240, 190, 0.42)');

  // Curved heraldic ribbon cartouche reading "SS. MM." beneath the 3 crowns
  ctx.fillStyle = 'rgba(54, 24, 4, 0.14)';
  ctx.strokeStyle = darkBronze;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-46, 36);
  ctx.quadraticCurveTo(0, 44, 46, 36);
  ctx.lineTo(42, 56);
  ctx.quadraticCurveTo(0, 64, -42, 56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = darkBronze;
  ctx.font = `700 17px ${FONT_SERIF}`;
  drawTrackedText(ctx, 'SS. MM.', 0, 49, 2.6);

  // Subtle symmetrical decorative bottom laurel curve & center star below the SS. MM. ribbon
  ctx.strokeStyle = midBronze;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-36, 62);
  ctx.quadraticCurveTo(0, 72, 36, 62);
  ctx.stroke();

  // Tiny center accent jewel below the banner
  drawFourPointStar(ctx, 0, 67, 4.6, darkBronze);

  ctx.restore();
}

/**
 * Draws a symmetrical golden laurel wreath & beaded medallion frame around a King emblem.
 */
function drawLaurelMedallion(ctx, cx, cy, r, goldDark, goldMid, goldLight, starColor) {
  ctx.save();
  ctx.translate(cx, cy);

  // Subtle recessed metallic wash behind emblem
  const wash = ctx.createRadialGradient(0, -r * 0.18, r * 0.08, 0, 0, r * 1.02);
  wash.addColorStop(0.0, 'rgba(255, 248, 222, 0.44)');
  wash.addColorStop(0.55, 'rgba(235, 200, 118, 0.16)');
  wash.addColorStop(1.0, 'rgba(155, 108, 20, 0.03)');
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.94, 0, TWO_PI);
  ctx.fill();

  // Inner fine ring + beaded pearl circle
  ctx.strokeStyle = goldMid;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, TWO_PI);
  ctx.stroke();

  ctx.fillStyle = goldMid;
  const beadCount = 44;
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * TWO_PI;
    // Leave tiny breathing gap right at bottom tie & top star
    if (Math.abs(Math.sin(a)) > 0.97) continue;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, 1.35, 0, TWO_PI);
    ctx.fill();
  }

  // Symmetrical laurel branches on left and right sides
  const leafPairs = 9;
  for (const side of [-1, 1]) {
    // Stem arc
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.02, side > 0 ? Math.PI * 0.40 : Math.PI * 0.60, side > 0 ? -Math.PI * 0.36 : Math.PI * 1.36, side > 0);
    ctx.stroke();

    for (let i = 0; i < leafPairs; i++) {
      const frac = i / (leafPairs - 1);
      const angle = side > 0
        ? lerp(Math.PI * 0.36, -Math.PI * 0.32, frac)
        : lerp(Math.PI * 0.64, Math.PI * 1.32, frac);
      const lx = Math.cos(angle) * r * 1.02;
      const ly = Math.sin(angle) * r * 1.02;
      const leafSize = lerp(12.5, 8.2, Math.abs(frac - 0.38));

      for (const tilt of [-0.52, 0.52]) {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(angle - Math.PI / 2 + (side > 0 ? tilt : -tilt));
        const lg = ctx.createLinearGradient(-leafSize, 0, leafSize, 0);
        lg.addColorStop(0.0, goldDark);
        lg.addColorStop(0.55, goldLight);
        lg.addColorStop(1.0, goldMid);
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(leafSize * 0.55, -leafSize * 0.42, leafSize, 0);
        ctx.quadraticCurveTo(leafSize * 0.55, leafSize * 0.42, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(110, 72, 10, 0.38)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Bottom ribbon bow knot uniting the laurel branches
  ctx.strokeStyle = goldDark;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-18, r * 1.01);
  ctx.quadraticCurveTo(-8, r * 0.94, 0, r * 1.02);
  ctx.quadraticCurveTo(8, r * 0.94, 18, r * 1.01);
  ctx.stroke();
  drawFourPointStar(ctx, 0, r * 1.02, 5.5, starColor);

  // Tiny crown stars accenting the upper arc
  drawFourPointStar(ctx, -r * 0.48, -r * 0.92, 5.0, starColor);
  drawFourPointStar(ctx, r * 0.48, -r * 0.92, 5.0, starColor);
  drawEightPointStar(ctx, 0, -r * 1.02, 9.0, 2.8, goldDark, goldLight);

  ctx.restore();
}

/**
 * Draws crisp vector icon representing a 3D flip arrow (two curved arcs + arrowheads).
 */
function drawFlipArrowIcon(ctx, cx, cy, r, strokeColor) {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = Math.max(4, r * 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Top curved arc (left -> right)
  const startTop = Math.PI * 1.16;
  const endTop = Math.PI * 1.88;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.68, startTop, endTop, false);
  ctx.stroke();

  // Arrowhead at endTop
  const tx = cx + Math.cos(endTop) * r * 0.68;
  const ty = cy + Math.sin(endTop) * r * 0.68;
  const angTop = endTop + Math.PI / 2;
  drawArrowHead(ctx, tx, ty, angTop, r * 0.28);

  // Bottom curved arc (right -> left)
  const startBot = Math.PI * 0.16;
  const endBot = Math.PI * 0.88;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.68, startBot, endBot, false);
  ctx.stroke();

  // Arrowhead at endBot
  const bx = cx + Math.cos(endBot) * r * 0.68;
  const by = cy + Math.sin(endBot) * r * 0.68;
  const angBot = endBot + Math.PI / 2;
  drawArrowHead(ctx, bx, by, angBot, r * 0.28);

  ctx.restore();
}

function drawArrowHead(ctx, x, y, angle, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(size * 0.55, 0);
  ctx.lineTo(-size * 0.55, -size * 0.48);
  ctx.lineTo(-size * 0.30, 0);
  ctx.lineTo(-size * 0.55, size * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a museum-grade heraldic King emblem inside a golden laurel wreath medallion ring:
 *  - Melchor: Ornate 5-spire fleur-de-lis Royal Crown with jewels perched above a banded Treasure Chest + radiant rays & Star of the East
 *  - Gaspar: Ornate multi-tiered Royal Censer / Thurible (pedestal foot, scalloped dome, pierced arches, chains, curling incense smoke rising into an 8-point Star of the East)
 */
function drawKingEmblem(ctx, cx, cy, scale, king, primaryColor, accentColor, showCrest = true) {
  const isMelchor = String(king || '').toLowerCase() === 'melchor';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const goldDark = '#754c08';
  const goldMid = '#b8821c';
  const goldBright = '#f2d06b';
  const goldCream = '#fff1be';

  const makeGoldGrad = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0.0, goldDark);
    g.addColorStop(0.32, goldMid);
    g.addColorStop(0.55, goldBright);
    g.addColorStop(0.76, goldCream);
    g.addColorStop(1.0, goldDark);
    return g;
  };

  // Golden laurel wreath medallion frame
  drawLaurelMedallion(ctx, 0, 0, 74, goldDark, primaryColor || goldMid, goldBright, goldMid);

  if (isMelchor) {
    // --- MELCHOR: Radiant Star of the East + 5-spire Fleur-de-lis Crown + Banded Treasure Chest ---
    // Radiant golden rays behind the crown
    ctx.save();
    ctx.strokeStyle = 'rgba(205, 152, 42, 0.42)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 11; i++) {
      const a = lerp(-Math.PI * 0.92, -Math.PI * 0.08, i / 10);
      const r1 = 22;
      const r2 = i % 2 === 0 ? 52 : 38;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, -18 + Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, -18 + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();

    // 8-point Star of the East crowning the apex
    drawEightPointStar(ctx, 0, -49, 13.5, 4.0, goldDark, goldBright);

    // Subtle deep royal crimson velvet cap inside crown arches
    ctx.fillStyle = 'rgba(130, 18, 38, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-26, -12);
    ctx.quadraticCurveTo(-24, -30, 0, -34);
    ctx.quadraticCurveTo(24, -30, 26, -12);
    ctx.closePath();
    ctx.fill();

    // 5-spire Fleur-de-lis Royal Crown body
    const crownGrad = makeGoldGrad(-34, -40, 34, -6);
    ctx.fillStyle = crownGrad;
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-28, -9);
    ctx.lineTo(-34, -30);
    ctx.lineTo(-22, -20);
    ctx.lineTo(-15, -35);
    ctx.lineTo(-8, -22);
    ctx.lineTo(0, -40);
    ctx.lineTo(8, -22);
    ctx.lineTo(15, -35);
    ctx.lineTo(22, -20);
    ctx.lineTo(34, -30);
    ctx.lineTo(28, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crown curved band
    ctx.fillStyle = makeGoldGrad(-29, -15, 29, -7);
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-29, -15, 58, 9.5, 3) : ctx.rect(-29, -15, 58, 9.5);
    ctx.fill();
    ctx.stroke();

    // Tiny fleur-de-lis tips & faceted jewels
    const spireTips = [[-34, -33, 2.7], [-15, -38, 2.8], [0, -43, 3.6], [15, -38, 2.8], [34, -33, 2.7]];
    for (const [jx, jy, jr] of spireTips) {
      ctx.fillStyle = goldCream;
      ctx.strokeStyle = goldDark;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(jx, jy, jr, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
    }

    // Band faceted jewels (ruby, sapphire, emerald)
    const jewels = [[-17, -10.2, '#b81d38'], [0, -10.2, '#1e69b8'], [17, -10.2, '#1b8a5a']];
    for (const [jx, jy, col] of jewels) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(jx, jy - 3.0);
      ctx.lineTo(jx + 3.2, jy);
      ctx.lineTo(jx, jy + 3.0);
      ctx.lineTo(jx - 3.2, jy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = goldCream;
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }

    // --- Banded Royal Treasure Chest below crown ---
    const chestGrad = makeGoldGrad(-32, 0, 32, 42);
    // Arched lid
    ctx.fillStyle = 'rgba(88, 52, 16, 0.88)';
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-31, 15);
    ctx.quadraticCurveTo(-30, 1, -15, 1);
    ctx.lineTo(15, 1);
    ctx.quadraticCurveTo(30, 1, 31, 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lid bevel sheen
    ctx.strokeStyle = goldBright;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-25, 12);
    ctx.quadraticCurveTo(-22, 4.5, -13, 4.5);
    ctx.lineTo(13, 4.5);
    ctx.quadraticCurveTo(22, 4.5, 25, 12);
    ctx.stroke();

    // Chest body
    ctx.fillStyle = 'rgba(66, 36, 10, 0.92)';
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.rect(-31, 15, 62, 27);
    ctx.fill();
    ctx.stroke();

    // Horizontal lid seam & base molding
    ctx.fillStyle = chestGrad;
    ctx.fillRect(-32, 14, 64, 4.5);
    ctx.fillRect(-33, 39, 66, 4.2);
    ctx.strokeRect(-32, 14, 64, 4.5);

    // Vertical riveted golden straps
    for (const sx of [-16.5, 16.5]) {
      ctx.fillStyle = chestGrad;
      ctx.fillRect(sx - 3.6, 1, 7.2, 41);
      ctx.strokeStyle = goldDark;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(sx - 3.6, 1, 7.2, 41);

      // Tiny gold rivets
      ctx.fillStyle = goldCream;
      for (const ry of [6, 11.5, 22, 31, 36]) {
        ctx.beginPath();
        ctx.arc(sx, ry, 1.05, 0, TWO_PI);
        ctx.fill();
      }
    }

    // Ornate diamond escutcheon clasp & keyhole
    ctx.fillStyle = makeGoldGrad(-9, 10, 9, 28);
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 8.5);
    ctx.lineTo(9.5, 18.5);
    ctx.lineTo(0, 28.5);
    ctx.lineTo(-9.5, 18.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2d1604';
    ctx.beginPath();
    ctx.arc(0, 17, 2.1, 0, TWO_PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-1.1, 18);
    ctx.lineTo(1.1, 18);
    ctx.lineTo(1.7, 22.8);
    ctx.lineTo(-1.7, 22.8);
    ctx.closePath();
    ctx.fill();

    // Subtle glints flanking chest
    drawFourPointStar(ctx, -40, 22, 5.2, goldMid);
    drawFourPointStar(ctx, 40, 22, 5.2, goldMid);

    if (showCrest) {
      ctx.font = `700 13px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = goldDark;
      drawTrackedText(ctx, 'M · ORO', 0, 56, 2.4);
    }
  } else {
    // --- GASPAR: Multi-tiered Royal Censer / Thurible with chains, curling incense smoke & 8-pt Star ---
    // Top 8-point Star of the East
    drawEightPointStar(ctx, 0, -49, 13.0, 3.8, goldDark, goldBright);

    // Graceful curling incense smoke ribbons rising from pierced dome to the star
    const smokeDefs = [
      { pts: [[-10, -4], [-22, -16], [-4, -27], [-14, -40]], w: 2.3, a: 0.56 },
      { pts: [[0, -6], [10, -18], [-8, -29], [2, -41]], w: 2.8, a: 0.68 },
      { pts: [[10, -4], [22, -15], [4, -26], [13, -39]], w: 2.2, a: 0.52 },
    ];
    for (const sm of smokeDefs) {
      ctx.save();
      ctx.strokeStyle = `rgba(196, 152, 62, ${sm.a})`;
      ctx.lineWidth = sm.w;
      ctx.beginPath();
      ctx.moveTo(sm.pts[0][0], sm.pts[0][1]);
      ctx.bezierCurveTo(sm.pts[1][0], sm.pts[1][1], sm.pts[2][0], sm.pts[2][1], sm.pts[3][0], sm.pts[3][1]);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 250, 232, ${sm.a * 0.72})`;
      ctx.lineWidth = sm.w * 0.45;
      ctx.stroke();
      ctx.restore();
    }

    // Hanging crown ring + 3 delicate golden chains down to censer rim lugs
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -34, 4.2, 0, TWO_PI);
    ctx.stroke();

    const chainColor = goldMid;
    const drawChain = (x1, y1, cx1, cy1, x2, y2) => {
      ctx.save();
      ctx.strokeStyle = chainColor;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([2.8, 2.2]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx1, cy1, x2, y2);
      ctx.stroke();
      ctx.restore();
    };
    drawChain(-2, -30, -24, -14, -31, 10);
    drawChain(2, -30, 24, -14, 31, 10);
    drawChain(0, -30, 0, -18, 0, -13);

    // Finial spire atop dome lid
    ctx.fillStyle = makeGoldGrad(-4, -16, 4, -5);
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, -11.5, 3.6, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();

    // Scalloped pierced dome lid
    ctx.fillStyle = makeGoldGrad(-28, -9, 28, 10);
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-27, 9);
    ctx.bezierCurveTo(-26, -3, -13, -10, 0, -10);
    ctx.bezierCurveTo(13, -10, 26, -3, 27, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pierced gothic arches on the dome revealing warm glowing embers inside
    for (const ax of [-13, 0, 13]) {
      ctx.fillStyle = 'rgba(145, 58, 18, 0.72)';
      ctx.beginPath();
      ctx.moveTo(ax - 3.6, 5.5);
      ctx.quadraticCurveTo(ax - 3.6, -2.2, ax, -3.5);
      ctx.quadraticCurveTo(ax + 3.6, -2.2, ax + 3.6, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = goldCream;
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }

    // Ornate beaded rim collar separating dome and bowl
    ctx.fillStyle = makeGoldGrad(-32, 8, 32, 14);
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.rect(-31, 8, 62, 5.5);
    ctx.fill();
    ctx.stroke();

    for (let bx = -26; bx <= 26; bx += 6.5) {
      ctx.fillStyle = goldCream;
      ctx.beginPath();
      ctx.arc(bx, 10.7, 1.3, 0, TWO_PI);
      ctx.fill();
    }

    // Side lug rings for hanging chains
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(-32.5, 11, 4.0, Math.PI * 0.45, Math.PI * 1.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(32.5, 11, 4.0, -Math.PI * 0.55, Math.PI * 0.55);
    ctx.stroke();

    // Fluted royal basin bowl
    ctx.fillStyle = makeGoldGrad(-29, 13, 29, 34);
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-29, 13.5);
    ctx.bezierCurveTo(-27, 28, -14, 34, 0, 34);
    ctx.bezierCurveTo(14, 34, 27, 28, 29, 13.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Delicate vertical fluting ribs on bowl
    ctx.strokeStyle = 'rgba(117, 76, 8, 0.42)';
    ctx.lineWidth = 1.1;
    for (const rx of [-18, -9, 0, 9, 18]) {
      ctx.beginPath();
      ctx.moveTo(rx, 14.5);
      ctx.quadraticCurveTo(rx * 0.72, 27, rx * 0.25, 32.5);
      ctx.stroke();
    }

    // Turned chalice stem & decorative knop bead
    ctx.fillStyle = makeGoldGrad(-7, 34, 7, 41);
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(-5, 33.5, 10, 6);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 37, 4.4, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();

    // Curved pedestal base & claw feet
    ctx.fillStyle = makeGoldGrad(-20, 40, 20, 46);
    ctx.beginPath();
    ctx.moveTo(-19, 45.5);
    ctx.quadraticCurveTo(-12, 39.5, 0, 39.5);
    ctx.quadraticCurveTo(12, 39.5, 19, 45.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle feet scrolls
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-19, 45.5, 2.5, Math.PI * 0.2, Math.PI * 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(19, 45.5, 2.5, -Math.PI * 0.4, Math.PI * 0.8);
    ctx.stroke();

    if (showCrest) {
      ctx.font = `700 13px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = goldDark;
      drawTrackedText(ctx, 'G · INCIENSO', 0, 56, 2.0);
    }
  }

  ctx.restore();
}

// =========================================================================
// Procedural High-Resolution PBR Textures & Studio Environment Map
// =========================================================================

function createStudioEnvMap(renderer) {
  const c = createCanvas(512, 256);
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0.0, '#10244a');
  bg.addColorStop(0.35, '#1d325e');
  bg.addColorStop(0.55, '#181426');
  bg.addColorStop(0.78, '#2a1622');
  bg.addColorStop(1.0, '#0a0912');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  const topBox = ctx.createRadialGradient(210, 48, 8, 210, 48, 120);
  topBox.addColorStop(0, 'rgba(255, 244, 212, 1.0)');
  topBox.addColorStop(0.35, 'rgba(255, 216, 145, 0.72)');
  topBox.addColorStop(1, 'rgba(255, 200, 120, 0.0)');
  ctx.fillStyle = topBox;
  ctx.fillRect(0, 0, 512, 256);

  const rim = ctx.createRadialGradient(410, 96, 6, 410, 96, 115);
  rim.addColorStop(0, 'rgba(195, 236, 255, 1.0)');
  rim.addColorStop(0.4, 'rgba(105, 198, 255, 0.65)');
  rim.addColorStop(1, 'rgba(70, 150, 255, 0.0)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = 'rgba(255, 246, 224, 0.85)';
  ctx.fillRect(88, 28, 18, 110);
  ctx.fillStyle = 'rgba(165, 225, 255, 0.8)';
  ctx.fillRect(326, 36, 14, 98);
  ctx.fillStyle = 'rgba(255, 218, 152, 0.55)';
  ctx.fillRect(18, 118, 476, 10);

  const bounce = ctx.createRadialGradient(256, 220, 10, 256, 220, 160);
  bounce.addColorStop(0, 'rgba(245, 188, 105, 0.36)');
  bounce.addColorStop(1, 'rgba(120, 60, 40, 0.0)');
  ctx.fillStyle = bounce;
  ctx.fillRect(0, 0, 512, 256);

  const equirect = new THREE.CanvasTexture(c);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const target = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();
  return target;
}

function createSoftGlowTexture() {
  const c = createCanvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,244,210,0.85)');
  g.addColorStop(0.65, 'rgba(255,210,120,0.22)');
  g.addColorStop(1.0, 'rgba(255,200,100,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSparkTexture() {
  const c = createCanvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 28);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  drawFourPointStar(ctx, 32, 32, 30, 'rgba(255,255,255,0.95)');

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture() {
  const c = createCanvas(256, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 120);
  g.addColorStop(0.0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.45, 'rgba(4,6,18,0.34)');
  g.addColorStop(0.8, 'rgba(4,6,18,0.08)');
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function createRoyalPaperTextures(variant = 'g') {
  const theme = getVariantTheme(variant);
  const size = 512;
  const col = createCanvas(size, size);
  const cctx = col.getContext('2d');
  const bmp = createCanvas(size, size);
  const bctx = bmp.getContext('2d');

  cctx.fillStyle = theme.paperBase;
  cctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    cctx.fillStyle = y % 8 === 0 ? theme.paperLight : theme.paperDark;
    cctx.fillRect(0, y, size, 1);
    bctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.09)';
    bctx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 4) {
    cctx.fillStyle = x % 8 === 0 ? theme.paperLight : theme.paperDark;
    cctx.fillRect(x, 0, 1, size);
    bctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    bctx.fillRect(x, 0, 1, size);
  }

  cctx.strokeStyle = theme.paperStroke;
  cctx.lineWidth = variant === 'g' ? 1 : 1.2;
  bctx.strokeStyle = 'rgba(210, 210, 210, 0.16)';
  bctx.lineWidth = 1.2;
  const step = 64;
  for (let y = -step; y <= size + step; y += step) {
    for (let x = -step; x <= size + step; x += step) {
      cctx.beginPath();
      cctx.moveTo(x, y - 22);
      cctx.lineTo(x + 22, y);
      cctx.lineTo(x, y + 22);
      cctx.lineTo(x - 22, y);
      cctx.closePath();
      cctx.stroke();

      cctx.fillStyle = theme.paperDot;
      cctx.beginPath();
      cctx.arc(x, y, 2.2, 0, TWO_PI);
      cctx.fill();

      bctx.beginPath();
      bctx.moveTo(x, y - 22);
      bctx.lineTo(x + 22, y);
      bctx.lineTo(x, y + 22);
      bctx.lineTo(x - 22, y);
      bctx.closePath();
      bctx.stroke();
    }
  }

  for (let i = 0; i < 1800; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const v = Math.random();
    bctx.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    bctx.fillRect(px, py, 2, 2);
  }

  const map = new THREE.CanvasTexture(col);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  map.repeat.set(variant === 'ga' ? 0.65 : 0.48, variant === 'ga' ? 0.65 : 0.48);
  const bumpMap = new THREE.CanvasTexture(bmp);
  bumpMap.wrapS = bumpMap.wrapT = THREE.MirroredRepeatWrapping;
  bumpMap.repeat.set(variant === 'ga' ? 0.65 : 0.48, variant === 'ga' ? 0.65 : 0.48);
  return { map, bumpMap };
}

function createGoldRibbonTexture(variant = 'g') {
  const theme = getVariantTheme(variant);
  const c = createCanvas(256, 256);
  const ctx = c.getContext('2d');

  const [s0, s1, s2, s3, s4] = theme.ribbonStops;
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0.0, s0);
  g.addColorStop(0.18, s1);
  g.addColorStop(0.45, s2);
  g.addColorStop(0.75, s3);
  g.addColorStop(1.0, s4);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,252,245,0.12)' : 'rgba(60,40,30,0.07)';
    ctx.fillRect(0, y, 256, 1);
  }

  ctx.fillStyle = theme.ribbonEdge;
  ctx.fillRect(10, 0, 4, 256);
  ctx.fillRect(242, 0, 4, 256);
  ctx.strokeStyle = theme.ribbonStitch;
  ctx.setLineDash([7, 5]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.lineTo(19, 256);
  ctx.moveTo(237, 0);
  ctx.lineTo(237, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createBrushedGoldBumpTexture() {
  const c = createCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = 112 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function paintGiftTagCanvas(canvas, profile, variant = 'g') {
  const theme = getVariantTheme(variant);
  const ctx = canvas.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 512, 300);
  bg.addColorStop(0, '#fffaf0');
  bg.addColorStop(0.5, variant === 's' ? '#f1f5fa' : '#f6ecda');
  bg.addColorStop(1, variant === 's' ? '#dde6f2' : '#eadbc0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 300);

  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(155,140,120,0.05)' : 'rgba(255,255,255,0.16)';
    ctx.fillRect(((i * 97) % 512), ((i * 131) % 300), 3, 1);
  }

  ctx.strokeStyle = theme.tagBorder;
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, 476, 264);
  ctx.strokeStyle = theme.tagBorderSoft;
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 452, 240);

  ctx.fillStyle = theme.tagBorder;
  ctx.beginPath();
  ctx.arc(62, 150, 19, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = theme.tagEyeletBg;
  ctx.beginPath();
  ctx.arc(62, 150, 10, 0, TWO_PI);
  ctx.fill();

  // Crisp vector royal crown mark
  ctx.fillStyle = theme.tagCrown;
  ctx.beginPath();
  ctx.moveTo(254, 86);
  ctx.lineTo(240, 62);
  ctx.lineTo(256, 70);
  ctx.lineTo(274, 52);
  ctx.lineTo(292, 70);
  ctx.lineTo(308, 62);
  ctx.lineTo(294, 86);
  ctx.closePath();
  ctx.fill();

  const name = (profile?.fullName || profile?.name || 'Gabriel').toUpperCase();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.tagMeta;
  ctx.font = `700 22px ${FONT_BODY}`;
  drawTrackedText(ctx, 'PARA', 274, 118, 5);

  ctx.fillStyle = theme.tagTextDark;
  ctx.font = `700 58px ${FONT_DISPLAY}`;
  ctx.fillText(name, 274, 170, 340);

  ctx.strokeStyle = theme.tagBorderSoft;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(92, 210);
  ctx.lineTo(456, 210);
  ctx.stroke();

  ctx.fillStyle = theme.tagTextDark;
  ctx.font = `700 20px ${FONT_BODY}`;
  ctx.fillText('DE: SS. MM. LOS REYES MAGOS', 274, 240, 392);

  // Subtle royal ornament echoing Gabriel's 3-symbol padlock sequence right on the outer gift tag
  if (variant === 'g') {
    drawLockSymbol(ctx, 0, 214, 270, 11, '#b88628');
    drawLockSymbol(ctx, 1, 274, 270, 11, '#b88628');
    drawLockSymbol(ctx, 2, 334, 270, 11, '#b88628');
  }
}

// Shared crisp vector royal symbols for Gabriel's 3-padlock puzzle & wrapping clues (zero emojis!)
// 0 = Estrella de Oriente, 1 = Luna Creciente, 2 = Corona Real, 3 = Sol Radiante
function drawLockSymbol(ctx, symIdx, cx, cy, r, color = '#f6d478') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (symIdx === 0) {
    // 8-point Star of the East (4 long cardinal rays + 4 crisp diagonal rays)
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TWO_PI - Math.PI / 2;
      const rad = i % 4 === 0 ? r : (i % 2 === 0 ? r * 0.62 : r * 0.28);
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (symIdx === 1) {
    // Bold Crescent Moon (pure geometric two-arc path, no composite erasing!)
    const R = r * 0.90;
    const dx = r * 0.38;
    const dy = -r * 0.14;
    const rInner = r * 0.72;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0.28 * Math.PI, 1.62 * Math.PI, false);
    const x1 = Math.cos(1.62 * Math.PI) * R;
    const y1 = Math.sin(1.62 * Math.PI) * R;
    const x2 = Math.cos(0.28 * Math.PI) * R;
    const y2 = Math.sin(0.28 * Math.PI) * R;
    const a1 = Math.atan2(y1 - dy, x1 - dx);
    const a2 = Math.atan2(y2 - dy, x2 - dx);
    ctx.arc(dx, dy, Math.hypot(x1 - dx, y1 - dy), a1, a2, true);
    ctx.closePath();
    ctx.fill();
    // Tiny companion star dot inside the crescent curve
    ctx.beginPath();
    ctx.arc(r * 0.34, -r * 0.10, r * 0.14, 0, TWO_PI);
    ctx.fill();
  } else if (symIdx === 2) {
    // Royal 3-Peak Crown with base band and 3 pearl finials
    const w = r * 0.92;
    const h = r * 0.72;
    ctx.beginPath();
    ctx.moveTo(-w * 0.80, h * 0.52);
    ctx.lineTo(-w * 0.94, -h * 0.44);
    ctx.lineTo(-w * 0.42, h * 0.04);
    ctx.lineTo(0, -h * 0.76);
    ctx.lineTo(w * 0.42, h * 0.04);
    ctx.lineTo(w * 0.94, -h * 0.44);
    ctx.lineTo(w * 0.80, h * 0.52);
    ctx.closePath();
    ctx.fill();
    // Base bar
    ctx.fillRect(-w * 0.82, h * 0.64, w * 1.64, h * 0.24);
    // 3 crown pearls
    const pearls = [[-w * 0.94, -h * 0.56], [0, -h * 0.90], [w * 0.94, -h * 0.56]];
    for (const [px, py] of pearls) {
      ctx.beginPath();
      ctx.arc(px, py, r * 0.13, 0, TWO_PI);
      ctx.fill();
    }
  } else {
    // Radiant Sun (bold central disc + 8 sharp triangular rays)
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, TWO_PI);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TWO_PI;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-r * 0.13, -r * 0.54);
      ctx.lineTo(0, -r * 0.98);
      ctx.lineTo(r * 0.13, -r * 0.54);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

function createPadlockSymbolTexture(symIdx, unlocked = false) {
  const size = 256;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');

  // Deep midnight-sapphire enamel dial face (turns emerald-gold when unlocked!)
  const bg = ctx.createRadialGradient(128, 114, 16, 128, 128, 126);
  if (unlocked) {
    bg.addColorStop(0, '#145848');
    bg.addColorStop(0.65, '#0c3630');
    bg.addColorStop(1, '#071d1b');
  } else {
    bg.addColorStop(0, '#1a2c54');
    bg.addColorStop(0.68, '#0c1630');
    bg.addColorStop(1, '#060b18');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Double engraved gold ring
  ctx.strokeStyle = unlocked ? '#7ff5c8' : '#e6bc62';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = unlocked ? 'rgba(127,245,200,0.45)' : 'rgba(245,212,130,0.38)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(128, 128, 98, 0, TWO_PI);
  ctx.stroke();

  // Soft radial glow behind symbol
  const glow = ctx.createRadialGradient(128, 128, 8, 128, 128, 76);
  glow.addColorStop(0, unlocked ? 'rgba(140,255,210,0.34)' : 'rgba(255,222,126,0.28)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  drawLockSymbol(ctx, symIdx, 128, 128, 66, unlocked ? '#a4ffe0' : '#ffe28e');

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRomanPlaqueTexture(roman) {
  const c = createCanvas(160, 88);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 160, 88);
  g.addColorStop(0, '#131d36');
  g.addColorStop(0.5, '#1d2b4d');
  g.addColorStop(1, '#0e1629');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 160, 88);

  ctx.strokeStyle = '#f2ca6b';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 150, 78);

  ctx.fillStyle = '#ffe59c';
  ctx.font = `700 48px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(roman, 80, 47);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWrappingClueSealTexture(roman, symIdx) {
  const size = 512;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Subtle gilded royal wrapping foil frame stamped right onto the obsidian face
  ctx.save();
  ctx.translate(256, 256);

  // Soft translucent obsidian-gold medallion backing
  const bg = ctx.createRadialGradient(0, 0, 18, 0, 0, 206);
  bg.addColorStop(0, 'rgba(248, 206, 108, 0.20)');
  bg.addColorStop(0.68, 'rgba(18, 26, 48, 0.56)');
  bg.addColorStop(1, 'rgba(10, 16, 30, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, 206, 0, TWO_PI);
  ctx.fill();

  // Outer ornate gilded border ring
  ctx.strokeStyle = 'rgba(245, 208, 118, 0.92)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 186, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 208, 118, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, 168, 0, TWO_PI);
  ctx.stroke();
  ctx.setLineDash([]);

  // Corner diamond filigree marks at 4 cardinal points
  ctx.fillStyle = '#f8d77e';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TWO_PI;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, -196);
    ctx.lineTo(8, -186);
    ctx.lineTo(0, -176);
    ctx.lineTo(-8, -186);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Roman numeral badge at top of seal (I, II, III)
  ctx.fillStyle = '#ffe7a0';
  ctx.font = `700 62px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(roman, 0, -98);

  // Thin gold divider line
  ctx.strokeStyle = 'rgba(248, 215, 126, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-64, -56);
  ctx.lineTo(64, -56);
  ctx.stroke();

  // Large, unmistakable gilded target symbol
  drawLockSymbol(ctx, symIdx, 0, 44, 86, '#ffe596');

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTopLidGuideTexture() {
  const size = 512;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(256, 256);

  // Delicate royal Orient compass emblem pointing toward Right (I), Back (II), Left (III)
  ctx.strokeStyle = 'rgba(245, 208, 118, 0.52)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 126, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 208, 118, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, TWO_PI);
  ctx.stroke();

  // Center tiny 8-point Orient compass star
  drawLockSymbol(ctx, 0, 0, 0, 34, 'rgba(248, 218, 134, 0.72)');

  // 3 gilded directional arrows + Roman labels matching the 3 side faces:
  // Right (+X) = I, Top on canvas (-Z Back) = II, Left (-X) = III
  const dirs = [
    { label: 'I',   angle: 0 },
    { label: 'II',  angle: -Math.PI / 2 },
    { label: 'III', angle: Math.PI },
  ];
  ctx.fillStyle = '#f8d77e';
  ctx.strokeStyle = 'rgba(248, 215, 126, 0.75)';
  ctx.lineWidth = 3;
  ctx.font = `700 40px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const d of dirs) {
    const ux = Math.cos(d.angle);
    const uy = Math.sin(d.angle);
    // Arrow line outward from compass ring
    ctx.beginPath();
    ctx.moveTo(ux * 134, uy * 134);
    ctx.lineTo(ux * 178, uy * 178);
    ctx.stroke();
    // Arrowhead
    ctx.save();
    ctx.translate(ux * 184, uy * 184);
    ctx.rotate(d.angle);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Roman numeral inside the ring near that edge
    ctx.fillText(d.label, ux * 74, uy * 74);
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAmethystTexture() {
  const size = 512;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0.0, '#2a0c42');
  g.addColorStop(0.28, '#461a68');
  g.addColorStop(0.55, '#682a8e');
  g.addColorStop(0.76, '#431660');
  g.addColorStop(1.0, '#220936');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-0.55);
  const sheen = ctx.createLinearGradient(-210, 0, 210, 0);
  sheen.addColorStop(0.0, 'rgba(244,194,173,0)');
  sheen.addColorStop(0.38, 'rgba(220,164,255,0.22)');
  sheen.addColorStop(0.50, 'rgba(255,226,214,0.34)');
  sheen.addColorStop(0.65, 'rgba(195,120,255,0.16)');
  sheen.addColorStop(1.0, 'rgba(244,194,173,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-260, -size, 520, size * 2);
  ctx.restore();

  // Subtle pearlescent faceted sheen patches
  for (let i = 0; i < 18; i++) {
    const cx = ((i * 127 + 31) % size);
    const cy = ((i * 179 + 67) % size);
    const r = 46 + (i % 5) * 18;
    const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    rg.addColorStop(0, i % 2 === 0 ? 'rgba(255,214,200,0.16)' : 'rgba(182,110,255,0.18)');
    rg.addColorStop(1, 'rgba(40,12,64,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, size, size);
  }

  // Fine starlight dust flecks
  for (let i = 0; i < 72; i++) {
    const x = (i * 89 + 23) % size;
    const y = (i * 149 + 41) % size;
    const r = 0.7 + (i % 3) * 0.55;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,224,208,0.52)' : 'rgba(224,185,255,0.38)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(232, 180, 160, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, size - 40, size - 40);
  ctx.strokeStyle = 'rgba(224, 178, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, size - 64, size - 64);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGraphiteVaultTexture() {
  const size = 512;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0.0, '#141a26');
  g.addColorStop(0.30, '#222b3d');
  g.addColorStop(0.55, '#2b354b');
  g.addColorStop(0.80, '#1b2230');
  g.addColorStop(1.0, '#10151f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Horizontal brushed titanium grain
  for (let y = 0; y < size; y += 2) {
    const shade = (y * 17) % 13;
    ctx.fillStyle = shade > 6 ? 'rgba(210,226,255,0.045)' : 'rgba(5,8,14,0.08)';
    ctx.fillRect(0, y, size, 1);
  }

  // Subtle recessed machined inner plate frame
  ctx.strokeStyle = 'rgba(217, 168, 78, 0.42)';
  ctx.lineWidth = 5;
  ctx.strokeRect(26, 26, size - 52, size - 52);
  ctx.strokeStyle = 'rgba(130, 158, 198, 0.24)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, size - 84, size - 84);

  // Subtle corner vault rivets
  const rivets = [
    [60, 60], [size - 60, 60], [60, size - 60], [size - 60, size - 60],
    [size * 0.5, 60], [size * 0.5, size - 60],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = '#0c1018';
    ctx.beginPath();
    ctx.arc(rx + 1, ry + 1, 7, 0, TWO_PI);
    ctx.fill();
    const rg = ctx.createRadialGradient(rx - 2, ry - 2, 1, rx, ry, 7);
    rg.addColorStop(0, '#f2ca78');
    rg.addColorStop(0.65, '#c48f38');
    rg.addColorStop(1, '#5e4114');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(rx, ry, 6.2, 0, TWO_PI);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRingGlowTexture() {
  const size = 128;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255,255,255,0)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.68, 'rgba(255,244,210,0.48)');
  g.addColorStop(1.0, 'rgba(255,220,140,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMirroredObsidianTexture() {
  const size = 512;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0.0, '#071225');
  g.addColorStop(0.28, '#102849');
  g.addColorStop(0.52, '#22598a');
  g.addColorStop(0.68, '#5eb7eb');
  g.addColorStop(0.80, '#143154');
  g.addColorStop(1.0, '#050b16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-0.62);
  const sheen1 = ctx.createLinearGradient(-220, 0, 220, 0);
  sheen1.addColorStop(0.0, 'rgba(160,224,255,0)');
  sheen1.addColorStop(0.35, 'rgba(180,232,255,0.22)');
  sheen1.addColorStop(0.5, 'rgba(255,255,255,0.42)');
  sheen1.addColorStop(0.65, 'rgba(120,198,255,0.18)');
  sheen1.addColorStop(1.0, 'rgba(120,198,255,0)');
  ctx.fillStyle = sheen1;
  ctx.fillRect(-260, -size, 520, size * 2);
  ctx.restore();

  for (let i = 0; i < 16; i++) {
    const cx = ((i * 137 + 41) % size);
    const cy = ((i * 199 + 73) % size);
    const rx = 56 + (i % 5) * 20;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    cg.addColorStop(0, i % 3 === 0 ? 'rgba(205,238,255,0.18)' : 'rgba(98,178,238,0.12)');
    cg.addColorStop(1, 'rgba(10,20,40,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, size, size);
  }

  for (let i = 0; i < 84; i++) {
    const x = (i * 97 + 19) % size;
    const y = (i * 163 + 53) % size;
    const r = (i % 3) * 0.65 + 0.6;
    ctx.fillStyle = `rgba(230,248,255,${0.30 + (i % 5) * 0.1})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255, 224, 146, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, size - 40, size - 40);
  ctx.strokeStyle = 'rgba(175, 228, 255, 0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, size - 60, size - 60);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEdgeTapeTexture() {
  const c = createCanvas(256, 512);
  const ctx = c.getContext('2d');

  // Rich jewel-like obsidian-sapphire & burnished gold security tape (resists ACES blowout!)
  const base = ctx.createLinearGradient(0, 0, 256, 0);
  base.addColorStop(0.0, '#c8922d');
  base.addColorStop(0.08, '#f0c96a');
  base.addColorStop(0.14, '#2aa8dc');
  base.addColorStop(0.22, '#072240');
  base.addColorStop(0.50, '#0f4c7d');
  base.addColorStop(0.78, '#072240');
  base.addColorStop(0.86, '#2aa8dc');
  base.addColorStop(0.92, '#f0c96a');
  base.addColorStop(1.0, '#c8922d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 512);

  // Fine holographic diagonal chevron weave
  ctx.strokeStyle = 'rgba(128, 224, 255, 0.28)';
  ctx.lineWidth = 3.5;
  for (let y = -256; y < 768; y += 30) {
    ctx.beginPath();
    ctx.moveTo(22, y);
    ctx.lineTo(128, y + 46);
    ctx.lineTo(234, y);
    ctx.stroke();
  }

  // Crisp metallic gold edge rails with dark inner bevel line
  ctx.fillStyle = '#e6b852';
  ctx.fillRect(8, 0, 12, 512);
  ctx.fillRect(236, 0, 12, 512);
  ctx.fillStyle = 'rgba(8, 26, 48, 0.65)';
  ctx.fillRect(20, 0, 4, 512);
  ctx.fillRect(232, 0, 4, 512);

  // Refined glowing cyan-gold center filament (saturated, not pure white)
  const core = ctx.createLinearGradient(104, 0, 152, 0);
  core.addColorStop(0.0, 'rgba(64, 200, 255, 0)');
  core.addColorStop(0.40, 'rgba(116, 224, 255, 0.85)');
  core.addColorStop(0.50, 'rgba(255, 228, 150, 0.88)');
  core.addColorStop(0.60, 'rgba(116, 224, 255, 0.85)');
  core.addColorStop(1.0, 'rgba(64, 200, 255, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(104, 0, 48, 512);

  // Soft tapered cyan-gold glint near the 90-degree crease (y=0)
  const tip = ctx.createLinearGradient(0, 0, 0, 96);
  tip.addColorStop(0.0, 'rgba(186, 240, 255, 0.72)');
  tip.addColorStop(0.32, 'rgba(82, 204, 255, 0.34)');
  tip.addColorStop(1.0, 'rgba(82, 204, 255, 0)');
  ctx.fillStyle = tip;
  ctx.fillRect(0, 0, 256, 96);

  // Delicate gold diamond clasp ticks along center filament
  ctx.fillStyle = '#f5d27a';
  for (let y = 72; y < 480; y += 96) {
    ctx.beginPath();
    ctx.moveTo(128, y - 10);
    ctx.lineTo(138, y);
    ctx.lineTo(128, y + 10);
    ctx.lineTo(118, y);
    ctx.closePath();
    ctx.fill();
  }

  // Tapered soft fade & gold end-cap border at tail end (y=512)
  ctx.fillStyle = '#d9a43a';
  ctx.fillRect(0, 502, 256, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createTapeAuraTexture() {
  const w = 128;
  const h = 256;
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Smooth 2D Gaussian-feathered glow pill reaching EXACT alpha 0 at all 4 borders
  const img = ctx.createImageData(w, h);
  const data = img.data;
  for (let y = 0; y < h; y++) {
    const ny = (y / (h - 1)) * 2 - 1; // -1..1
    const fadeY = Math.pow(Math.max(0, 1 - ny * ny), 2.1);
    for (let x = 0; x < w; x++) {
      const nx = (x / (w - 1)) * 2 - 1; // -1..1
      const fadeX = Math.pow(Math.max(0, 1 - nx * nx), 2.4);
      const a = Math.round(fadeX * fadeY * 255);
      const idx = (y * w + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createIvoryPaperTextures() {
  const size = 512;
  const col = createCanvas(size, size);
  const cctx = col.getContext('2d');
  const bmp = createCanvas(size, size);
  const bctx = bmp.getContext('2d');

  cctx.fillStyle = '#f5ede0';
  cctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2800; i++) {
    const x = (i * 73 + 11) % size;
    const y = (i * 151 + 29) % size;
    const len = 1 + (i % 4);
    const light = i % 2 === 0;
    cctx.fillStyle = light ? 'rgba(255,255,255,0.18)' : 'rgba(182,155,112,0.05)';
    cctx.fillRect(x, y, len, 1);
    bctx.fillStyle = light ? 'rgba(205,205,205,0.16)' : 'rgba(85,85,85,0.16)';
    bctx.fillRect(x, y, len, 1);
  }

  const map = new THREE.CanvasTexture(col);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  map.repeat.set(0.42, 0.42);
  const bumpMap = new THREE.CanvasTexture(bmp);
  bumpMap.wrapS = bumpMap.wrapT = THREE.MirroredRepeatWrapping;
  bumpMap.repeat.set(0.42, 0.42);
  return { map, bumpMap };
}

function createGoldLiningTexture() {
  const size = 512;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#d9a438';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255,248,218,0.45)';
  ctx.lineWidth = 2.5;
  const step = 64;
  for (let y = -step; y <= size + step; y += step) {
    for (let x = -step; x <= size + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - 32);
      ctx.lineTo(x + 32, y);
      ctx.lineTo(x, y + 32);
      ctx.lineTo(x - 32, y);
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, TWO_PI);
      ctx.fillStyle = 'rgba(255,248,210,0.42)';
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
  return tex;
}

function createWaxSealTexture(initial) {
  const c = createCanvas(512, 512);
  const ctx = c.getContext('2d');

  const g = ctx.createRadialGradient(220, 195, 22, 256, 256, 248);
  g.addColorStop(0.0, '#d8364e');
  g.addColorStop(0.38, '#a8172c');
  g.addColorStop(0.75, '#72091b');
  g.addColorStop(1.0, '#44030e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(255, 165, 175, 0.35)';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(256, 256, 174, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(50, 0, 10, 0.55)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 152, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 214, 128, 0.45)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(256, 256, 146, 0, TWO_PI);
  ctx.stroke();

  const letter = (initial || 'G').toUpperCase().slice(0, 1);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 220px Georgia, "Times New Roman", serif';
  ctx.fillStyle = 'rgba(42, 0, 8, 0.65)';
  ctx.fillText(letter, 263, 276);

  ctx.fillStyle = 'rgba(255, 218, 155, 0.55)';
  ctx.fillText(letter, 252, 262);

  ctx.fillStyle = '#cf3648';
  ctx.fillText(letter, 256, 268);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================================
// High-Res 1024x640 Scratch Card Canvas Art (ZERO emojis, Outfit typography)
// =========================================================================

function paintFrontUnderCanvas(c) {
  // Decorative luxury obsidian + gilded SS. MM. reverse face (non-scratchable back of 3D card)
  const w = c.width;
  const h = c.height;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0.0, '#12152a');
  bg.addColorStop(0.5, '#1b1b34');
  bg.addColorStop(1.0, '#0c0f1f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, w * 0.46);
  glow.addColorStop(0.0, 'rgba(245, 196, 81, 0.20)');
  glow.addColorStop(0.6, 'rgba(212, 148, 34, 0.06)');
  glow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(245, 196, 81, 0.58)';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, w - 56, h - 56);
  ctx.strokeStyle = 'rgba(255, 232, 160, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  drawFiligreeCorner(ctx, 44, 44, 1, 1, 'rgba(255, 224, 136, 0.56)', 'rgba(255, 224, 136, 0.28)');
  drawFiligreeCorner(ctx, w - 44, 44, -1, 1, 'rgba(255, 224, 136, 0.56)', 'rgba(255, 224, 136, 0.28)');
  drawFiligreeCorner(ctx, 44, h - 44, 1, -1, 'rgba(255, 224, 136, 0.56)', 'rgba(255, 224, 136, 0.28)');
  drawFiligreeCorner(ctx, w - 44, h - 44, -1, -1, 'rgba(255, 224, 136, 0.56)', 'rgba(255, 224, 136, 0.28)');

  drawThreeKingsCrest(ctx, w * 0.5, h * 0.44, 1.75, '#FFE59B', 'rgba(245, 200, 91, 0.65)', 'rgba(255, 245, 200, 0.45)');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFE9A8';
  ctx.font = `600 26px ${FONT_DISPLAY}`;
  drawTrackedText(ctx, 'SS. MM. LOS REYES MAGOS DE ORIENTE', w * 0.5, h * 0.80, 5);
}

function paintBackUnderCanvas(c, profile) {
  const w = c.width;
  const h = c.height;
  const ctx = c.getContext('2d');
  const king = profile?.king || 'Gaspar';

  // Luminous cobalt-sky & celestial gold entre CIELOS backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0.0, '#09224b');
  bg.addColorStop(0.32, '#134d89');
  bg.addColorStop(0.68, '#3b9be0');
  bg.addColorStop(1.0, '#103566');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const sun = ctx.createRadialGradient(w * 0.5, h * 0.42, 16, w * 0.5, h * 0.42, w * 0.52);
  sun.addColorStop(0.0, 'rgba(255, 248, 220, 0.44)');
  sun.addColorStop(0.35, 'rgba(135, 206, 250, 0.28)');
  sun.addColorStop(1.0, 'rgba(10, 35, 80, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Soft painterly cloud horizon
  const clouds = [
    [w * 0.14, h * 0.88, 128],
    [w * 0.30, h * 0.94, 150],
    [w * 0.50, h * 0.92, 165],
    [w * 0.72, h * 0.94, 152],
    [w * 0.88, h * 0.88, 124],
  ];
  for (const [cx, cy, r] of clouds) {
    const cg = ctx.createRadialGradient(cx, cy - r * 0.15, 8, cx, cy, r);
    cg.addColorStop(0.0, 'rgba(255, 255, 255, 0.55)');
    cg.addColorStop(0.55, 'rgba(210, 238, 255, 0.24)');
    cg.addColorStop(1.0, 'rgba(210, 238, 255, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TWO_PI);
    ctx.fill();
  }

  // Twinkling geometric stars (NO emojis)
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 197 + 43) % (w - 80)) + 40;
    const sy = ((i * 113 + 31) % (h - 140)) + 36;
    if (i % 7 === 0) {
      drawFourPointStar(ctx, sx, sy, 6.5, 'rgba(255, 240, 185, 0.88)');
    } else {
      const sr = 1.4 + (i % 4) * 1.1;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 238, 175, 0.9)' : 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TWO_PI);
      ctx.fill();
    }
  }

  // Double gold & ice border
  ctx.strokeStyle = 'rgba(255, 230, 150, 0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, w - 56, h - 56);
  ctx.strokeStyle = 'rgba(220, 242, 255, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top luminous pill badge: LO ENCONTRASTE (flanked by drawn stars)
  const pillW = 460;
  const pillH = 58;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.strokeStyle = 'rgba(255, 232, 160, 0.78)';
  ctx.lineWidth = 2.5;
  drawRoundedRectPath(ctx, w * 0.5 - pillW / 2, h * 0.24 - pillH / 2, pillW, pillH, 29);
  ctx.fill();
  ctx.stroke();

  drawFourPointStar(ctx, w * 0.5 - 188, h * 0.24, 9, '#FFE9A6');
  drawFourPointStar(ctx, w * 0.5 + 188, h * 0.24, 9, '#FFE9A6');

  ctx.fillStyle = '#FFF7DA';
  ctx.font = `700 26px ${FONT_DISPLAY}`;
  drawTrackedText(ctx, 'REGALO DE ORIENTE', w * 0.5, h * 0.24 + 1, 5);

  // Center hero title: PAULO LONDRA
  ctx.font = `700 98px ${FONT_DISPLAY}`;
  ctx.fillStyle = 'rgba(8, 24, 58, 0.46)';
  ctx.fillText('PAULO LONDRA', w * 0.5, h * 0.505 + 5, w - 110);

  const tg = ctx.createLinearGradient(0, h * 0.37, 0, h * 0.63);
  tg.addColorStop(0.0, '#FFFFFF');
  tg.addColorStop(0.55, '#E3F4FF');
  tg.addColorStop(1.0, '#FFE496');
  ctx.fillStyle = tg;
  ctx.fillText('PAULO LONDRA', w * 0.5, h * 0.505, w - 110);

  // Gold divider accent
  ctx.strokeStyle = 'rgba(255, 230, 150, 0.78)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - 220, h * 0.64);
  ctx.lineTo(w * 0.5 + 220, h * 0.64);
  ctx.stroke();

  // Subtitle: entre CIELOS · MADRID
  ctx.fillStyle = '#FFE89E';
  ctx.font = `600 40px ${FONT_DISPLAY}`;
  drawTrackedText(ctx, 'entre CIELOS · MADRID', w * 0.5, h * 0.725, 3);

  // Discreet calligraphic signature of the King tucked cleanly at bottom
  drawCalligraphicSignature(ctx, w * 0.5, h * 0.87, king, {
    fontSize: 40,
    colorStart: '#FFF2C6',
    colorMid: '#FFE084',
    colorEnd: '#E8B84E',
    flourishColor: 'rgba(255, 232, 160, 0.58)',
    prefix: '— ',
    align: 'center',
    shadowColor: 'rgba(6, 20, 48, 0.52)',
    flourishWidth: 140,
  });
}

function paintScratchFoilCanvas(ctx, w, h, variant, profile) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, w, h);

  const king = profile?.king || 'Gaspar';

  if (variant === 'back') {
    // Shimmering silver-celeste / champagne holographic foil
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0.0, '#f3f7fc');
    g.addColorStop(0.24, '#c7e2f8');
    g.addColorStop(0.52, '#f5edd8');
    g.addColorStop(0.76, '#b7d9f6');
    g.addColorStop(1.0, '#dce8f6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle brushed horizontal sheen
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 6 === 0
        ? 'rgba(255,255,255,0.20)'
        : 'rgba(22,52,96,0.045)';
      ctx.fillRect(0, y, w, 1);
    }

    // Diagonal pearlescent highlight ribbon
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.44);
    const hg = ctx.createLinearGradient(-210, 0, 210, 0);
    hg.addColorStop(0.0, 'rgba(255,255,255,0)');
    hg.addColorStop(0.45, 'rgba(255,255,255,0.42)');
    hg.addColorStop(0.55, 'rgba(255,244,210,0.22)');
    hg.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(-210, -h, 420, h * 2);
    ctx.restore();

    // Micro metallic speckles
    for (let i = 0; i < 180; i++) {
      const sx = ((i * 89 + 13) % (w - 20)) + 10;
      const sy = ((i * 197 + 29) % (h - 20)) + 10;
      const sr = 1.0 + (i % 3) * 0.8;
      ctx.fillStyle = i % 2 === 0
        ? 'rgba(255,255,255,0.52)'
        : 'rgba(184,136,42,0.16)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TWO_PI);
      ctx.fill();
    }

    // Double ornamental border (champagne gold + refined navy hairline)
    ctx.strokeStyle = 'rgba(168, 122, 34, 0.64)';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, w - 56, h - 56);
    ctx.strokeStyle = 'rgba(16, 42, 84, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(42, 42, w - 84, h - 84);

    // Fine filigree corner flourishes in metallic bronze gold
    drawFiligreeCorner(ctx, 44, 44, 1, 1, '#a9771c', 'rgba(158, 108, 20, 0.42)');
    drawFiligreeCorner(ctx, w - 44, 44, -1, 1, '#a9771c', 'rgba(158, 108, 20, 0.42)');
    drawFiligreeCorner(ctx, 44, h - 44, 1, -1, '#a9771c', 'rgba(158, 108, 20, 0.42)');
    drawFiligreeCorner(ctx, w - 44, h - 44, -1, -1, '#a9771c', 'rgba(158, 108, 20, 0.42)');

    // Prominent museum-grade heraldic King emblem inside golden laurel wreath medallion
    drawKingEmblem(
      ctx,
      w * 0.5,
      h * 0.295,
      1.32,
      king,
      '#9e6c14',
      'rgba(168, 122, 34, 0.42)',
      true,
    );

    // Clean Outfit / Cormorant Garamond typography (no side label prefixes, no emojis)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#6f4e16';
    ctx.font = `600 24px ${FONT_DISPLAY}`;
    drawTrackedText(ctx, 'ENVIADO DESDE ORIENTE', w * 0.5, h * 0.59, 6.5);

    // Subtle ornamental gold hairline divider with tiny center star
    ctx.strokeStyle = 'rgba(158, 108, 20, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 165, h * 0.635);
    ctx.lineTo(w * 0.5 - 18, h * 0.635);
    ctx.moveTo(w * 0.5 + 18, h * 0.635);
    ctx.lineTo(w * 0.5 + 165, h * 0.635);
    ctx.stroke();
    drawFourPointStar(ctx, w * 0.5, h * 0.635, 6.2, '#a9771c');

    ctx.fillStyle = '#11294f';
    ctx.font = `600 72px ${FONT_SERIF}`;
    ctx.fillText('Otra oportunidad', w * 0.5, h * 0.725, w - 150);

    // Handwritten calligraphic King signature with delicate flourish underline
    drawCalligraphicSignature(ctx, w - 110, h * 0.865, king, {
      fontSize: 52,
      colorStart: '#6e4706',
      colorMid: '#b9821c',
      colorEnd: '#7b5008',
      flourishColor: 'rgba(158, 108, 20, 0.60)',
      prefix: '— ',
      align: 'right',
      shadowColor: 'rgba(255, 252, 238, 0.75)',
      flourishWidth: 165,
    });
  } else {
    // Rich brushed metallic royal gold foil (Front Face)
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0.0, '#c68a24');
    g.addColorStop(0.24, '#f7da82');
    g.addColorStop(0.46, '#fff2c2');
    g.addColorStop(0.70, '#e8b54a');
    g.addColorStop(0.90, '#c78c28');
    g.addColorStop(1.0, '#9e6814');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Brushed horizontal grain
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 6 === 0
        ? 'rgba(255,255,255,0.13)'
        : 'rgba(120,76,12,0.065)';
      ctx.fillRect(0, y, w, 1);
    }

    // Diagonal satin light sheen
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.46);
    const hg = ctx.createLinearGradient(-190, 0, 190, 0);
    hg.addColorStop(0.0, 'rgba(255,255,255,0)');
    hg.addColorStop(0.45, 'rgba(255,255,255,0.34)');
    hg.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    hg.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(-190, -h, 380, h * 2);
    ctx.restore();

    for (let i = 0; i < 190; i++) {
      const sx = ((i * 89 + 13) % (w - 20)) + 10;
      const sy = ((i * 197 + 29) % (h - 20)) + 10;
      const sr = 1.1 + (i % 3) * 0.85;
      ctx.fillStyle = i % 2 === 0
        ? 'rgba(255,255,255,0.44)'
        : 'rgba(84,48,8,0.14)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TWO_PI);
      ctx.fill();
    }

    // Refined double ornamental border
    ctx.strokeStyle = 'rgba(72, 34, 6, 0.50)';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, w - 56, h - 56);
    ctx.strokeStyle = 'rgba(72, 34, 6, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(42, 42, w - 84, h - 84);

    // Filigree corner flourishes in antique bronze
    drawFiligreeCorner(ctx, 44, 44, 1, 1, 'rgba(78, 38, 6, 0.72)', 'rgba(92, 48, 8, 0.36)');
    drawFiligreeCorner(ctx, w - 44, 44, -1, 1, 'rgba(78, 38, 6, 0.72)', 'rgba(92, 48, 8, 0.36)');
    drawFiligreeCorner(ctx, 44, h - 44, 1, -1, 'rgba(78, 38, 6, 0.72)', 'rgba(92, 48, 8, 0.36)');
    drawFiligreeCorner(ctx, w - 44, h - 44, -1, -1, 'rgba(78, 38, 6, 0.72)', 'rgba(92, 48, 8, 0.36)');

    // Refined Three Kings Star of the East heraldic crest (representing all Three Kings!)
    drawThreeKingsCrest(
      ctx,
      w * 0.5,
      h * 0.315,
      1.26,
      '#462104',
      'rgba(104, 58, 10, 0.62)',
      'rgba(255, 245, 200, 0.58)',
    );

    // Subtle thin pill framing the clean Outfit CTA
    ctx.fillStyle = 'rgba(58, 30, 8, 0.08)';
    ctx.strokeStyle = 'rgba(72, 34, 6, 0.45)';
    ctx.lineWidth = 3;
    drawRoundedRectPath(ctx, 180, h * 0.59, w - 360, 126, 63);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2d1404';
    ctx.font = `700 66px ${FONT_DISPLAY}`;
    drawTrackedText(ctx, 'RASCA AQUÍ', w * 0.5, h * 0.59 + 64, 8);
  }

  ctx.restore();
}

/**
 * Safely switches every unique material in a group to transparent and updates opacity.
 */
function createGroupFader(group, excludeSet = new Set()) {
  const mats = new Set();
  const collect = (obj) => {
    if (excludeSet.has(obj)) return;
    if (obj.isMesh || obj.isLine) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) {
        if (m && m.visible !== false) mats.add(m);
      }
    }
    if (obj.children) {
      for (const ch of obj.children) collect(ch);
    }
  };
  collect(group);
  let initialized = false;
  const baseOpacity = new Map();

  return {
    setOpacity(alpha) {
      const a = clamp(alpha, 0, 1);
      if (!initialized && a < 0.999) {
        initialized = true;
        for (const m of mats) {
          baseOpacity.set(m, m.opacity ?? 1);
          if (!m.transparent) {
            m.transparent = true;
            m.needsUpdate = true;
          }
        }
      }
      if (!initialized) return;
      for (const m of mats) {
        const base = baseOpacity.get(m) ?? 1;
        m.opacity = base * a;
        if (a < 0.85) m.depthWrite = false;
      }
    },
  };
}

// =========================================================================
// Main 3D Engine Factory (Seamless One-Shot Stage)
// =========================================================================

export function createGift3DEngine(containerEl) {
  if (!containerEl) {
    throw new Error('Container element is required for 3D engine');
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    throw new Error(`WebGL initialization failed: ${err?.message || err}`);
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.setAttribute('aria-label', 'Escena 3D interactiva del regalo');

  while (containerEl.firstChild) containerEl.removeChild(containerEl.firstChild);
  containerEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(0, 0.4, 7.6);
  camera.lookAt(0, 0, 0);

  const envTarget = createStudioEnvMap(renderer);
  scene.environment = envTarget.texture;

  const hemiLight = new THREE.HemisphereLight(0xdcefff, 0x2c1424, 0.96);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.38);
  keyLight.position.set(4.5, 6.2, 5.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7fd4ff, 1.55);
  rimLight.position.set(-4.8, 3.2, -3.5);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xffcf88, 0.72);
  fillLight.position.set(-2.5, -3.5, 4.0);
  scene.add(fillLight);

  const innerGlowLight = new THREE.PointLight(0xffd066, 0, 12, 1.6);
  innerGlowLight.position.set(0, 0.6, 0.3);
  scene.add(innerGlowLight);

  const glowTex = createSoftGlowTexture();
  const sparkTex = createSparkTexture();
  const shadowTex = createContactShadowTexture();

  const shadowGeo = new THREE.PlaneGeometry(4.4, 4.4);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.set(0, -1.65, 0);
  scene.add(shadowMesh);

  // Floating Golden Ambient Dust Motes
  const DUST_COUNT = 110;
  const dustPositions = new Float32Array(DUST_COUNT * 3);
  const dustBase = new Float32Array(DUST_COUNT * 3);
  const dustPhases = new Float32Array(DUST_COUNT);
  for (let i = 0; i < DUST_COUNT; i++) {
    const r = 2.6 + Math.random() * 4.8;
    const a = Math.random() * TWO_PI;
    const x = Math.cos(a) * r;
    const y = (Math.random() - 0.5) * 6.2;
    const z = Math.sin(a) * r - 1.2;
    dustPositions[i * 3] = dustBase[i * 3] = x;
    dustPositions[i * 3 + 1] = dustBase[i * 3 + 1] = y;
    dustPositions[i * 3 + 2] = dustBase[i * 3 + 2] = z;
    dustPhases[i] = Math.random() * TWO_PI;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.14,
    map: glowTex,
    color: 0xffe49c,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // Reusable 3D Particle Burst System
  const MAX_BURST = 380;
  const burstPos = new Float32Array(MAX_BURST * 3);
  const burstCol = new Float32Array(MAX_BURST * 3);
  const burstVel = new Float32Array(MAX_BURST * 3);
  const burstLife = new Float32Array(MAX_BURST);
  const burstMaxLife = new Float32Array(MAX_BURST);
  const burstGrav = new Float32Array(MAX_BURST);
  let burstCursor = 0;

  for (let i = 0; i < MAX_BURST; i++) {
    burstPos[i * 3 + 1] = -999;
    burstLife[i] = 0;
  }

  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
  burstGeo.setAttribute('color', new THREE.BufferAttribute(burstCol, 3));
  const burstMat = new THREE.PointsMaterial({
    size: 0.24,
    map: sparkTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const burstPoints = new THREE.Points(burstGeo, burstMat);
  scene.add(burstPoints);

  function spawnBurst(origin, opts = {}) {
    const count = opts.count ?? 42;
    const colors = opts.colors ?? [0xffe48e, 0xffc24d, 0xffffff];
    const speed = opts.speed ?? 2.9;
    const upBias = opts.upBias ?? 1.25;
    const gravity = opts.gravity ?? 2.8;
    const life = opts.life ?? 1.15;
    const spread = opts.spread ?? 0.14;
    const zBias = opts.zBias ?? 0.0;

    const tmpColor = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const idx = burstCursor % MAX_BURST;
      burstCursor++;

      const theta = Math.random() * TWO_PI;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = speed * (0.45 + Math.random() * 0.78);

      burstPos[idx * 3] = origin.x + (Math.random() - 0.5) * spread;
      burstPos[idx * 3 + 1] = origin.y + (Math.random() - 0.5) * spread;
      burstPos[idx * 3 + 2] = origin.z + (Math.random() - 0.5) * spread * 0.5;

      burstVel[idx * 3] = Math.sin(phi) * Math.cos(theta) * spd;
      burstVel[idx * 3 + 1] = Math.abs(Math.cos(phi)) * spd * 0.85 + upBias * (0.4 + Math.random() * 0.8);
      burstVel[idx * 3 + 2] = Math.sin(phi) * Math.sin(theta) * spd * 0.65 + zBias;

      tmpColor.setHex(colors[i % colors.length]);
      burstCol[idx * 3] = tmpColor.r;
      burstCol[idx * 3 + 1] = tmpColor.g;
      burstCol[idx * 3 + 2] = tmpColor.b;

      burstMaxLife[idx] = life * (0.72 + Math.random() * 0.5);
      burstLife[idx] = burstMaxLife[idx];
      burstGrav[idx] = gravity;
    }
    burstGeo.attributes.position.needsUpdate = true;
    burstGeo.attributes.color.needsUpdate = true;
  }

  function updateBurst(dt) {
    let anyActive = false;
    for (let i = 0; i < MAX_BURST; i++) {
      if (burstLife[i] <= 0) continue;
      anyActive = true;
      burstLife[i] -= dt;
      if (burstLife[i] <= 0) {
        burstPos[i * 3 + 1] = -999;
        continue;
      }
      const drag = Math.exp(-1.1 * dt);
      burstVel[i * 3] *= drag;
      burstVel[i * 3 + 2] *= drag;
      burstVel[i * 3 + 1] -= burstGrav[i] * dt;

      burstPos[i * 3] += burstVel[i * 3] * dt;
      burstPos[i * 3 + 1] += burstVel[i * 3 + 1] * dt;
      burstPos[i * 3 + 2] += burstVel[i * 3 + 2] * dt;

      if (burstLife[i] < 0.35) {
        const f = clamp(burstLife[i] / 0.35, 0, 1) * 0.92 + 0.04;
        burstCol[i * 3] *= Math.pow(f, dt * 6);
        burstCol[i * 3 + 1] *= Math.pow(f, dt * 6);
        burstCol[i * 3 + 2] *= Math.pow(f, dt * 6);
      }
    }
    if (anyActive) {
      burstGeo.attributes.position.needsUpdate = true;
      burstGeo.attributes.color.needsUpdate = true;
    }
  }

  // Lifecycle state
  let active = false;
  let disposed = false;
  let rafId = null;
  let lastTime = 0;
  let elapsedTime = 0;
  let seqToken = 0;
  let pendingTimers = [];
  let resources = [];
  let rootGroup = null;
  let seqState = null;

  const camTarget = new THREE.Vector3(0, 0.05, 0);
  const camGoalPos = new THREE.Vector3(0, 0.45, 7.2);
  const camGoalLook = new THREE.Vector3(0, 0.05, 0);

  const orbit = {
    rotX: 0.26,
    rotY: -0.45,
    targetX: 0.26,
    targetY: -0.45,
    velX: 0,
    velY: 0,
    minX: -0.75,
    maxX: 0.98,
    autoSpin: 0.14,
  };

  let dragging = false;
  let activePointerId = null;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  let movedDist = 0;
  let swipeTriggered = false;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  const trackGeo = (g) => { resources.push(g); return g; };
  const trackMat = (m) => { resources.push(m); return m; };
  const trackTex = (t) => { resources.push(t); return t; };

  function scheduleTimer(fn, ms) {
    const myToken = seqToken;
    const id = window.setTimeout(() => {
      pendingTimers = pendingTimers.filter((t) => t !== id);
      if (disposed || myToken !== seqToken) return;
      fn();
    }, ms);
    pendingTimers.push(id);
    return id;
  }

  function clearSequence() {
    seqToken++;
    pendingTimers.forEach((id) => window.clearTimeout(id));
    pendingTimers = [];

    if (rootGroup) {
      scene.remove(rootGroup);
      rootGroup = null;
    }

    resources.forEach((res) => {
      try {
        if (res && typeof res.dispose === 'function') res.dispose();
      } catch {
        // ignore disposal warnings
      }
    });
    resources = [];
    seqState = null;
    dragging = false;
    activePointerId = null;
    innerGlowLight.intensity = 0;
    innerGlowLight.color.setHex(0xffd066);
    innerGlowLight.position.set(0, 0.5, 0.2);
    shadowMesh.visible = true;

    for (let i = 0; i < MAX_BURST; i++) {
      burstLife[i] = 0;
      burstPos[i * 3 + 1] = -999;
    }
    burstGeo.attributes.position.needsUpdate = true;
  }

  function getViewportSize() {
    const w = Math.max(containerEl.clientWidth || window.innerWidth, 1);
    const h = Math.max(containerEl.clientHeight || window.innerHeight, 1);
    return { w, h, aspect: w / h };
  }

  function getResponsiveDistance(portraitDist, landscapeDist) {
    const { aspect } = getViewportSize();
    if (aspect < 0.62) return portraitDist * 1.12;
    if (aspect < 0.85) return lerp(portraitDist, landscapeDist, (aspect - 0.62) / 0.23);
    return landscapeDist;
  }

  function getBox1CameraGoal(variant = 'g') {
    let dist;
    if (variant === 'ga') dist = getResponsiveDistance(9.9, 8.4);
    else if (variant === 's') dist = getResponsiveDistance(10.8, 8.6);
    else dist = getResponsiveDistance(9.6, 8.2);
    return {
      camPos: new THREE.Vector3(0, 1.32, dist),
      lookPos: new THREE.Vector3(0, 0.20, 0),
    };
  }

  function getBox2CameraGoal(variant = 'g') {
    let dist;
    let camY = 1.28;
    if (variant === 'ga') {
      dist = getResponsiveDistance(7.8, 6.8);
      camY = 1.72; // Slightly higher angle to showcase all 4 constellation gems on the octagonal lid
    } else if (variant === 's') {
      dist = getResponsiveDistance(8.3, 7.0);
      camY = 1.24;
    } else {
      dist = getResponsiveDistance(8.0, 6.9);
    }
    return {
      camPos: new THREE.Vector3(0, camY, dist),
      lookPos: new THREE.Vector3(0, 0.08, 0),
    };
  }

  function getEnvelopeCameraGoal(isOpen) {
    const { aspect } = getViewportSize();
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const isLandscape = aspect >= 1.0;

    const objW = ENV_W;
    const objH = isOpen ? 3.30 : ENV_H;
    const centerY = isOpen ? 0.60 : 0.0;

    const safeHFrac = isOpen
      ? (isLandscape ? 0.48 : 0.48)
      : (isLandscape ? 0.45 : 0.42);
    const safeWFrac = isLandscape ? 0.58 : 0.84;

    const distForH = (objH / safeHFrac) / (2 * tanHalfFov);
    const distForW = (objW / safeWFrac) / (2 * tanHalfFov * Math.max(aspect, 0.35));
    const dist = Math.max(distForH, distForW) * (isLandscape ? 1.12 : 1.0);

    const lookY = isOpen
      ? centerY + (isLandscape ? 0.34 : 0.02)
      : (isLandscape ? 0.16 : 0.02);
    const camY = isOpen ? lookY + 0.12 : (isLandscape ? lookY + 0.10 : 0.24);

    return {
      camPos: new THREE.Vector3(0, camY, dist),
      lookPos: new THREE.Vector3(0, lookY, 0),
    };
  }

  function getScratchCardCameraGoal(isCelebrating = false) {
    const { aspect } = getViewportSize();
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const isLandscape = aspect >= 1.0;
    const safeWFrac = isLandscape ? 0.52 : 0.86;
    const safeHFrac = isLandscape ? 0.48 : 0.46;

    const distForH = (SCRATCH_CARD_H / safeHFrac) / (2 * tanHalfFov);
    const distForW = (SCRATCH_CARD_W / safeWFrac) / (2 * tanHalfFov * Math.max(aspect, 0.35));
    const dist = Math.max(distForH, distForW) * (isCelebrating ? 0.94 : 1.0);

    const lookY = isLandscape ? 0.0 : 0.04;
    return {
      camPos: new THREE.Vector3(0, lookY + 0.06, dist),
      lookPos: new THREE.Vector3(0, lookY, 0),
    };
  }

  function createScratchCardGeometry(w, h, depth, cornerRadius = 0.14, bevelThickness = 0.012) {
    const sh = makeRoundedRectShape(w, h, cornerRadius);
    const geo = trackGeo(new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: true,
      bevelThickness,
      bevelSize: bevelThickness,
      bevelSegments: 4,
      curveSegments: 10,
    }));
    geo.translate(0, 0, -depth / 2);
    return geo;
  }

  // =========================================================================
  // BUILDER 1: Bespoke Gift Box 1 ('g' Burgundy Square | 'ga' Emerald Hatbox | 's' Sapphire Gala Rect)
  // =========================================================================

  function buildBox1(profile, variant = 'g') {
    const theme = getVariantTheme(variant);
    const group = new THREE.Group();
    const paperTex = createRoyalPaperTextures(variant);
    trackTex(paperTex.map);
    trackTex(paperTex.bumpMap);
    const goldTex = createGoldRibbonTexture(variant);
    trackTex(goldTex);

    const tagCanvas = createCanvas(512, 300);
    paintGiftTagCanvas(tagCanvas, profile, variant);
    const tagTex = trackTex(new THREE.CanvasTexture(tagCanvas));
    tagTex.colorSpace = THREE.SRGBColorSpace;
    tagTex.anisotropy = 4;

    const boxMat = trackMat(new THREE.MeshStandardMaterial({
      map: paperTex.map,
      bumpMap: paperTex.bumpMap,
      bumpScale: 0.022,
      roughness: variant === 'ga' ? 0.50 : 0.44,
      metalness: variant === 's' ? 0.22 : 0.14,
      envMapIntensity: variant === 's' ? 1.05 : 0.85,
    }));

    const velvetMat = trackMat(new THREE.MeshStandardMaterial({
      color: theme.velvetColor,
      roughness: 0.92,
      metalness: 0.05,
    }));

    const goldSolidMat = trackMat(new THREE.MeshStandardMaterial({
      color: theme.trimColor,
      roughness: variant === 's' ? 0.16 : 0.22,
      metalness: 0.94,
      envMapIntensity: variant === 's' ? 1.85 : 1.55,
    }));

    const seamMat = trackMat(new THREE.MeshBasicMaterial({
      color: theme.seamHex,
      transparent: true,
      opacity: 0.0,
    }));

    let boxH;
    let lidTopY;
    let lidBotY;
    let boxBotY;
    let lidHalfX;
    let lidHalfZ;
    let boxHalfX;
    let boxHalfZ;
    let bodyMesh;
    let lidMesh;
    const lidGroup = new THREE.Group();

    if (variant === 'ga') {
      // --- LUXURY CYLINDRICAL HATBOX (Emerald Velvet & Rose Gold) ---
      const outerR = 1.02;
      const innerR = 0.89;
      boxH = 1.44;
      const lidR = 1.11;
      const lidH = 0.40;

      const bodyShape = new THREE.Shape();
      bodyShape.absarc(0, 0, outerR, 0, TWO_PI, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, innerR, 0, TWO_PI, true);
      bodyShape.holes.push(hole);

      const bodyGeo = trackGeo(new THREE.ExtrudeGeometry(bodyShape, {
        depth: boxH,
        bevelEnabled: true,
        bevelThickness: 0.032,
        bevelSize: 0.025,
        bevelSegments: 3,
        curveSegments: 52,
      }));
      bodyGeo.rotateX(Math.PI / 2);
      bodyGeo.translate(0, boxH / 2 - 0.10, 0);
      bodyMesh = new THREE.Mesh(bodyGeo, boxMat);
      group.add(bodyMesh);

      const floorMesh = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(outerR - 0.01, outerR - 0.01, 0.08, 48)),
        boxMat,
      );
      floorMesh.position.y = -boxH / 2 - 0.06;
      group.add(floorMesh);

      const velvetFloor = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(innerR - 0.01, 48)),
        velvetMat,
      );
      velvetFloor.rotation.x = -Math.PI / 2;
      velvetFloor.position.y = -boxH / 2 + 0.02;
      group.add(velvetFloor);

      // Rose-gold base trim ring
      const baseTrim = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(outerR + 0.055, outerR + 0.055, 0.07, 52)),
        goldSolidMat,
      );
      baseTrim.position.y = -boxH / 2 - 0.115;
      group.add(baseTrim);

      const seamGlow = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(outerR - 0.03, outerR - 0.03, 0.06, 40)),
        seamMat,
      );
      seamGlow.position.y = boxH / 2 - 0.09;
      group.add(seamGlow);

      // Circular overhanging lid
      lidGroup.position.y = boxH / 2 - 0.08;
      group.add(lidGroup);

      const lidShape = new THREE.Shape();
      lidShape.absarc(0, 0, lidR, 0, TWO_PI, false);
      const lidGeo = trackGeo(new THREE.ExtrudeGeometry(lidShape, {
        depth: lidH,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 3,
        curveSegments: 52,
      }));
      lidGeo.rotateX(Math.PI / 2);
      lidGeo.translate(0, lidH - 0.08, 0);
      lidMesh = new THREE.Mesh(lidGeo, boxMat);
      lidGroup.add(lidMesh);

      // Rose-gold trim ring around lid bottom
      const lidTrim = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(lidR + 0.062, lidR + 0.062, 0.068, 52)),
        goldSolidMat,
      );
      lidTrim.position.y = -0.085;
      lidGroup.add(lidTrim);

      lidTopY = boxH / 2 - 0.08 + lidH - 0.08 + 0.062; // ~1.022
      lidHalfX = lidHalfZ = lidR + 0.094;              // ~1.204 (strictly outside lidTrim 1.172)
      boxHalfX = boxHalfZ = outerR + 0.085;            // ~1.105 (strictly outside baseTrim 1.075)
      lidBotY = boxH / 2 - 0.08 - 0.140;               // ~0.500 (below lidTrim bottom 0.521)
      boxBotY = -boxH / 2 - 0.075;                     // ~-0.795 (above baseTrim!)
    } else if (variant === 's') {
      // --- ELONGATED RECTANGULAR GALA BOX (Midnight Sapphire & Mirror Silver) ---
      const boxW = 2.34;
      const boxD = 1.56;
      boxH = 1.32;
      const wallT = 0.13;

      const bodyShape = makeRoundedRectShape(boxW, boxD, 0.13);
      bodyShape.holes.push(makeRoundedRectHole(boxW - wallT * 2, boxD - wallT * 2, 0.06));
      const bodyGeo = trackGeo(new THREE.ExtrudeGeometry(bodyShape, {
        depth: boxH,
        bevelEnabled: true,
        bevelThickness: 0.032,
        bevelSize: 0.028,
        bevelSegments: 3,
        curveSegments: 8,
      }));
      bodyGeo.rotateX(Math.PI / 2);
      bodyGeo.translate(0, boxH / 2 - 0.10, 0);
      bodyMesh = new THREE.Mesh(bodyGeo, boxMat);
      group.add(bodyMesh);

      const floorShape = makeRoundedRectShape(boxW - 0.04, boxD - 0.04, 0.10);
      const floorGeo = trackGeo(new THREE.ExtrudeGeometry(floorShape, {
        depth: 0.08,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2,
      }));
      floorGeo.rotateX(Math.PI / 2);
      floorGeo.translate(0, -boxH / 2 - 0.06, 0);
      group.add(new THREE.Mesh(floorGeo, boxMat));

      const velvetFloor = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(boxW - wallT * 2.1, boxD - wallT * 2.1)),
        velvetMat,
      );
      velvetFloor.rotation.x = -Math.PI / 2;
      velvetFloor.position.y = -boxH / 2 + 0.02;
      group.add(velvetFloor);

      const baseTrimShape = makeRoundedRectShape(boxW + 0.09, boxD + 0.09, 0.14);
      const baseTrimGeo = trackGeo(new THREE.ExtrudeGeometry(baseTrimShape, {
        depth: 0.065,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 2,
      }));
      baseTrimGeo.rotateX(Math.PI / 2);
      baseTrimGeo.translate(0, -boxH / 2 - 0.10, 0);
      group.add(new THREE.Mesh(baseTrimGeo, goldSolidMat));

      const seamGlow = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(boxW - 0.06, 0.06, boxD - 0.06)),
        seamMat,
      );
      seamGlow.position.y = boxH / 2 - 0.09;
      group.add(seamGlow);

      // Overhanging rectangular lid (2.52 x 1.74 x 0.38)
      lidGroup.position.y = boxH / 2 - 0.08;
      group.add(lidGroup);

      const lidW = 2.52;
      const lidD = 1.74;
      const lidH = 0.38;
      const lidShape = makeRoundedRectShape(lidW, lidD, 0.13);
      const lidGeo = trackGeo(new THREE.ExtrudeGeometry(lidShape, {
        depth: lidH,
        bevelEnabled: true,
        bevelThickness: 0.038,
        bevelSize: 0.032,
        bevelSegments: 3,
        curveSegments: 8,
      }));
      lidGeo.rotateX(Math.PI / 2);
      lidGeo.translate(0, lidH - 0.08, 0);
      lidMesh = new THREE.Mesh(lidGeo, boxMat);
      lidGroup.add(lidMesh);

      const lidTrimShape = makeRoundedRectShape(lidW + 0.08, lidD + 0.08, 0.14);
      const lidTrimGeo = trackGeo(new THREE.ExtrudeGeometry(lidTrimShape, {
        depth: 0.055,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 2,
      }));
      lidTrimGeo.rotateX(Math.PI / 2);
      lidTrimGeo.translate(0, -0.06, 0);
      lidGroup.add(new THREE.Mesh(lidTrimGeo, goldSolidMat));

      lidTopY = boxH / 2 - 0.08 + lidH - 0.08 + 0.062; // ~0.942
      lidHalfX = (lidW + 0.08) / 2 + 0.042;            // ~1.342 (strictly outside lidTrim X 1.312)
      lidHalfZ = (lidD + 0.08) / 2 + 0.042;            // ~0.952 (strictly outside lidTrim Z 0.922)
      boxHalfX = (boxW + 0.09) / 2 + 0.042;            // ~1.257 (strictly outside baseTrim X 1.23)
      boxHalfZ = (boxD + 0.09) / 2 + 0.042;            // ~0.867 (strictly outside baseTrim Z 0.84)
      lidBotY = boxH / 2 - 0.08 - 0.145;               // ~0.435 (below lidTrim bottom 0.453)
      boxBotY = -boxH / 2 - 0.06;                      // ~-0.720 (above baseTrim!)
    } else {
      // --- PROVEN ROYAL BURGUNDY SQUARE GIFT BOX ('g') ---
      const boxW = 1.92;
      boxH = 1.48;
      const wallT = 0.14;

      const bodyShape = makeRoundedRectShape(boxW, boxW, 0.14);
      bodyShape.holes.push(makeRoundedRectHole(boxW - wallT * 2, boxW - wallT * 2, 0.06));
      const bodyGeo = trackGeo(new THREE.ExtrudeGeometry(bodyShape, {
        depth: boxH,
        bevelEnabled: true,
        bevelThickness: 0.035,
        bevelSize: 0.03,
        bevelSegments: 3,
        curveSegments: 8,
      }));
      bodyGeo.rotateX(Math.PI / 2);
      bodyGeo.translate(0, boxH / 2 - 0.1, 0);
      bodyMesh = new THREE.Mesh(bodyGeo, boxMat);
      group.add(bodyMesh);

      const floorShape = makeRoundedRectShape(boxW - 0.04, boxW - 0.04, 0.1);
      const floorGeo = trackGeo(new THREE.ExtrudeGeometry(floorShape, {
        depth: 0.08,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2,
      }));
      floorGeo.rotateX(Math.PI / 2);
      floorGeo.translate(0, -boxH / 2 - 0.06, 0);
      group.add(new THREE.Mesh(floorGeo, boxMat));

      const velvetFloor = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(boxW - wallT * 2.1, boxW - wallT * 2.1)),
        velvetMat,
      );
      velvetFloor.rotation.x = -Math.PI / 2;
      velvetFloor.position.y = -boxH / 2 + 0.02;
      group.add(velvetFloor);

      const baseTrimShape = makeRoundedRectShape(boxW + 0.09, boxW + 0.09, 0.15);
      const baseTrimGeo = trackGeo(new THREE.ExtrudeGeometry(baseTrimShape, {
        depth: 0.065,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 2,
      }));
      baseTrimGeo.rotateX(Math.PI / 2);
      baseTrimGeo.translate(0, -boxH / 2 - 0.10, 0);
      group.add(new THREE.Mesh(baseTrimGeo, goldSolidMat));

      const seamGlow = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(boxW - 0.06, 0.06, boxW - 0.06)),
        seamMat,
      );
      seamGlow.position.y = boxH / 2 - 0.09;
      group.add(seamGlow);

      lidGroup.position.y = boxH / 2 - 0.08;
      group.add(lidGroup);

      const lidW = boxW + 0.18;
      const lidH = 0.42;
      const lidShape = makeRoundedRectShape(lidW, lidW, 0.14);
      const lidGeo = trackGeo(new THREE.ExtrudeGeometry(lidShape, {
        depth: lidH,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.035,
        bevelSegments: 3,
        curveSegments: 8,
      }));
      lidGeo.rotateX(Math.PI / 2);
      lidGeo.translate(0, lidH - 0.08, 0);
      lidMesh = new THREE.Mesh(lidGeo, boxMat);
      lidGroup.add(lidMesh);

      const lidTrimShape = makeRoundedRectShape(lidW + 0.08, lidW + 0.08, 0.15);
      const lidTrimGeo = trackGeo(new THREE.ExtrudeGeometry(lidTrimShape, {
        depth: 0.055,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 2,
      }));
      lidTrimGeo.rotateX(Math.PI / 2);
      lidTrimGeo.translate(0, -0.06, 0);
      lidGroup.add(new THREE.Mesh(lidTrimGeo, goldSolidMat));

      lidTopY = boxH / 2 - 0.08 + lidH - 0.08 + 0.062; // ~1.062
      lidHalfX = lidHalfZ = (lidW + 0.08) / 2 + 0.032; // ~1.122
      boxHalfX = boxHalfZ = (boxW + 0.09) / 2 + 0.032; // ~1.037
      lidBotY = boxH / 2 - 0.08 - 0.145;               // ~0.515
      boxBotY = -boxH / 2 - 0.065;                     // ~-0.805
    }

    // Dynamic Segmented Silk Ribbon & Sculpted Bow (genuinely unties on Tap 1!)
    const ribbonGroup = new THREE.Group();
    group.add(ribbonGroup);

    const silkMat = trackMat(new THREE.MeshStandardMaterial({
      map: goldTex,
      color: theme.ribbonTint,
      roughness: variant === 's' ? 0.18 : 0.25,
      metalness: variant === 's' ? 0.92 : 0.88,
      envMapIntensity: variant === 's' ? 1.8 : 1.55,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 1,
    }));

    const silkKnotMat = trackMat(new THREE.MeshStandardMaterial({
      color: theme.knotColor,
      roughness: variant === 's' ? 0.16 : 0.22,
      metalness: 0.93,
      envMapIntensity: variant === 's' ? 1.85 : 1.6,
      transparent: true,
      opacity: 1,
    }));

    const rWidth = 0.28;

    // Helper: builds a high-segment flat silk strip following an exact polyline with outward-safe
    // micro-bevels, storing exact centerline points & arc lengths for realistic banana-peel unwrapping!
    function makeAnimatedSilkStrip(pathPoints, width, segsU, outwardDir, sideAxis, mat) {
      const cumLen = [0];
      for (let i = 1; i < pathPoints.length; i++) {
        cumLen.push(cumLen[i - 1] + pathPoints[i].distanceTo(pathPoints[i - 1]));
      }
      const totalLen = cumLen[cumLen.length - 1] || 1;
      const pts = [];
      const arcLens = [];
      for (let i = 0; i <= segsU; i++) {
        const target = (i / segsU) * totalLen;
        let segIdx = 0;
        while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < target) segIdx++;
        const segStart = cumLen[segIdx];
        const segEnd = cumLen[segIdx + 1];
        const tLocal = segEnd > segStart ? (target - segStart) / (segEnd - segStart) : 0;
        pts.push(new THREE.Vector3().lerpVectors(pathPoints[segIdx], pathPoints[segIdx + 1], tLocal));
        arcLens.push(target);
      }

      const verts = [];
      const uvs = [];
      const indices = [];
      const hw = width / 2;
      for (let i = 0; i <= segsU; i++) {
        const u = i / segsU;
        const p = pts[i];
        const left = p.clone().addScaledVector(sideAxis, -hw);
        const right = p.clone().addScaledVector(sideAxis, hw);
        verts.push(left.x, left.y, left.z, right.x, right.y, right.z);
        uvs.push(0, u * 4.5, 1, u * 4.5);
        if (i < segsU) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, c, b, b, c, d);
        }
      }

      const geo = trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, mat);
      ribbonGroup.add(mesh);
      return {
        mesh,
        geo,
        pts,
        arcLens,
        totalLen,
        topCornerS: cumLen[2] || totalLen * 0.36, // arc length where lid top meets vertical edge
        hw,
        outward: outwardDir.clone().normalize(),
        side: sideAxis.clone().normalize(),
        segsU,
      };
    }

    // 4 wrap-around silk cross-ribbon strips hugging strictly OUTSIDE lid top, lid gold trim, and box wall
    const wrapConfigs = [
      { out: new THREE.Vector3(1, 0, 0), side: new THREE.Vector3(0, 0, 1) },
      { out: new THREE.Vector3(-1, 0, 0), side: new THREE.Vector3(0, 0, 1) },
      { out: new THREE.Vector3(0, 0, 1), side: new THREE.Vector3(1, 0, 0) },
      { out: new THREE.Vector3(0, 0, -1), side: new THREE.Vector3(1, 0, 0) },
    ];

    const wrapStrips = wrapConfigs.map((cfg, idx) => {
      const d = cfg.out;
      const yOffset = idx < 2 ? 0.014 : 0.004; // prevent z-fighting right at knot crossing
      const isX = Math.abs(d.x) > 0.5;
      const lHalf = isX ? lidHalfX : lidHalfZ;
      const bHalf = isX ? boxHalfX : boxHalfZ;
      const pts = [
        new THREE.Vector3(d.x * 0.01, lidTopY + yOffset, d.z * 0.01),
        new THREE.Vector3(d.x * (lHalf - 0.025), lidTopY + yOffset, d.z * (lHalf - 0.025)),
        new THREE.Vector3(d.x * lHalf, lidTopY + yOffset - 0.025, d.z * lHalf),
        new THREE.Vector3(d.x * lHalf, lidBotY + 0.02, d.z * lHalf),
        new THREE.Vector3(d.x * (lHalf - 0.02), lidBotY, d.z * (lHalf - 0.02)),
        new THREE.Vector3(d.x * (bHalf + 0.016), lidBotY, d.z * (bHalf + 0.016)),
        new THREE.Vector3(d.x * bHalf, lidBotY - 0.02, d.z * bHalf),
        new THREE.Vector3(d.x * bHalf, boxBotY, d.z * bHalf),
      ];
      return makeAnimatedSilkStrip(pts, rWidth, 44, cfg.out, cfg.side, silkMat);
    });

    // High-gloss metallic foil material for the multi-loop gift bow (star/pom-pom bow)
    const foilBowMat = trackMat(new THREE.MeshPhysicalMaterial({
      map: goldTex,
      color: theme.bowTint,
      roughness: variant === 's' ? 0.11 : 0.14,
      metalness: variant === 's' ? 0.90 : 0.86,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: variant === 's' ? 2.05 : 1.85,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 1,
    }));

    // Multi-loop Metallic Star Bow ("Flor de Cinta") — 19 crisp flat metallic ribbon loops
    // arranged in 3 concentric tiers + 1 center curl (ZERO plasticine tubes, ZERO sphere knot!)
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, lidTopY + 0.018, 0);
    ribbonGroup.add(bowGroup);

    // Helper: creates a single flat wide metallic ribbon loop (pinched at center origin,
    // billowing wide across the rounded outer crest, returning pinched to center).
    function createFlatRibbonLoopGeo(length, height, maxWidth, segs = 28) {
      const loopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.0, 0.015, 0),
        new THREE.Vector3(length * 0.42, height * 0.06, 0),
        new THREE.Vector3(length * 0.94, height * 0.28, 0),
        new THREE.Vector3(length * 1.00, height * 0.66, 0),
        new THREE.Vector3(length * 0.66, height * 0.98, 0),
        new THREE.Vector3(length * 0.24, height * 0.72, 0),
        new THREE.Vector3(0.0, 0.025, 0),
      ], false, 'centripetal', 0.25);

      const pts = loopCurve.getPoints(segs);
      const verts = [];
      const uvs = [];
      const indices = [];

      // 3 columns across ribbon width (-hw, 0, +hw) with a subtle 0.010 ridge cup for crisp specular highlights
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const p = pts[i];
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(segs, i + 1)];
        const tang = new THREE.Vector3().subVectors(next, prev).normalize();
        // In-plane outward normal for subtle cross-width camber
        const nOut = new THREE.Vector3(-tang.y, tang.x, 0).normalize();

        // Pinched narrow near center (u->0 or u->1), full wide ribbon across the loop body
        const pinch = Math.sin(u * Math.PI);
        const widthFactor = 0.22 + 0.78 * Math.pow(pinch, 0.42);
        const hw = (maxWidth * widthFactor) * 0.5;
        const cup = 0.009 * widthFactor;

        const pL = new THREE.Vector3(p.x, p.y, -hw);
        const pC = new THREE.Vector3(p.x + nOut.x * cup, p.y + nOut.y * cup, 0);
        const pR = new THREE.Vector3(p.x, p.y, hw);

        verts.push(pL.x, pL.y, pL.z, pC.x, pC.y, pC.z, pR.x, pR.y, pR.z);
        uvs.push(0, u * 2.4, 0.5, u * 2.4, 1, u * 2.4);

        if (i < segs) {
          const a = i * 3;
          const b = (i + 1) * 3;
          indices.push(
            a + 0, b + 0, a + 1, a + 1, b + 0, b + 1,
            a + 1, b + 1, a + 2, a + 2, b + 1, b + 2,
          );
        }
      }

      const geo = trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    const bowTiers = [];
    const tierSpecs = [
      // Outer crown: 8 wide loops resting gracefully over the lid
      { count: 8, length: 0.76, height: 0.34, width: 0.27, angleOffset: 0.14, tiltZ: 0.03, yBase: 0.01 },
      // Mid crown: 6 fuller upright loops staggered between outer loops
      { count: 6, length: 0.62, height: 0.44, width: 0.25, angleOffset: 0.56, tiltZ: 0.16, yBase: 0.035 },
      // Inner crown: 4 tall sculpted loops framing the heart of the bow
      { count: 4, length: 0.42, height: 0.47, width: 0.22, angleOffset: 0.92, tiltZ: 0.32, yBase: 0.06 },
    ];

    for (let ti = 0; ti < tierSpecs.length; ti++) {
      const spec = tierSpecs[ti];
      const loopGeo = createFlatRibbonLoopGeo(spec.length, spec.height, spec.width, 28);
      const tierGroup = new THREE.Group();
      tierGroup.position.y = spec.yBase;
      bowGroup.add(tierGroup);

      const loops = [];
      for (let i = 0; i < spec.count; i++) {
        // Slight deterministic organic angular & scale variation for handcrafted realism
        const jitter = Math.sin(ti * 11.3 + i * 3.7) * 0.075;
        const yaw = spec.angleOffset + (i / spec.count) * TWO_PI + jitter;
        const holder = new THREE.Group();
        holder.rotation.y = yaw;

        const petal = new THREE.Mesh(loopGeo, foilBowMat);
        petal.rotation.z = spec.tiltZ + Math.cos(ti * 7.1 + i * 5.3) * 0.045;
        const sVar = 0.95 + ((Math.sin(ti * 5.9 + i * 2.3) + 1) * 0.06);
        petal.scale.set(sVar, sVar, 1);
        holder.add(petal);
        tierGroup.add(holder);
        loops.push({ holder, petal, baseTilt: petal.rotation.z });
      }
      bowTiers.push({ group: tierGroup, loops, tierIndex: ti });
    }

    // Center tight ribbon curl (closes the heart cleanly without a plasticine sphere!)
    const centerCurlGeo = createFlatRibbonLoopGeo(0.24, 0.26, 0.17, 22);
    const centerCurlGroup = new THREE.Group();
    centerCurlGroup.position.y = 0.065;
    bowGroup.add(centerCurlGroup);
    for (let ci = 0; ci < 2; ci++) {
      const curlMesh = new THREE.Mesh(centerCurlGeo, foilBowMat);
      curlMesh.rotation.y = ci * Math.PI + 0.45;
      curlMesh.rotation.z = 0.56;
      centerCurlGroup.add(curlMesh);
    }

    // 2 Wide Flat Metallic Ribbon Tails fanning out in a V like the reference bow (strictly OUTSIDE lid!)
    const ribbonTails = [-1, 1].map((sign) => {
      const xSpread = sign > 0 ? 0.34 : 0.48; // Keep right tail clear of the front-right gift tag!
      const tailXEdge = sign * (xSpread * 0.96);
      const rimZ = variant === 'ga'
        ? Math.sqrt(Math.max(0.25, lidHalfZ * lidHalfZ - tailXEdge * tailXEdge))
        : lidHalfZ;
      const tailPoints = [
        new THREE.Vector3(sign * 0.05, 0.014, 0.10),
        new THREE.Vector3(sign * (xSpread * 0.50), 0.014, rimZ * 0.49),
        new THREE.Vector3(sign * (xSpread * 0.88), 0.014, rimZ * 0.91),
        new THREE.Vector3(tailXEdge, 0.010, rimZ + 0.012),
        new THREE.Vector3(sign * (xSpread * 1.00), -0.025, rimZ + 0.040),
        new THREE.Vector3(sign * (xSpread * 1.06), -0.34, rimZ + 0.052),
      ];
      const segs = 24;
      const cumLen = [0];
      for (let i = 1; i < tailPoints.length; i++) {
        cumLen.push(cumLen[i - 1] + tailPoints[i].distanceTo(tailPoints[i - 1]));
      }
      const totalLen = cumLen[cumLen.length - 1] || 1;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const target = (i / segs) * totalLen;
        let idx = 0;
        while (idx < cumLen.length - 2 && cumLen[idx + 1] < target) idx++;
        const s0 = cumLen[idx];
        const s1 = cumLen[idx + 1];
        const tl = s1 > s0 ? (target - s0) / (s1 - s0) : 0;
        pts.push(new THREE.Vector3().lerpVectors(tailPoints[idx], tailPoints[idx + 1], tl));
      }

      const verts = [];
      const uvs = [];
      const indices = [];
      const sideVec = new THREE.Vector3(0.91, 0, -sign * 0.41).normalize();
      const hw = 0.135; // Wide, crisp 0.27 ribbon tail matching the reference!

      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const p = pts[i];
        // Slight crisp diagonal cut at the very tip
        const tipDiag = u > 0.94 ? (u - 0.94) / 0.06 : 0;
        const l = p.clone().addScaledVector(sideVec, -hw);
        const r = p.clone().addScaledVector(sideVec, hw);
        l.y -= tipDiag * 0.04 * (sign > 0 ? 1 : 0);
        r.y -= tipDiag * 0.04 * (sign < 0 ? 1 : 0);
        verts.push(l.x, l.y, l.z, r.x, r.y, r.z);
        uvs.push(0, u * 3.0, 1, u * 3.0);
        if (i < segs) {
          const a = i * 2;
          indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }

      const geo = trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, foilBowMat);
      bowGroup.add(mesh);

      return {
        mesh,
        sign,
        dir: new THREE.Vector3(sign * 0.46, 0, 0.89).normalize(),
      };
    });

    // Hanging Gift Tag — PHYSICALLY connected by a continuous metallic cord from the bow center
    // over the front-right lid edge straight into a 3D ring seated EXACTLY in the tag's eyelet!
    const tagCordX = variant === 's' ? 0.68 : 0.64;
    const tagRimZ = variant === 'ga'
      ? Math.sqrt(Math.max(0.25, lidHalfZ * lidHalfZ - tagCordX * tagCordX))
      : lidHalfZ;
    const tagAnchorPt = new THREE.Vector3(tagCordX, -0.22, tagRimZ + 0.062);
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.04, 0.05, 0.02),
      new THREE.Vector3(tagCordX * 0.50, 0.042, tagRimZ * 0.48),
      new THREE.Vector3(tagCordX * 0.91, 0.032, tagRimZ * 0.97),
      new THREE.Vector3(tagCordX * 0.97, -0.01, tagRimZ + 0.042),
      new THREE.Vector3(tagCordX * 0.99, -0.11, tagRimZ + 0.059),
      tagAnchorPt.clone(),
    ], false, 'centripetal', 0.15);
    const tagCordMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(cordCurve, 28, 0.019, 8, false)),
      silkKnotMat,
    );
    bowGroup.add(tagCordMesh);

    // Pivot sits EXACTLY at the eyelet hole so idle swaying swings naturally from the cord!
    const tagPivot = new THREE.Group();
    tagPivot.position.copy(tagAnchorPt);
    bowGroup.add(tagPivot);

    // 3D brass/rose-gold/silver ring linking the cord endpoint to the tag eyelet hole
    const eyeletRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.036, 0.010, 10, 22)),
      silkKnotMat,
    );
    eyeletRing.rotation.y = Math.PI * 0.18;
    tagPivot.add(eyeletRing);

    const tagMatFront = trackMat(new THREE.MeshStandardMaterial({
      map: tagTex,
      roughness: 0.46,
      metalness: 0.08,
      transparent: true,
      opacity: 1,
    }));
    const tagMatEdge = trackMat(new THREE.MeshStandardMaterial({
      color: theme.tagEdgeHex,
      roughness: 0.35,
      metalness: 0.78,
      transparent: true,
      opacity: 1,
    }));
    const tagW = 0.96;
    const tagH = 0.56;
    const tagMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(tagW, tagH, 0.028)),
      [tagMatEdge, tagMatEdge, tagMatEdge, tagMatEdge, tagMatFront, tagMatFront],
    );
    // Align printed eyelet (62/512 along width -> x = -0.364 local) to exact (0,0,0) in tagPivot!
    tagMesh.rotation.set(-0.08, -0.10, -0.18);
    const eyeletLocal = new THREE.Vector3(((62 / 512) - 0.5) * tagW, 0, 0);
    eyeletLocal.applyEuler(tagMesh.rotation);
    tagMesh.position.copy(eyeletLocal).negate();
    tagPivot.add(tagMesh);

    const hitSphere = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(variant === 's' ? 1.92 : 1.75, 12, 12)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    group.add(hitSphere);

    return {
      group,
      variant,
      boxH,
      lidTopY,
      lidGroup,
      ribbonGroup,
      bowGroup,
      bowTiers,
      centerCurlGroup,
      ribbonTails,
      wrapStrips,
      foilBowMat,
      silkMat,
      silkKnotMat,
      tagPivot,
      tagMatFront,
      tagMatEdge,
      seamMat,
      hitTargets: [hitSphere, bodyMesh, lidMesh, tagMesh],
      repaintFonts: () => {
        paintGiftTagCanvas(tagCanvas, profile, variant);
        tagTex.needsUpdate = true;
      },
    };
  }

  // =========================================================================
  // BUILDER 2: Mirrored Obsidian Box 2 with 4 Luminous L-Shaped Edge Tapes
  // =========================================================================

  function buildBox2() {
    const group = new THREE.Group();

    const mirrorTex = createMirroredObsidianTexture();
    trackTex(mirrorTex);
    const tapeTex = createEdgeTapeTexture();
    trackTex(tapeTex);
    const auraTex = createTapeAuraTexture();
    trackTex(auraTex);

    const obsidianMat = trackMat(new THREE.MeshStandardMaterial({
      map: mirrorTex,
      color: 0xdff2ff,
      roughness: 0.12,
      metalness: 0.92,
      envMapIntensity: 1.9,
      side: THREE.DoubleSide,
    }));

    const goldMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xf4c96b,
      roughness: 0.2,
      metalness: 0.95,
      envMapIntensity: 1.65,
    }));

    const SIZE = BOX2_SIZE;
    const HALF = SIZE / 2; // 0.81
    const panelGeo = trackGeo(new THREE.BoxGeometry(SIZE - 0.04, SIZE - 0.04, 0.065));
    const trimGeo = trackGeo(new THREE.BoxGeometry(SIZE, 0.055, 0.095));

    const facePivots = {};

    function makePanelWithTrim() {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(panelGeo, obsidianMat));
      const top = new THREE.Mesh(trimGeo, goldMat);
      top.position.y = HALF - 0.025;
      g.add(top);
      const bot = new THREE.Mesh(trimGeo, goldMat);
      bot.position.y = -HALF + 0.025;
      g.add(bot);
      const left = new THREE.Mesh(trimGeo, goldMat);
      left.rotation.z = Math.PI / 2;
      left.position.x = -HALF + 0.025;
      g.add(left);
      const right = new THREE.Mesh(trimGeo, goldMat);
      right.rotation.z = Math.PI / 2;
      right.position.x = HALF - 0.025;
      g.add(right);
      return g;
    }

    // Bottom fixed panel
    const bottomPanel = makePanelWithTrim();
    bottomPanel.rotation.x = Math.PI / 2;
    bottomPanel.position.y = -HALF;
    group.add(bottomPanel);

    // Front (+Z) pivoted along bottom edge
    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, -HALF, HALF);
    const frontPanel = makePanelWithTrim();
    frontPanel.position.set(0, HALF, 0);
    frontPivot.add(frontPanel);
    group.add(frontPivot);
    facePivots.front = frontPivot;

    // Back (-Z) pivoted along bottom edge
    const backPivot = new THREE.Group();
    backPivot.position.set(0, -HALF, -HALF);
    const backPanel = makePanelWithTrim();
    backPanel.position.set(0, HALF, 0);
    backPanel.rotation.y = Math.PI;
    backPivot.add(backPanel);
    group.add(backPivot);
    facePivots.back = backPivot;

    // Right (+X) pivoted along bottom edge
    const rightPivot = new THREE.Group();
    rightPivot.position.set(HALF, -HALF, 0);
    const rightPanel = makePanelWithTrim();
    rightPanel.position.set(0, HALF, 0);
    rightPanel.rotation.y = Math.PI / 2;
    rightPivot.add(rightPanel);
    group.add(rightPivot);
    facePivots.right = rightPivot;

    // Left (-X) pivoted along bottom edge
    const leftPivot = new THREE.Group();
    leftPivot.position.set(-HALF, -HALF, 0);
    const leftPanel = makePanelWithTrim();
    leftPanel.position.set(0, HALF, 0);
    leftPanel.rotation.y = -Math.PI / 2;
    leftPivot.add(leftPanel);
    group.add(leftPivot);
    facePivots.left = leftPivot;

    // Top (+Y) lid pivoted along back-top edge
    const topPivot = new THREE.Group();
    topPivot.position.set(0, HALF, -HALF);
    const topPanel = makePanelWithTrim();
    topPanel.rotation.x = -Math.PI / 2;
    topPanel.position.set(0, 0, HALF);
    topPivot.add(topPanel);
    group.add(topPivot);
    facePivots.top = topPivot;

    // 8 Gold Corner Caps
    const cornerGeo = trackGeo(new THREE.SphereGeometry(0.088, 12, 12));
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cap = new THREE.Mesh(cornerGeo, goldMat);
          cap.position.set(sx * (HALF - 0.01), sy * (HALF - 0.01), sz * (HALF - 0.01));
          group.add(cap);
        }
      }
    }

    // 3 EMBOSSED GOLD-FOIL CLUE SEALS ON THE WRAPPING (Right=I:Star, Back=II:Moon, Left=III:Crown)
    // Rotating the obsidian cube reveals the exact symbols for the 3 front brass padlocks!
    const targetCode = [0, 1, 2]; // I: Estrella, II: Luna, III: Corona
    const startCode = [3, 2, 0];  // I: Sol, II: Corona, III: Estrella (all 3 start locked)
    const romanLabels = ['I', 'II', 'III'];

    const sealPlaneGeo = trackGeo(new THREE.PlaneGeometry(1.18, 1.18));
    const clueSealMats = [];
    const sidePanelsForClues = [rightPanel, backPanel, leftPanel];
    for (let ci = 0; ci < 3; ci++) {
      const cTex = trackTex(createWrappingClueSealTexture(romanLabels[ci], targetCode[ci]));
      const cMat = trackMat(new THREE.MeshStandardMaterial({
        map: cTex,
        emissive: new THREE.Color(0xf5c85c),
        emissiveMap: cTex,
        emissiveIntensity: 0.24,
        roughness: 0.28,
        metalness: 0.72,
        transparent: true,
        depthWrite: false,
      }));
      const sealMesh = new THREE.Mesh(sealPlaneGeo, cMat);
      sealMesh.position.set(0, 0, 0.036);
      sidePanelsForClues[ci].add(sealMesh);
      clueSealMats.push(cMat);
    }

    // Subtle royal compass guide stamped onto the top lid pointing toward I (Right), II (Back), III (Left)
    const topGuideTex = trackTex(createTopLidGuideTexture());
    const topGuideMat = trackMat(new THREE.MeshStandardMaterial({
      map: topGuideTex,
      emissive: new THREE.Color(0xf5c85c),
      emissiveMap: topGuideTex,
      emissiveIntensity: 0.16,
      roughness: 0.3,
      metalness: 0.7,
      transparent: true,
      depthWrite: false,
    }));
    const topGuideMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.24, 1.24)), topGuideMat);
    topGuideMesh.position.set(0, 0, 0.036);
    topPanel.add(topGuideMesh);

    // 3 SCULPTED 3D GOLDEN BRASS PADLOCKS WITH SYMBOL DIALS ON THE FRONT FACE!
    const padlocksGroup = new THREE.Group();
    group.add(padlocksGroup);

    // Sleek gilded horizontal clasp bar along the front upper seam holding the 3 padlock hasps
    const claspBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.38, 0.072, 0.056)),
      goldMat,
    );
    claspBar.position.set(0, 0.45, HALF + 0.044);
    padlocksGroup.add(claspBar);

    // Pre-rendered textures for all 4 symbols (locked navy-gold + unlocked emerald-gold)
    const symTexturesLocked = [0, 1, 2, 3].map((i) => trackTex(createPadlockSymbolTexture(i, false)));
    const symTexturesUnlocked = [0, 1, 2, 3].map((i) => trackTex(createPadlockSymbolTexture(i, true)));

    // Smooth circular radial glow aura for 5s idle hint
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 128;
    haloCanvas.height = 128;
    const hCtx = haloCanvas.getContext('2d');
    const hGrad = hCtx.createRadialGradient(64, 64, 4, 64, 64, 58);
    hGrad.addColorStop(0.0, 'rgba(255,232,150,0.92)');
    hGrad.addColorStop(0.45, 'rgba(255,204,92,0.38)');
    hGrad.addColorStop(0.80, 'rgba(255,180,60,0.06)');
    hGrad.addColorStop(1.0, 'rgba(255,180,60,0.0)');
    hCtx.fillStyle = hGrad;
    hCtx.fillRect(0, 0, 128, 128);
    const lockHaloTex = trackTex(new THREE.CanvasTexture(haloCanvas));

    const brassBodyMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xeac05e,
      roughness: 0.22,
      metalness: 0.94,
      envMapIntensity: 1.7,
    }));
    const darkBronzeMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x3b2c16,
      roughness: 0.36,
      metalness: 0.84,
    }));
    const shackleMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xf4dca0,
      roughness: 0.16,
      metalness: 0.96,
      envMapIntensity: 1.85,
    }));

    const lockBodyGeo = trackGeo(new THREE.BoxGeometry(0.37, 0.40, 0.125));
    const lockTrimGeo = trackGeo(new THREE.BoxGeometry(0.39, 0.42, 0.088));
    const shackleArchGeo = trackGeo(new THREE.TorusGeometry(0.098, 0.022, 10, 22, Math.PI));
    const shackleLegGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.15, 10));
    const haspLoopGeo = trackGeo(new THREE.TorusGeometry(0.056, 0.018, 8, 18));
    const dialRimGeo = trackGeo(new THREE.TorusGeometry(0.142, 0.018, 10, 28));
    const dialFaceGeo = trackGeo(new THREE.CircleGeometry(0.136, 28));
    const plaqueGeo = trackGeo(new THREE.PlaneGeometry(0.23, 0.115));
    const lockAuraGeo = trackGeo(new THREE.PlaneGeometry(0.64, 0.64));
    const lockHitGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.68, 0.36));
    const lockHitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

    const padlockXs = [-0.46, 0.0, 0.46];
    const padlocks = [];
    const hitTargets = [];

    for (let pi = 0; pi < 3; pi++) {
      const px = padlockXs[pi];
      const lockAnchor = new THREE.Group();
      lockAnchor.position.set(px, 0.08, HALF + 0.082);
      padlocksGroup.add(lockAnchor);

      // Roman numeral plaque (I, II, III) mounted right above the clasp bar
      const plaqueTex = trackTex(createRomanPlaqueTexture(romanLabels[pi]));
      const plaqueMesh = new THREE.Mesh(
        plaqueGeo,
        trackMat(new THREE.MeshStandardMaterial({
          map: plaqueTex,
          roughness: 0.28,
          metalness: 0.6,
        })),
      );
      plaqueMesh.position.set(0, 0.59, -0.028);
      lockAnchor.add(plaqueMesh);

      // Brass hasp staple hooking the shackle to the clasp bar
      const haspLoop = new THREE.Mesh(haspLoopGeo, goldMat);
      haspLoop.rotation.y = Math.PI / 2;
      haspLoop.position.set(0, 0.37, -0.02);
      lockAnchor.add(haspLoop);

      // Shackle pivot (anchored at right leg base so when unlocked it pops UP & swings open!)
      const shacklePivot = new THREE.Group();
      shacklePivot.position.set(0.098, 0.20, 0);
      lockAnchor.add(shacklePivot);

      const arch = new THREE.Mesh(shackleArchGeo, shackleMat);
      arch.position.set(-0.098, 0.14, 0);
      shacklePivot.add(arch);

      const rightLeg = new THREE.Mesh(shackleLegGeo, shackleMat);
      rightLeg.position.set(0, 0.07, 0);
      shacklePivot.add(rightLeg);

      const leftLeg = new THREE.Mesh(shackleLegGeo, shackleMat);
      leftLeg.position.set(-0.196, 0.07, 0);
      shacklePivot.add(leftLeg);

      // Solid brass padlock body + dark bronze chamfer bevel
      const bodyGroup = new THREE.Group();
      lockAnchor.add(bodyGroup);
      bodyGroup.add(new THREE.Mesh(lockTrimGeo, darkBronzeMat));
      bodyGroup.add(new THREE.Mesh(lockBodyGeo, brassBodyMat));

      // Interactive front symbol dial medallion
      const dialPivot = new THREE.Group();
      dialPivot.position.set(0, -0.01, 0.068);
      bodyGroup.add(dialPivot);

      const dialRimMat = trackMat(new THREE.MeshStandardMaterial({
        color: 0xf7d67e,
        emissive: new THREE.Color(0xffc84a),
        emissiveIntensity: 0.14,
        roughness: 0.18,
        metalness: 0.92,
      }));
      dialPivot.add(new THREE.Mesh(dialRimGeo, dialRimMat));

      const dialFaceMat = trackMat(new THREE.MeshStandardMaterial({
        map: symTexturesLocked[startCode[pi]],
        emissive: new THREE.Color(0xffdc80),
        emissiveMap: symTexturesLocked[startCode[pi]],
        emissiveIntensity: 0.22,
        roughness: 0.24,
        metalness: 0.45,
      }));
      const dialFace = new THREE.Mesh(dialFaceGeo, dialFaceMat);
      dialFace.position.z = 0.004;
      dialPivot.add(dialFace);

      // Soft circular idle hint halo
      const auraMat = trackMat(new THREE.MeshBasicMaterial({
        map: lockHaloTex,
        color: 0xffd770,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      const aura = new THREE.Mesh(lockAuraGeo, auraMat);
      aura.position.set(0, 0.02, -0.042);
      lockAnchor.add(aura);

      const hit = new THREE.Mesh(lockHitGeo, lockHitMat);
      hit.position.set(0, 0.12, 0.04);
      hit.userData.padlockIndex = pi;
      lockAnchor.add(hit);
      hitTargets.push(hit);

      padlocks.push({
        id: pi,
        lockAnchor,
        bodyGroup,
        shacklePivot,
        dialPivot,
        dialRimMat,
        dialFaceMat,
        aura,
        auraMat,
        hit,
        currentSym: startCode[pi],
        targetSym: targetCode[pi],
        spinAnim: 0,
        poppedBurst: false,
      });
    }

    return {
      variant: 'padlocks',
      group,
      facePivots,
      padlocksGroup,
      padlocks,
      clueSealMats,
      topGuideMat,
      symTexturesLocked,
      symTexturesUnlocked,
      padlocksSolved: false,
      padlockUnlockT: 0,
      hitTargets,
    };
  }

  // =========================================================================
  // BUILDER 2B: Octagonal Amethyst Jewel Box ('ga') — 4-Gem Star Constellation
  // =========================================================================

  function buildBox2Octagon() {
    const group = new THREE.Group();

    const amethystTex = trackTex(createAmethystTexture());
    const ringGlowTex = trackTex(createRingGlowTexture());

    const amethystMat = trackMat(new THREE.MeshStandardMaterial({
      map: amethystTex,
      color: 0xe6c8ff,
      roughness: 0.16,
      metalness: 0.80,
      envMapIntensity: 1.75,
      side: THREE.DoubleSide,
    }));

    const roseGoldMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xe8b4a0,
      roughness: 0.20,
      metalness: 0.94,
      envMapIntensity: 1.65,
    }));

    const SIDES = 8;
    const R = 0.92;
    const H = 1.25;
    const HALF_H = H / 2;
    const apothem = R * Math.cos(Math.PI / SIDES); // ~0.850
    const faceW = 2 * R * Math.sin(Math.PI / SIDES); // ~0.704
    const wallT = 0.056;

    // Bottom octagonal base + rose-gold rim ring
    const baseShape = new THREE.Shape();
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * TWO_PI + Math.PI / SIDES;
      const x = Math.cos(a) * (R + 0.02);
      const y = Math.sin(a) * (R + 0.02);
      if (i === 0) baseShape.moveTo(x, y);
      else baseShape.lineTo(x, y);
    }
    baseShape.closePath();

    const baseGeo = trackGeo(new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.065,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.016,
      bevelSegments: 2,
    }));
    baseGeo.rotateX(Math.PI / 2);
    baseGeo.translate(0, -HALF_H + 0.02, 0);
    group.add(new THREE.Mesh(baseGeo, amethystMat));

    const baseTrimGeo = trackGeo(new THREE.CylinderGeometry(R + 0.055, R + 0.055, 0.055, SIDES));
    const baseTrim = new THREE.Mesh(baseTrimGeo, roseGoldMat);
    baseTrim.rotation.y = Math.PI / SIDES;
    baseTrim.position.y = -HALF_H - 0.032;
    group.add(baseTrim);

    // 8 Hinged Side Panels blooming outward like an 8-petal lotus!
    const panelGeo = trackGeo(new THREE.BoxGeometry(faceW - 0.026, H - 0.04, wallT));
    const hTrimGeo = trackGeo(new THREE.BoxGeometry(faceW + 0.012, 0.048, wallT + 0.03));
    const sidePivots = [];
    for (let i = 0; i < SIDES; i++) {
      const theta = (i / SIDES) * TWO_PI; // flat faces centered at N/E/S/W & diagonals
      const wrapper = new THREE.Group();
      wrapper.rotation.y = theta;
      group.add(wrapper);

      const pivot = new THREE.Group();
      pivot.position.set(0, -HALF_H, apothem);
      wrapper.add(pivot);

      const panel = new THREE.Mesh(panelGeo, amethystMat);
      panel.position.set(0, HALF_H, 0);
      pivot.add(panel);

      const topTrim = new THREE.Mesh(hTrimGeo, roseGoldMat);
      topTrim.position.set(0, H - 0.02, 0);
      pivot.add(topTrim);

      const botTrim = new THREE.Mesh(hTrimGeo, roseGoldMat);
      botTrim.position.set(0, 0.02, 0);
      pivot.add(botTrim);

      sidePivots.push(pivot);
    }

    // 8 Sculpted Rose-Gold Corner Pillars
    const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.040, 0.040, H + 0.04, 10));
    const capGeo = trackGeo(new THREE.SphereGeometry(0.056, 10, 10));
    const cornerPillars = [];
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * TWO_PI + Math.PI / SIDES;
      const pGroup = new THREE.Group();
      pGroup.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
      pGroup.add(new THREE.Mesh(pillarGeo, roseGoldMat));
      const topCap = new THREE.Mesh(capGeo, roseGoldMat);
      topCap.position.y = HALF_H + 0.02;
      pGroup.add(topCap);
      const botCap = new THREE.Mesh(capGeo, roseGoldMat);
      botCap.position.y = -HALF_H - 0.01;
      pGroup.add(botCap);
      group.add(pGroup);
      cornerPillars.push({ group: pGroup, angle: a });
    }

    // Octagonal Lid Group (lifts & spins open once all 4 constellation gems are lit!)
    const lidGroup = new THREE.Group();
    lidGroup.position.y = HALF_H + 0.02;
    group.add(lidGroup);

    const lidShape = new THREE.Shape();
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * TWO_PI + Math.PI / SIDES;
      const x = Math.cos(a) * (R + 0.045);
      const y = Math.sin(a) * (R + 0.045);
      if (i === 0) lidShape.moveTo(x, y);
      else lidShape.lineTo(x, y);
    }
    lidShape.closePath();

    const lidGeo = trackGeo(new THREE.ExtrudeGeometry(lidShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.022,
      bevelSegments: 2,
    }));
    lidGeo.rotateX(Math.PI / 2);
    lidGeo.translate(0, 0.075, 0);
    lidGroup.add(new THREE.Mesh(lidGeo, amethystMat));

    const lidRimGeo = trackGeo(new THREE.CylinderGeometry(R + 0.082, R + 0.082, 0.045, SIDES));
    const lidRim = new THREE.Mesh(lidRimGeo, roseGoldMat);
    lidRim.rotation.y = Math.PI / SIDES;
    lidRim.position.y = 0.02;
    lidGroup.add(lidRim);

    const lidTopSurfaceY = 0.098;

    // Subtle inscribed rose-gold compass ring on the lid
    const compassRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.51, 0.54, 40)),
      trackMat(new THREE.MeshBasicMaterial({
        color: 0xf4c2ad,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })),
    );
    compassRing.rotation.x = -Math.PI / 2;
    compassRing.position.y = lidTopSurfaceY + 0.004;
    lidGroup.add(compassRing);

    // Central Rose-Gold 8-Point Star Medallion
    const medallionGroup = new THREE.Group();
    medallionGroup.position.set(0, lidTopSurfaceY + 0.018, 0);
    lidGroup.add(medallionGroup);

    const medBezel = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.20, 0.028, 12, 32)),
      roseGoldMat,
    );
    medBezel.rotation.x = Math.PI / 2;
    medallionGroup.add(medBezel);

    const medDisc = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.19, 0.036, 24)),
      trackMat(new THREE.MeshStandardMaterial({
        color: 0x3b1558,
        roughness: 0.18,
        metalness: 0.85,
      })),
    );
    medallionGroup.add(medDisc);

    // Raised 8-point star spikes inside medallion
    const starShape = new THREE.Shape();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TWO_PI;
      const rr = i % 2 === 0 ? 0.175 : 0.062;
      const sx = Math.cos(a) * rr;
      const sy = Math.sin(a) * rr;
      if (i === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();
    const starGeo = trackGeo(new THREE.ExtrudeGeometry(starShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    }));
    starGeo.rotateX(Math.PI / 2);
    starGeo.translate(0, 0.038, 0);
    const medStarMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xffdfd0,
      emissive: new THREE.Color(0xffb88c),
      emissiveIntensity: 0.16,
      roughness: 0.14,
      metalness: 0.94,
    }));
    medallionGroup.add(new THREE.Mesh(starGeo, medStarMat));

    // 4 Faceted Simon Says Gems at S, E, N, W — each with its own jewel color & musical note!
    const gemDist = 0.56;
    const gemSpecs = [
      { id: 0, x: 0, z: gemDist,  baseHex: 0x6e1638, litHex: 0xff5c97, emissiveHex: 0xff2e7a, haloHex: 0xff77aa }, // S: Ruby Rose (C5)
      { id: 1, x: gemDist, z: 0,  baseHex: 0x704c10, litHex: 0xffd766, emissiveHex: 0xffb31a, haloHex: 0xffe082 }, // E: Solar Gold (E5)
      { id: 2, x: 0, z: -gemDist, baseHex: 0x12476b, litHex: 0x66dbff, emissiveHex: 0x1eb8ff, haloHex: 0x7ae2ff }, // N: Celestial Sapphire (G5)
      { id: 3, x: -gemDist, z: 0, baseHex: 0x105c44, litHex: 0x5ef2b6, emissiveHex: 0x18d68c, haloHex: 0x7ef7c6 }, // W: Royal Emerald (B5)
    ];

    // Smooth circular radial glow texture (reaches exact 0-alpha well before square edges -> zero boxy artifacts!)
    const gemHaloCanvas = document.createElement('canvas');
    gemHaloCanvas.width = 128;
    gemHaloCanvas.height = 128;
    const ghCtx = gemHaloCanvas.getContext('2d');
    const ghGrad = ghCtx.createRadialGradient(64, 64, 4, 64, 64, 58);
    ghGrad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
    ghGrad.addColorStop(0.38, 'rgba(255,255,255,0.45)');
    ghGrad.addColorStop(0.75, 'rgba(255,255,255,0.08)');
    ghGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ghCtx.fillStyle = ghGrad;
    ghCtx.fillRect(0, 0, 128, 128);
    const gemHaloTex = trackTex(new THREE.CanvasTexture(gemHaloCanvas));

    const gemGeo = trackGeo(new THREE.OctahedronGeometry(0.118, 0));
    const bezelTorusGeo = trackGeo(new THREE.TorusGeometry(0.125, 0.020, 10, 24));
    const bezelCupGeo = trackGeo(new THREE.CylinderGeometry(0.115, 0.138, 0.05, 8));
    const haloGeo = trackGeo(new THREE.PlaneGeometry(0.46, 0.46));
    haloGeo.rotateX(-Math.PI / 2);
    const hitGeo = trackGeo(new THREE.SphereGeometry(0.30, 10, 10));
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

    const gems = [];
    const levelBeams = [];
    const hitTargets = [];

    for (const spec of gemSpecs) {
      const holder = new THREE.Group();
      holder.position.set(spec.x, lidTopSurfaceY + 0.012, spec.z);
      lidGroup.add(holder);

      const cup = new THREE.Mesh(bezelCupGeo, roseGoldMat);
      cup.position.y = 0.02;
      holder.add(cup);

      const torus = new THREE.Mesh(bezelTorusGeo, roseGoldMat);
      torus.rotation.x = Math.PI / 2;
      torus.position.y = 0.045;
      holder.add(torus);

      const gemMat = trackMat(new THREE.MeshPhysicalMaterial({
        color: spec.baseHex,
        emissive: new THREE.Color(spec.emissiveHex),
        emissiveIntensity: 0.12,
        roughness: 0.08,
        metalness: 0.28,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 2.0,
      }));
      const gemMesh = new THREE.Mesh(gemGeo, gemMat);
      gemMesh.scale.set(0.95, 1.32, 0.95);
      gemMesh.position.y = 0.135;
      holder.add(gemMesh);

      const haloMat = trackMat(new THREE.MeshBasicMaterial({
        map: gemHaloTex,
        color: spec.haloHex,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.y = 0.024;
      holder.add(halo);

      // Level-progress golden ray anchored cleanly at the central medallion rim and growing outward to the gem bezel!
      const innerR = 0.21;
      const outerR = gemDist - 0.14;
      const beamLen = outerR - innerR;
      const beamPivot = new THREE.Group();
      const angFromCenter = Math.atan2(spec.x, spec.z);
      beamPivot.position.set(Math.sin(angFromCenter) * innerR, lidTopSurfaceY + 0.016, Math.cos(angFromCenter) * innerR);
      beamPivot.rotation.y = angFromCenter;
      lidGroup.add(beamPivot);

      const beamMat = trackMat(new THREE.MeshBasicMaterial({
        color: 0xffe4b8,
        transparent: true,
        opacity: 0.0,
      }));
      const beamGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.014, beamLen));
      beamGeo.translate(0, 0, beamLen * 0.5); // Pivot at z=0 so scale.z grows strictly outward!
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.scale.set(1, 1, 0.01);
      beamPivot.add(beam);
      levelBeams.push({ beam, beamMat, lit: false, litT: 0 });

      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.y = 0.12;
      hit.userData.gemIndex = spec.id;
      holder.add(hit);
      hitTargets.push(hit);

      gems.push({
        id: spec.id,
        spec,
        holder,
        gemMesh,
        gemMat,
        halo,
        haloMat,
        hit,
        flashT: 0,
        wrongShakeT: 0,
      });
    }

    return {
      variant: 'constellation',
      group,
      lidGroup,
      medallionGroup,
      medStarMat,
      sidePivots,
      cornerPillars,
      gems,
      levelBeams,
      hitTargets,
      // 4-Level Simon Says state machine
      simon: {
        sequence: [0, 2, 1, 3], // 4 distinct rounds: [S], [S,N], [S,N,E], [S,N,E,W]
        level: 1,               // current round 1..4
        mode: 'wait',           // 'wait' | 'playing' | 'input' | 'roundWin' | 'error' | 'done'
        timer: 0,
        playIdx: 0,
        playLit: false,
        inputIdx: 0,
      },
    };
  }

  // =========================================================================
  // BUILDER 2C: Hexagonal Graphite Vault ('s') — 3 Mechanical Rotating Locks
  // =========================================================================

  function buildBox2HexVault() {
    const group = new THREE.Group();

    const graphiteTex = trackTex(createGraphiteVaultTexture());
    const ringGlowTex = trackTex(createRingGlowTexture());

    const graphiteMat = trackMat(new THREE.MeshStandardMaterial({
      map: graphiteTex,
      color: 0xc8d4e8,
      roughness: 0.28,
      metalness: 0.88,
      envMapIntensity: 1.55,
      side: THREE.DoubleSide,
    }));

    const bronzeMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xd9a84e,
      roughness: 0.24,
      metalness: 0.94,
      envMapIntensity: 1.65,
    }));

    const SIDES = 6;
    const R = 0.94;
    const H = 1.36;
    const HALF_H = H / 2;
    const apothem = R * Math.cos(Math.PI / SIDES); // ~0.814
    const faceW = 2 * R * Math.sin(Math.PI / SIDES); // ~0.940
    const wallT = 0.068;

    // Bottom hexagonal plate + antique bronze-gold hex trim (vertices measured from +Z to align with face 0 facing +Z!)
    const baseShape = new THREE.Shape();
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * TWO_PI + Math.PI / SIDES;
      const x = Math.sin(a) * (R + 0.02);
      const y = Math.cos(a) * (R + 0.02);
      if (i === 0) baseShape.moveTo(x, y);
      else baseShape.lineTo(x, y);
    }
    baseShape.closePath();

    const baseGeo = trackGeo(new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.072,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
    }));
    baseGeo.rotateX(Math.PI / 2);
    baseGeo.translate(0, -HALF_H + 0.02, 0);
    group.add(new THREE.Mesh(baseGeo, graphiteMat));

    const baseTrim = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(R + 0.055, R + 0.055, 0.062, SIDES)),
      bronzeMat,
    );
    baseTrim.rotation.y = Math.PI / SIDES;
    baseTrim.position.y = -HALF_H - 0.036;
    group.add(baseTrim);

    // 6 Hinged Side Walls
    const panelGeo = trackGeo(new THREE.BoxGeometry(faceW - 0.026, H - 0.04, wallT));
    const hTrimGeo = trackGeo(new THREE.BoxGeometry(faceW + 0.012, 0.058, wallT + 0.032));
    const sidePivots = [];
    const faceWrappers = [];
    for (let i = 0; i < SIDES; i++) {
      const theta = (i / SIDES) * TWO_PI; // face 0 faces +Z directly!
      const wrapper = new THREE.Group();
      wrapper.rotation.y = theta;
      group.add(wrapper);

      const pivot = new THREE.Group();
      pivot.position.set(0, -HALF_H, apothem);
      wrapper.add(pivot);

      const panel = new THREE.Mesh(panelGeo, graphiteMat);
      panel.position.set(0, HALF_H, 0);
      pivot.add(panel);

      const topTrim = new THREE.Mesh(hTrimGeo, bronzeMat);
      topTrim.position.set(0, H - 0.025, 0);
      pivot.add(topTrim);

      const botTrim = new THREE.Mesh(hTrimGeo, bronzeMat);
      botTrim.position.set(0, 0.025, 0);
      pivot.add(botTrim);

      sidePivots.push(pivot);
      faceWrappers.push(pivot);
    }

    // 6 Sculpted Antique Bronze-Gold Vertical Ribs at vertices (measured from +Z!)
    const ribGeo = trackGeo(new THREE.BoxGeometry(0.088, H + 0.06, 0.088));
    const vertexRibs = [];
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * TWO_PI + Math.PI / SIDES;
      const rib = new THREE.Mesh(ribGeo, bronzeMat);
      rib.position.set(Math.sin(a) * R, 0, Math.cos(a) * R);
      rib.rotation.y = a + Math.PI / 4;
      group.add(rib);
      vertexRibs.push({ mesh: rib, angle: a });
    }

    // Hexagonal Vault Lid (lifts & spins cleanly when all 3 mechanical locks open!)
    const lidGroup = new THREE.Group();
    lidGroup.position.y = HALF_H + 0.02;
    group.add(lidGroup);

    const lidShape = new THREE.Shape();
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * TWO_PI + Math.PI / SIDES;
      const x = Math.sin(a) * (R + 0.042);
      const y = Math.cos(a) * (R + 0.042);
      if (i === 0) lidShape.moveTo(x, y);
      else lidShape.lineTo(x, y);
    }
    lidShape.closePath();

    const lidGeo = trackGeo(new THREE.ExtrudeGeometry(lidShape, {
      depth: 0.082,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.022,
      bevelSegments: 2,
    }));
    lidGeo.rotateX(Math.PI / 2);
    lidGeo.translate(0, 0.082, 0);
    lidGroup.add(new THREE.Mesh(lidGeo, graphiteMat));

    const lidRim = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(R + 0.08, R + 0.08, 0.048, SIDES)),
      bronzeMat,
    );
    lidRim.rotation.y = Math.PI / SIDES;
    lidRim.position.y = 0.022;
    lidGroup.add(lidRim);

    // Spoked vault wheel medallion on top lid
    const wheelGroup = new THREE.Group();
    wheelGroup.position.y = 0.118;
    lidGroup.add(wheelGroup);
    const wheelRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.42, 0.032, 10, 32)), bronzeMat);
    wheelRing.rotation.x = Math.PI / 2;
    wheelGroup.add(wheelRing);
    for (let sp = 0; sp < 3; sp++) {
      const spoke = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.024, 0.036)), bronzeMat);
      spoke.rotation.y = (sp / 3) * Math.PI;
      wheelGroup.add(spoke);
    }
    const wheelHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.055, 6)), bronzeMat);
    wheelGroup.add(wheelHub);

    // 3 Orientation status bar indicators on the top lid (aligned radially for Vertical-target faces
    // and tangentially for Horizontal-target faces, glowing amber when misaligned vs ice-blue when aligned!)
    const targetVerticals = [true, false, true];   // Face 0: Vertical (|), Face 2: Horizontal (-), Face 4: Vertical (|)
    const initialVerticals = [false, false, true]; // Start: [H (misaligned), H (aligned), V (aligned)] -> 3 clean coupled steps!
    const lidBarGeo = trackGeo(new THREE.BoxGeometry(0.056, 0.024, 0.165));
    const lidBarFrameGeo = trackGeo(new THREE.BoxGeometry(0.088, 0.018, 0.195));
    const lidLeds = [];

    for (let li = 0; li < 3; li++) {
      const fAngle = ((li * 2) / SIDES) * TWO_PI; // faces 0, 2, 4
      const aligned = initialVerticals[li] === targetVerticals[li];
      const ledMat = trackMat(new THREE.MeshStandardMaterial({
        color: aligned ? 0x72dcff : 0xf59e0b,
        emissive: new THREE.Color(aligned ? 0x46c8ff : 0xf59e0b),
        emissiveIntensity: aligned ? 1.0 : 0.65,
        roughness: 0.16,
        metalness: 0.25,
      }));
      const ledPosX = Math.sin(fAngle) * 0.62;
      const ledPosZ = Math.cos(fAngle) * 0.62;
      const barRotY = fAngle + (targetVerticals[li] ? 0 : Math.PI / 2);

      const frame = new THREE.Mesh(lidBarFrameGeo, bronzeMat);
      frame.position.set(ledPosX, 0.104, ledPosZ);
      frame.rotation.y = barRotY;
      lidGroup.add(frame);

      const barMesh = new THREE.Mesh(lidBarGeo, ledMat);
      barMesh.position.set(ledPosX, 0.114, ledPosZ);
      barMesh.rotation.y = barRotY;
      lidGroup.add(barMesh);
      lidLeds.push(ledMat);
    }

    // 3 Lateral Vertical/Horizontal Alignment Dials (Ruletas) on alternating faces (0 deg, 120 deg, 240 deg)
    // Gentle gear coupling (invertible over Z2^3): Ruleta 0 flips {0,1}, Ruleta 1 flips {1,2}, Ruleta 2 flips {2}!
    const lockFaces = [0, 2, 4];
    const leverCouplings = [
      [0, 1],
      [1, 2],
      [2],
    ];
    const bezelGeo = trackGeo(new THREE.TorusGeometry(0.285, 0.036, 12, 32));
    const backDiscGeo = trackGeo(new THREE.CylinderGeometry(0.265, 0.275, 0.038, 28));
    backDiscGeo.rotateX(Math.PI / 2);
    // Wall target alignment rail brackets + recessed glowing groove strips (Vertical | vs Horizontal -)
    const railBaseGeo = trackGeo(new THREE.BoxGeometry(0.092, 0.155, 0.030));
    const railGlowGeo = trackGeo(new THREE.BoxGeometry(0.034, 0.140, 0.038));
    // Precision rotating dial crossbar (rotates cleanly 90 deg between Vertical 0 and Horizontal PI/2!)
    const dialBarGeo = trackGeo(new THREE.BoxGeometry(0.092, 0.50, 0.046));
    const dialStripGeo = trackGeo(new THREE.BoxGeometry(0.034, 0.44, 0.054));
    const dialEndLugGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.054, 14));
    dialEndLugGeo.rotateX(Math.PI / 2);
    const hubCapGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.115, 0.062, 16));
    hubCapGeo.rotateX(Math.PI / 2);
    const coreGeo = trackGeo(new THREE.CircleGeometry(0.068, 24));
    const auraGeo = trackGeo(new THREE.PlaneGeometry(0.92, 0.92));
    const hitGeo = trackGeo(new THREE.SphereGeometry(0.46, 12, 12));
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

    const dials = [];
    const hitTargets = [];

    for (let di = 0; di < lockFaces.length; di++) {
      const fIdx = lockFaces[di];
      const facePivot = faceWrappers[fIdx];
      const targetV = targetVerticals[di];
      const startV = initialVerticals[di];
      const startAligned = startV === targetV;

      const dialAnchor = new THREE.Group();
      dialAnchor.position.set(0, HALF_H, wallT * 0.5 + 0.012);
      facePivot.add(dialAnchor);

      // Backing plate & outer bronze-gold bezel
      const backDisc = new THREE.Mesh(
        backDiscGeo,
        trackMat(new THREE.MeshStandardMaterial({
          color: 0x111622,
          roughness: 0.36,
          metalness: 0.85,
        })),
      );
      dialAnchor.add(backDisc);

      const bezel = new THREE.Mesh(bezelGeo, bronzeMat);
      bezel.position.z = 0.022;
      dialAnchor.add(bezel);

      // Target orientation alignment rails carved on the wall (top+bottom for Vertical |, left+right for Horizontal -)
      const tickMat = trackMat(new THREE.MeshStandardMaterial({
        color: startAligned ? 0x72dcff : 0xf59e0b,
        emissive: new THREE.Color(startAligned ? 0x46c8ff : 0xf59e0b),
        emissiveIntensity: startAligned ? 0.92 : 0.32,
        roughness: 0.22,
        metalness: 0.4,
      }));
      const railGroup = new THREE.Group();
      railGroup.rotation.z = targetV ? 0 : Math.PI / 2;
      dialAnchor.add(railGroup);

      for (const sgn of [1, -1]) {
        const rb = new THREE.Mesh(railBaseGeo, bronzeMat);
        rb.position.set(0, sgn * 0.365, 0.022);
        railGroup.add(rb);
        const rg = new THREE.Mesh(railGlowGeo, tickMat);
        rg.position.set(0, sgn * 0.365, 0.028);
        railGroup.add(rg);
      }

      // Precision rotating crossbar dial (0 rad = Vertical |, PI/2 rad = Horizontal -)
      const leverPivot = new THREE.Group();
      leverPivot.position.z = 0.044;
      leverPivot.rotation.z = startV ? 0 : Math.PI / 2;
      dialAnchor.add(leverPivot);

      leverPivot.add(new THREE.Mesh(dialBarGeo, bronzeMat));

      const tipTop = new THREE.Mesh(dialEndLugGeo, bronzeMat);
      tipTop.position.y = 0.22;
      leverPivot.add(tipTop);

      const tipBot = new THREE.Mesh(dialEndLugGeo, bronzeMat);
      tipBot.position.y = -0.22;
      leverPivot.add(tipBot);

      const hubCap = new THREE.Mesh(hubCapGeo, bronzeMat);
      hubCap.position.z = 0.012;
      leverPivot.add(hubCap);

      // Luminous centerline bar strip + central jewel core (amber = misaligned, ice-blue = aligned with rails!)
      const coreMat = trackMat(new THREE.MeshStandardMaterial({
        color: startAligned ? 0x72dcff : 0xf59e0b,
        emissive: new THREE.Color(startAligned ? 0x46c8ff : 0xf59e0b),
        emissiveIntensity: startAligned ? 1.0 : 0.65,
        roughness: 0.14,
        metalness: 0.2,
      }));
      const stripMesh = new THREE.Mesh(dialStripGeo, coreMat);
      stripMesh.position.z = 0.008;
      leverPivot.add(stripMesh);

      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.position.z = 0.048;
      leverPivot.add(coreMesh);

      // Soft blinking glow aura (shows after 5s idle on the optimal ruleta to rotate!)
      const auraMat = trackMat(new THREE.MeshBasicMaterial({
        map: ringGlowTex,
        color: 0xffc85a,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      const aura = new THREE.Mesh(auraGeo, auraMat);
      aura.position.z = 0.036;
      dialAnchor.add(aura);

      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.z = 0.08;
      hit.userData.dialIndex = di;
      dialAnchor.add(hit);
      hitTargets.push(hit);

      dials.push({
        id: di,
        dialAnchor,
        leverPivot,
        coreMat,
        tickMat,
        lidLedMat: lidLeds[di],
        aura,
        auraMat,
        hit,
        coupled: leverCouplings[di],
        targetVertical: targetV,
        isVertical: startV,
        unlocked: startAligned,
        animAngle: startV ? 0 : Math.PI / 2,
        flashT: 0,
      });
    }

    return {
      variant: 'dials',
      group,
      lidGroup,
      wheelGroup,
      wheelTargetRot: 0,
      sidePivots,
      vertexRibs,
      dials,
      hitTargets,
    };
  }

  // =========================================================================
  // BUILDER 3: Hermetically Closed 3D Luxury Envelope (Sides + Bottom Sealed!)
  // =========================================================================

  function buildEnvelope(profile) {
    const group = new THREE.Group();

    const ivoryTex = createIvoryPaperTextures();
    trackTex(ivoryTex.map);
    trackTex(ivoryTex.bumpMap);
    const goldLiningTex = createGoldLiningTexture();
    trackTex(goldLiningTex);
    const waxTex = createWaxSealTexture(profile?.initial || 'G');
    trackTex(waxTex);

    const ivoryMat = trackMat(new THREE.MeshStandardMaterial({
      map: ivoryTex.map,
      bumpMap: ivoryTex.bumpMap,
      bumpScale: 0.014,
      roughness: 0.72,
      metalness: 0.02,
      envMapIntensity: 0.42,
    }));

    const liningMat = trackMat(new THREE.MeshStandardMaterial({
      map: goldLiningTex,
      roughness: 0.28,
      metalness: 0.88,
      envMapIntensity: 1.45,
      side: THREE.DoubleSide,
    }));

    const goldTrimMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xd4a644,
      roughness: 0.24,
      metalness: 0.92,
      envMapIntensity: 1.5,
    }));

    const waxMatFront = trackMat(new THREE.MeshStandardMaterial({
      map: waxTex,
      roughness: 0.36,
      metalness: 0.10,
      envMapIntensity: 0.75,
    }));

    const waxMatSide = trackMat(new THREE.MeshStandardMaterial({
      color: 0x8a0f22,
      roughness: 0.28,
      metalness: 0.14,
    }));

    const W = ENV_W;
    const H = ENV_H;
    const HW = W / 2;       // 1.60
    const HH = H / 2;       // 1.04
    const HALF_D = ENV_DEPTH / 2; // 0.086
    const WALL = ENV_WALL_T;      // 0.024
    const FLAP_LEN = 1.24;

    // 1. Solid Back Wall: inset slightly inside left/right/bottom walls to prevent corner z-fighting
    const backGeo = trackGeo(new THREE.BoxGeometry(W - WALL * 1.9, H - WALL * 0.95, WALL));
    const backWall = new THREE.Mesh(backGeo, ivoryMat);
    backWall.position.set(0, WALL * 0.45, -HALF_D + WALL / 2);
    group.add(backWall);

    // Gold diamond-lattice inner lining on inside of back wall facing +Z
    const innerLining = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(W - WALL * 1.95, H - WALL * 1.95)),
      liningMat,
    );
    innerLining.position.set(0, WALL * 0.45, -HALF_D + WALL + 0.002);
    group.add(innerLining);

    // 2. SOLID LEFT SIDE WALL: seals back panel to front panel hermetically!
    //    Spans x: [-HW, -HW + WALL], y: [-HH, +HH], z: [-HALF_D, +HALF_D]
    const sideWallGeo = trackGeo(new THREE.BoxGeometry(WALL, H, ENV_DEPTH));
    const leftWall = new THREE.Mesh(sideWallGeo, ivoryMat);
    leftWall.position.set(-HW + WALL / 2, 0, 0);
    group.add(leftWall);

    // 3. SOLID RIGHT SIDE WALL: seals back panel to front panel hermetically!
    const rightWall = new THREE.Mesh(sideWallGeo, ivoryMat);
    rightWall.position.set(HW - WALL / 2, 0, 0);
    group.add(rightWall);

    // 4. SOLID BOTTOM WALL: seals back panel to front panel hermetically!
    const bottomWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(W - WALL * 1.9, WALL, ENV_DEPTH)),
      ivoryMat,
    );
    bottomWall.position.set(0, -HH + WALL / 2, 0);
    group.add(bottomWall);

    // Subtle luxury gold foil edge trim along the outer side & bottom seams
    const sideTrimGeo = trackGeo(new THREE.BoxGeometry(0.006, H - 0.01, 0.016));
    const leftTrim = new THREE.Mesh(sideTrimGeo, goldTrimMat);
    leftTrim.position.set(-HW - 0.001, 0, 0);
    group.add(leftTrim);
    const rightTrim = new THREE.Mesh(sideTrimGeo, goldTrimMat);
    rightTrim.position.set(HW + 0.001, 0, 0);
    group.add(rightTrim);
    const botTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(W + 0.004, 0.006, 0.016)),
      goldTrimMat,
    );
    botTrim.position.set(0, -HH - 0.001, 0);
    group.add(botTrim);

    // 5. Front Pocket Panels: outer face reaches z = +HALF_D (+0.086),
    //    inner face starts at z = +0.062 -> cavity depth = [-0.060, +0.062] = 0.122!
    const makeTriangleGeo = (pts, depth) => {
      const sh = new THREE.Shape();
      sh.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
      sh.closePath();
      return trackGeo(new THREE.ExtrudeGeometry(sh, {
        depth,
        bevelEnabled: false,
      }));
    };

    const leftFlap = new THREE.Mesh(
      makeTriangleGeo([[-HW, -HH], [-HW, HH], [0.16, -0.02]], 0.016),
      ivoryMat,
    );
    leftFlap.position.z = HALF_D - 0.024; // [0.062, 0.078]
    group.add(leftFlap);

    const rightFlap = new THREE.Mesh(
      makeTriangleGeo([[HW, -HH], [HW, HH], [-0.16, -0.02]], 0.016),
      ivoryMat,
    );
    rightFlap.position.z = HALF_D - 0.020; // [0.066, 0.082]
    group.add(rightFlap);

    const botFlap = new THREE.Mesh(
      makeTriangleGeo([[-HW, -HH], [HW, -HH], [0, 0.22]], 0.014),
      ivoryMat,
    );
    botFlap.position.z = HALF_D - 0.014; // [0.072, 0.086]
    group.add(botFlap);

    // Crisp gold hairline trim on the front V-pocket & outer perimeter
    const vLineGeo = trackGeo(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-HW + 0.01, -HH + 0.01, HALF_D + 0.002),
      new THREE.Vector3(0, 0.22, HALF_D + 0.002),
      new THREE.Vector3(HW - 0.01, -HH + 0.01, HALF_D + 0.002),
    ]));
    group.add(new THREE.Line(vLineGeo, trackMat(new THREE.LineBasicMaterial({ color: 0xc99632 }))));

    // Open U-shaped gold hairline trim (left -> bottom -> right, NO top line crossing the open mouth)
    const perimGeo = trackGeo(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-HW + 0.018, HH - 0.018, HALF_D + 0.002),
      new THREE.Vector3(-HW + 0.018, -HH + 0.018, HALF_D + 0.002),
      new THREE.Vector3(HW - 0.018, -HH + 0.018, HALF_D + 0.002),
      new THREE.Vector3(HW - 0.018, HH - 0.018, HALF_D + 0.002),
    ]));
    group.add(new THREE.Line(perimGeo, trackMat(new THREE.LineBasicMaterial({ color: 0xd4a644, transparent: true, opacity: 0.55 }))));

    // Top crease lip (seals top edge visually while closed; folds flat/fades smoothly when opening)
    const topEdgeCapMat = ivoryMat.clone();
    trackMat(topEdgeCapMat);
    const topEdgeCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(W - WALL * 0.6, 0.018, ENV_DEPTH)),
      topEdgeCapMat,
    );
    topEdgeCap.position.set(0, HH - 0.006, 0);
    group.add(topEdgeCap);

    // 6. Hinged Top Triangular Flap (starts at z = +HALF_D, swings +0.92*PI up & behind z < -HALF_D!)
    const flapPivot = new THREE.Group();
    flapPivot.position.set(0, HH, HALF_D + 0.002);
    group.add(flapPivot);

    const topOuter = new THREE.Mesh(
      makeTriangleGeo([[-HW, 0], [HW, 0], [0, -FLAP_LEN]], 0.014),
      ivoryMat,
    );
    flapPivot.add(topOuter);

    const topInner = new THREE.Mesh(
      makeTriangleGeo([[-HW + 0.07, -0.02], [HW - 0.07, -0.02], [0, -FLAP_LEN + 0.10]], 0.008),
      liningMat,
    );
    topInner.position.z = -0.009;
    flapPivot.add(topInner);

    // 7. Sculpted Crimson Embossed Wax Seal with profile.initial
    const sealGroup = new THREE.Group();
    sealGroup.position.set(0, -FLAP_LEN + 0.04, 0.036);
    flapPivot.add(sealGroup);

    const waxRingShape = new THREE.Shape();
    const waxPts = 36;
    for (let i = 0; i < waxPts; i++) {
      const a = (i / waxPts) * TWO_PI;
      const r = 0.34 + Math.sin(a * 7) * 0.02 + Math.cos(a * 5) * 0.015;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) waxRingShape.moveTo(x, y);
      else waxRingShape.lineTo(x, y);
    }
    waxRingShape.closePath();
    const waxBaseGeo = trackGeo(new THREE.ExtrudeGeometry(waxRingShape, {
      depth: 0.056,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: 2,
    }));

    const intactWaxGroup = new THREE.Group();
    intactWaxGroup.add(new THREE.Mesh(waxBaseGeo, waxMatSide));
    const waxFace = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.30, 32)), waxMatFront);
    waxFace.position.z = 0.076;
    intactWaxGroup.add(waxFace);
    sealGroup.add(intactWaxGroup);

    const buildWaxHalfGeo = (side) => {
      const sh = new THREE.Shape();
      const startA = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      const endA = side < 0 ? (3 * Math.PI) / 2 : Math.PI / 2;
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const a = startA + (i / steps) * (endA - startA);
        const r = 0.33 + Math.sin(a * 7) * 0.018 + Math.cos(a * 5) * 0.014;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) sh.moveTo(x, y);
        else sh.lineTo(x, y);
      }
      const crackPts = [
        [0.018 * side, side < 0 ? -0.22 : 0.22],
        [-0.03 * side, side < 0 ? -0.07 : 0.07],
        [0.032 * side, side < 0 ? 0.06 : -0.06],
        [-0.015 * side, side < 0 ? 0.20 : -0.20],
      ];
      for (const [cx, cy] of crackPts) sh.lineTo(cx, cy);
      sh.closePath();
      return trackGeo(new THREE.ExtrudeGeometry(sh, {
        depth: 0.056,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.012,
        bevelSegments: 2,
      }));
    };

    const waxBreakGroup = new THREE.Group();
    waxBreakGroup.position.set(0, HH - FLAP_LEN + 0.04, HALF_D + 0.045);
    group.add(waxBreakGroup);

    const waxLeftHalf = new THREE.Mesh(buildWaxHalfGeo(-1), waxMatSide);
    waxLeftHalf.visible = false;
    waxBreakGroup.add(waxLeftHalf);

    const waxRightHalf = new THREE.Mesh(buildWaxHalfGeo(1), waxMatSide);
    waxRightHalf.visible = false;
    waxBreakGroup.add(waxRightHalf);

    const haloMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffd770,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    }));
    const waxHalo = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.36, 0.45, 32)), haloMat);
    waxHalo.position.z = 0.018;
    sealGroup.add(waxHalo);

    const envHit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(W + 0.45, H + 0.7, 0.65)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    group.add(envHit);

    return {
      group,
      flapPivot,
      topEdgeCap,
      topEdgeCapMat,
      intactWaxGroup,
      waxFace,
      waxHalo,
      haloMat,
      waxLeftHalf,
      waxRightHalf,
      envHit,
      dims: { W, H, HW, HH, HALF_D, FLAP_LEN },
    };
  }

  // =========================================================================
  // BUILDER 4: Thick Brushed-Gold 3D Scratch Card (3.10 x 2.00 x 0.092)
  // =========================================================================

  function buildScratchCard(profile) {
    const group = new THREE.Group();

    const goldBump = trackTex(createBrushedGoldBumpTexture());
    const goldFrameMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xf4c75c,
      bumpMap: goldBump,
      bumpScale: 0.008,
      roughness: 0.21,
      metalness: 0.94,
      envMapIntensity: 1.75,
    }));

    const cardBodyGeo = createScratchCardGeometry(
      SCRATCH_CARD_W,
      SCRATCH_CARD_H,
      SCRATCH_CARD_DEPTH,
      0.16,
      0.012,
    );
    const cardBodyMesh = new THREE.Mesh(cardBodyGeo, goldFrameMat);
    group.add(cardBodyMesh);

    const padW = SCRATCH_CARD_W - 0.22;
    const padH = SCRATCH_CARD_H - 0.22;
    const bezelBorderGeo = trackGeo(new THREE.PlaneGeometry(padW + 0.06, padH + 0.06));
    const bezelBorderMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x3b2408,
      roughness: 0.45,
      metalness: 0.72,
    }));

    // Local z offsets fit strictly inside envelope cavity ([-0.062, +0.062]) when scaled 0.78!
    const faceZ = SCRATCH_CARD_DEPTH / 2 + 0.015; // 0.061 * 0.78 = 0.0476 < 0.062
    const frontBezel = new THREE.Mesh(bezelBorderGeo, bezelBorderMat);
    frontBezel.position.z = faceZ - 0.002;
    group.add(frontBezel);

    const backBezel = new THREE.Mesh(bezelBorderGeo, bezelBorderMat);
    backBezel.rotation.y = Math.PI;
    backBezel.position.z = -(faceZ - 0.002);
    group.add(backBezel);

    const TEX_W = 1024;
    const TEX_H = 640;

    function createFaceSurface(variant) {
      // Single-sided scratch card: front directly reveals the Paulo Londra concert prize under gold foil;
      // back is the decorative royal SS. MM. crest reverse!
      const underCanvas = createCanvas(TEX_W, TEX_H);
      if (variant === 'front') paintBackUnderCanvas(underCanvas, profile);
      else paintFrontUnderCanvas(underCanvas);

      const foilCanvas = createCanvas(TEX_W, TEX_H);
      const foilCtx = foilCanvas.getContext('2d', { willReadFrequently: true });
      if (variant === 'front') {
        paintScratchFoilCanvas(foilCtx, TEX_W, TEX_H, 'front', profile);
      } else {
        foilCtx.clearRect(0, 0, TEX_W, TEX_H);
      }

      const compCanvas = createCanvas(TEX_W, TEX_H);
      const compCtx = compCanvas.getContext('2d');

      const tex = trackTex(new THREE.CanvasTexture(compCanvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;

      let touched = false;
      let currentAlpha = 1;

      const recomposite = (foilAlpha = currentAlpha) => {
        currentAlpha = foilAlpha;
        compCtx.clearRect(0, 0, TEX_W, TEX_H);
        compCtx.drawImage(underCanvas, 0, 0);
        if (foilAlpha > 0.005) {
          compCtx.save();
          compCtx.globalAlpha = clamp(foilAlpha, 0, 1);
          compCtx.drawImage(foilCanvas, 0, 0);
          compCtx.restore();
        }
        tex.needsUpdate = true;
      };

      const eraseCircle = (cx, cy, radius = 56) => {
        touched = true;
        foilCtx.save();
        foilCtx.globalCompositeOperation = 'destination-out';
        foilCtx.beginPath();
        foilCtx.arc(cx, cy, radius, 0, TWO_PI);
        foilCtx.fill();
        foilCtx.restore();
      };

      const eraseStroke = (x1, y1, x2, y2, width = 112) => {
        touched = true;
        foilCtx.save();
        foilCtx.globalCompositeOperation = 'destination-out';
        foilCtx.lineCap = 'round';
        foilCtx.lineJoin = 'round';
        foilCtx.lineWidth = width;
        foilCtx.beginPath();
        foilCtx.moveTo(x1, y1);
        foilCtx.lineTo(x2, y2);
        foilCtx.stroke();
        foilCtx.restore();
      };

      const measureRatio = () => {
        const x0 = Math.floor(TEX_W * 0.06);
        const y0 = Math.floor(TEX_H * 0.06);
        const sw = Math.floor(TEX_W * 0.88);
        const sh = Math.floor(TEX_H * 0.88);
        const data = foilCtx.getImageData(x0, y0, sw, sh).data;
        let total = 0;
        let erased = 0;
        const step = 8;
        for (let y = 0; y < sh; y += step) {
          const row = y * sw * 4;
          for (let x = 0; x < sw; x += step) {
            total++;
            if (data[row + x * 4 + 3] < 90) erased++;
          }
        }
        return total > 0 ? erased / total : 0;
      };

      const repaintFonts = () => {
        if (variant === 'front') paintBackUnderCanvas(underCanvas, profile);
        else paintFrontUnderCanvas(underCanvas);
        if (variant === 'front' && !touched) {
          paintScratchFoilCanvas(foilCtx, TEX_W, TEX_H, 'front', profile);
        }
        recomposite(currentAlpha);
      };

      recomposite(1);

      return {
        foilCtx,
        tex,
        recomposite,
        eraseCircle,
        eraseStroke,
        measureRatio,
        repaintFonts,
      };
    }

    const frontSurface = createFaceSurface('front');
    const backSurface = createFaceSurface('back');

    const padGeo = trackGeo(new THREE.PlaneGeometry(padW, padH));

    const frontPadMat = trackMat(new THREE.MeshStandardMaterial({
      map: frontSurface.tex,
      roughness: 0.30,
      metalness: 0.32,
      envMapIntensity: 1.05,
    }));
    const frontMesh = new THREE.Mesh(padGeo, frontPadMat);
    frontMesh.position.z = faceZ;
    group.add(frontMesh);

    const backPadMat = trackMat(new THREE.MeshStandardMaterial({
      map: backSurface.tex,
      roughness: 0.28,
      metalness: 0.30,
      envMapIntensity: 1.12,
    }));
    const backMesh = new THREE.Mesh(padGeo, backPadMat);
    backMesh.rotation.y = Math.PI;
    backMesh.position.z = -faceZ;
    group.add(backMesh);

    return {
      group,
      frontMesh,
      backMesh,
      frontSurface,
      backSurface,
      cardBodyMesh,
      repaintFonts: () => {
        frontSurface.repaintFonts();
        backSurface.repaintFonts();
      },
    };
  }

  // =========================================================================
  // MAIN SEAMLESS ONE-SHOT SEQUENCE CONTROLLER
  // =========================================================================

  function startSequence(profile = {}, callbacks = {}) {
    clearSequence();
    const myToken = seqToken;

    const { onPhaseChange, onSfx, onComplete, onUserInteract } = callbacks;
    const variant = getVariantKey(profile);
    const theme = getVariantTheme(variant);

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Build all 4 nested physical objects ONCE in the exact same 3D scene!
    const box1 = buildBox1(profile, variant);
    const box2 = variant === 'ga'
      ? buildBox2Octagon()
      : variant === 's'
        ? buildBox2HexVault()
        : buildBox2();
    const env = buildEnvelope(profile);
    const card = buildScratchCard(profile);

    // True Russian-doll physical nesting:
    //   rootGroup -> box1 -> box2 -> env -> card
    rootGroup.add(box1.group);

    box2.group.scale.setScalar(variant === 's' ? 0.48 : variant === 'ga' ? 0.50 : 0.55);
    box2.group.position.set(0, variant === 'g' ? -0.22 : -0.20, 0);
    box1.group.add(box2.group);

    env.group.scale.setScalar(0.36);
    env.group.position.set(0, 0, 0);
    box2.group.add(env.group);

    card.group.scale.setScalar(ENV_INNER_CARD_SCALE);
    card.group.position.set(0, -0.06, 0);
    env.group.add(card.group);

    // If web fonts finish loading slightly after start, refresh crisp Canvas text safely
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(() => {
        if (disposed || myToken !== seqToken) return;
        box1.repaintFonts();
        card.repaintFonts();
      });
    }

    // Faders for seamless cross-dissolve exit during handoffs
    let box1Fader = null;
    let box2Fader = null;
    let envFader = null;

    // Initial Box 1 camera & orbit setup
    const b1Goal = getBox1CameraGoal(variant);
    camGoalPos.copy(b1Goal.camPos);
    camGoalLook.copy(b1Goal.lookPos);
    camera.position.copy(camGoalPos);
    camTarget.copy(camGoalLook);

    orbit.rotX = variant === 'ga' ? 0.30 : 0.26;
    orbit.targetX = orbit.rotX;
    orbit.rotY = variant === 's' ? -0.52 : -0.45;
    orbit.targetY = orbit.rotY;
    orbit.velX = orbit.velY = 0;
    orbit.minX = -0.30;
    orbit.maxX = 0.88;
    orbit.autoSpin = 0.14;

    shadowMesh.position.set(0, -1.20, 0);
    shadowMesh.scale.set(0.95, 0.95, 1);
    shadowMat.opacity = 0.66;

    // Sequence state machine
    let phase = 'box1';
    // Possible phases:
    //   'box1' -> 'trans_b1_b2' -> 'box2' -> 'trans_b2_env'
    //   -> 'envelope' -> 'envelopeOpen' -> 'trans_env_scratch'
    //   -> 'scratchFront' -> 'scratchFrontRevealed' -> 'scratchFlip'
    //   -> 'scratchBack' -> 'scratchBackRevealed'

    // Box 1 internal state
    let box1Step = 0;
    let ribbonsFlying = false;
    let ribbonT = 0;
    let ribbonDustTimer = 0;
    let box1ShakeT = 0;
    let lidT = 0;

    // Transition B1 -> B2
    let transT = 0;
    const tStartPos = new THREE.Vector3();
    const tStartQuat = new THREE.Quaternion();
    const tTargetQuat = new THREE.Quaternion();
    const tStartScale = new THREE.Vector3();
    const tEndScale = new THREE.Vector3();
    let detachedInPhase = false;

    // Box 2 internal state
    let box2Broken = 0;
    let box2ShakeT = 0;
    let box2UnfoldT = 0;
    let box2HintElapsed = 0;

    // Envelope internal state
    let envOpenT = 0;
    let waxBreakT = 0;
    let envPullT = 0;

    // Scratch Card internal state
    let scratchFlipped = false;
    let flipT = 0;
    let frontCleared = false;
    let backCleared = false;
    let frontFadeT = 0;
    let backFadeT = 0;
    let celebrateT = 0;
    let advFrontCount = 0;
    let advBackCount = 0;
    let tiltX = 0;
    let tiltY = 0;
    let targetTiltX = 0.03;
    let targetTiltY = -0.04;
    let isScratching = false;
    let isTiltDragging = false;
    let lastPx = 0;
    let lastPy = 0;
    let lastTiltClientX = 0;
    let lastTiltClientY = 0;
    let scratchDownX = 0;
    let scratchDownY = 0;
    let lastSampleTime = 0;
    let lastSfxTime = 0;
    let swipeFlipSent = false;
    let frontRevealedAt = 0;
    let pointerDownAfterReveal = false;

    function getActiveCardMesh() {
      return scratchFlipped ? card.backMesh : card.frontMesh;
    }

    function getActiveCardSurface() {
      return scratchFlipped ? card.backSurface : card.frontSurface;
    }

    function emitFoilFlakes(worldPoint, isBack, count = 7) {
      const colors = isBack
        ? [0xe6f6ff, 0x80caff, 0xffe89e, 0xffffff]
        : [0xfff5cb, 0xffd96c, 0xf2b538, 0xffffff];
      spawnBurst(worldPoint, {
        count,
        colors,
        speed: 1.9,
        upBias: 0.75,
        gravity: 3.4,
        life: 0.62,
        spread: 0.12,
        zBias: 1.1,
      });
    }

    function maybePlayScratchSfx() {
      const now = performance.now();
      if (now - lastSfxTime > 60) {
        lastSfxTime = now;
        onSfx?.('scratch');
      }
    }

    function checkScratchRatio(force = false) {
      const now = performance.now();
      if (!force && now - lastSampleTime < 110) return;
      lastSampleTime = now;

      const isBack = scratchFlipped;
      if (!isBack && frontCleared) return;
      if (isBack && backCleared) return;

      const ratio = getActiveCardSurface().measureRatio();
      if (!frontCleared && ratio >= 0.38) {
        frontCleared = true;
        frontFadeT = 0;
        isScratching = false;
        celebrateT = 0;
        phase = 'scratchFrontRevealed';

        const goal = getScratchCardCameraGoal(true);
        camGoalPos.copy(goal.camPos);
        camGoalLook.copy(goal.lookPos);
        innerGlowLight.color.setHex(0x7fd4ff);
        innerGlowLight.intensity = 4.2;

        spawnBurst(new THREE.Vector3(0, 0.1, 0.35), {
          count: 115,
          colors: [0x72c8ff, 0xffe58c, 0xffffff, 0xbfeaff, 0xffc64b],
          speed: 4.5,
          upBias: 2.0,
          life: 1.45,
          spread: 0.45,
        });
        onSfx?.('fanfare');
        onPhaseChange?.('scratchFrontRevealed');
        scheduleTimer(() => onComplete?.(), 1150);
      }
    }

    function triggerBox1Step() {
      if (phase !== 'box1') return;
      onUserInteract?.();
      if (box1Step === 0) {
        box1Step = 1;
        ribbonsFlying = true;
        ribbonT = 0;
        ribbonDustTimer = 0;
        spawnBurst(new THREE.Vector3(0, 1.18, 0.25), {
          count: 34,
          colors: theme.box1Burst,
          speed: 2.2,
          upBias: 1.25,
          life: 0.95,
          spread: 0.35,
        });
        onSfx?.('ribbon');
      } else if (box1Step === 1) {
        box1Step = 2;
        box1ShakeT = 0.80;
        spawnBurst(new THREE.Vector3(0, 0.72, 0), {
          count: 34,
          colors: theme.box1Burst,
          speed: 2.3,
          upBias: 0.9,
        });
        onSfx?.('shake');
      } else if (box1Step === 2) {
        box1Step = 3;
        phase = 'trans_b1_b2';
        transT = 0;
        lidT = 0;
        detachedInPhase = false;
        box1Fader = createGroupFader(box1.group, new Set([box2.group]));
        // Freeze Box 2 transition out of Box 1 after brief pop (0.28s)
        orbit.autoSpin = 0.0;

        spawnBurst(new THREE.Vector3(0, 0.85, 0), {
          count: 95,
          colors: theme.box1Burst.concat([theme.box2InnerGlow]),
          speed: 4.1,
          upBias: 2.4,
          life: 1.45,
        });
        onSfx?.('openBox');

        const b2Goal = getBox2CameraGoal(variant);
        camGoalPos.copy(b2Goal.camPos);
        camGoalLook.copy(b2Goal.lookPos);
      }
    }

    function beginBox2ToEnvTransition() {
      phase = 'trans_b2_env';
      box2UnfoldT = 0;
      transT = 0;
      detachedInPhase = false;
      box2Fader = createGroupFader(box2.group, new Set([env.group]));

      spawnBurst(new THREE.Vector3(0, 0.35, 0), {
        count: 112,
        colors: theme.box2Burst,
        speed: 4.3,
        upBias: 1.9,
        life: 1.4,
      });
      onSfx?.('openBox');

      const envGoal = getEnvelopeCameraGoal(false);
      camGoalPos.copy(envGoal.camPos);
      camGoalLook.copy(envGoal.lookPos);
    }

    function cycleBox2Padlock(padlockObj) {
      if (phase !== 'box2' || box2.variant !== 'padlocks' || !padlockObj || box2.padlocksSolved) return;
      onUserInteract?.();
      box2HintElapsed = 0;

      padlockObj.currentSym = (padlockObj.currentSym + 1) % 4;
      padlockObj.spinAnim = 1.0;

      const tex = box2.symTexturesLocked[padlockObj.currentSym];
      padlockObj.dialFaceMat.map = tex;
      padlockObj.dialFaceMat.emissiveMap = tex;
      padlockObj.dialFaceMat.needsUpdate = true;

      box2ShakeT = 0.14;
      const wp = new THREE.Vector3();
      padlockObj.dialPivot.getWorldPosition(wp);
      spawnBurst(wp, {
        count: 24,
        colors: [0xffe48e, 0xf4c45c, 0xffffff],
        speed: 2.2,
        upBias: 0.75,
        life: 0.65,
        spread: 0.14,
      });

      const allMatched = box2.padlocks.every((p) => p.currentSym === p.targetSym);
      if (allMatched) {
        box2.padlocksSolved = true;
        box2.padlockUnlockT = 0;
        box2Broken = 3;
        for (const p of box2.padlocks) {
          p.hit.visible = false;
          const uTex = box2.symTexturesUnlocked[p.currentSym];
          p.dialFaceMat.map = uTex;
          p.dialFaceMat.emissiveMap = uTex;
          p.dialFaceMat.emissive.setHex(0x66f5b8);
          p.dialFaceMat.emissiveIntensity = 0.72;
          p.dialFaceMat.needsUpdate = true;
          p.dialRimMat.color.setHex(0x88ffd0);
          p.dialRimMat.emissive.setHex(0x44e6a4);
          p.dialRimMat.emissiveIntensity = 0.85;
        }
        onSfx?.('lockOpen');
      } else {
        onSfx?.('lockClick');
      }
    }

    // --- Gabriela ('ga') — 4-Level Simon Says handler ---
    function startSimonPlayback() {
      if (!box2 || box2.variant !== 'constellation') return;
      const sm = box2.simon;
      sm.mode = 'playing';
      sm.playIdx = 0;
      sm.playLit = true;
      sm.timer = 0;
      sm.inputIdx = 0;
      const firstId = sm.sequence[0];
      if (box2.gems[firstId]) {
        box2.gems[firstId].flashT = 0.44;
        onSfx?.('gem' + firstId);
      }
    }

    function tapConstellationGem(gemObj) {
      if (phase !== 'box2' || box2.variant !== 'constellation' || !gemObj) return;
      const sm = box2.simon;
      if (sm.mode !== 'input') return;
      onUserInteract?.();
      box2HintElapsed = 0;

      const expectedId = sm.sequence[sm.inputIdx];
      if (gemObj.id !== expectedId) {
        // Wrong gem: friendly brief error flash & replay the SAME level (never resets to Level 1!)
        sm.mode = 'error';
        sm.timer = 0;
        sm.inputIdx = 0;
        for (const g of box2.gems) g.wrongShakeT = 0.36;
        box2ShakeT = 0.24;
        onSfx?.('simonError');
        return;
      }

      // Correct step in current Simon Says level!
      gemObj.flashT = 0.42;
      onSfx?.('gem' + gemObj.id);
      box2ShakeT = 0.10;

      const wp = new THREE.Vector3();
      gemObj.gemMesh.getWorldPosition(wp);
      spawnBurst(wp, {
        count: 34,
        colors: [gemObj.spec.litHex, 0xffffff, 0xffe4b8],
        speed: 2.6,
        upBias: 1.25,
        life: 0.85,
        spread: 0.15,
      });

      sm.inputIdx++;
      if (sm.inputIdx >= sm.level) {
        // Completed this level! Light up the level's golden constellation ray
        const ray = box2.levelBeams[sm.level - 1];
        if (ray) {
          ray.lit = true;
          ray.litT = 0;
        }
        box2Broken = sm.level;
        if (sm.level < 4) {
          sm.level++;
          sm.mode = 'roundWin';
          sm.timer = 0;
          onSfx?.('seal');
        } else {
          sm.mode = 'done';
          for (const g of box2.gems) g.hit.visible = false;
          beginBox2ToEnvTransition();
        }
      }
    }

    // --- Santiago ('s') — Coupled Mechanical Levers handler ---
    function getOptimalVaultLeverIndex() {
      if (!box2 || box2.variant !== 'dials') return 0;
      const s0 = box2.dials[0].unlocked ? 1 : 0;
      const s1 = box2.dials[1].unlocked ? 1 : 0;
      const s2 = box2.dials[2].unlocked ? 1 : 0;
      const need0 = s0 === 0 ? 1 : 0;
      const need1 = (s1 ^ need0) === 0 ? 1 : 0;
      const need2 = (s2 ^ need1) === 0 ? 1 : 0;
      if (need0) return 0;
      if (need1) return 1;
      if (need2) return 2;
      return 0;
    }

    function unlockVaultDial(dialObj) {
      if (phase !== 'box2' || box2.variant !== 'dials' || !dialObj) return;
      onUserInteract?.();
      box2HintElapsed = 0;
      box2ShakeT = 0.22;

      // Turn the top vault wheel by 60 deg to visually show internal gear coupling!
      box2.wheelTargetRot += Math.PI / 3;

      // Rotate this lateral ruleta 90 deg (Vertical <-> Horizontal) AND its coupled neighbor!
      for (const targetIdx of dialObj.coupled) {
        const d = box2.dials[targetIdx];
        if (!d) continue;
        d.isVertical = !d.isVertical;
        d.unlocked = d.isVertical === d.targetVertical;
        d.flashT = 0.45;
        const wp = new THREE.Vector3();
        d.dialAnchor.getWorldPosition(wp);
        spawnBurst(wp, {
          count: targetIdx === dialObj.id ? 46 : 26,
          colors: d.unlocked ? [0x72d4ff, 0xffe49c, 0xffffff] : [0xf59e0b, 0xffb347, 0xffe49c],
          speed: 2.9,
          upBias: 1.0,
          life: 0.92,
          spread: 0.18,
        });
      }

      box2Broken = box2.dials.filter((d) => d.unlocked).length;
      if (box2Broken < 3) {
        onSfx?.('lever');
      } else {
        for (const d of box2.dials) d.hit.visible = false;
        beginBox2ToEnvTransition();
      }
    }

    function openEnvelope() {
      if (phase !== 'envelope') return;
      onUserInteract?.();
      phase = 'envelopeOpen';
      envOpenT = 0;
      waxBreakT = 0;
      env.intactWaxGroup.visible = false;
      env.waxHalo.visible = false;
      env.topEdgeCap.visible = false;
      env.waxLeftHalf.visible = true;
      env.waxRightHalf.visible = true;

      // Gently turn toward front so user sees the wax seal crack & card peek cleanly
      orbit.targetX = 0.02;
      orbit.targetY = 0.0;
      const goal = getEnvelopeCameraGoal(true);
      camGoalPos.copy(goal.camPos);
      camGoalLook.copy(goal.lookPos);

      innerGlowLight.color.setHex(0xffe084);
      innerGlowLight.position.set(0, -0.18, 0.52);
      innerGlowLight.intensity = 0.95;

      spawnBurst(new THREE.Vector3(0, -0.1, 0.30), {
        count: 54,
        colors: [0xe0324c, 0xffe48e, 0xffffff, 0xff8a7a],
        speed: 3.1,
        upBias: 1.35,
      });
      onSfx?.('wax');
      onPhaseChange?.('envelopeOpen');
    }

    function extractCardFromEnvelope() {
      if (phase !== 'envelopeOpen') return;
      onUserInteract?.();
      phase = 'trans_env_scratch';
      envPullT = 0;
      detachedInPhase = false;
      envFader = createGroupFader(env.group, new Set([card.group]));

      spawnBurst(new THREE.Vector3(0, 0.75, 0.4), {
        count: 72,
        colors: [0xffe796, 0xffffff, 0xffc64b, 0x86dbff],
        speed: 3.4,
        upBias: 1.8,
        life: 1.15,
      });
      onSfx?.('cardSlide');

      const goal = getScratchCardCameraGoal(false);
      camGoalPos.copy(goal.camPos);
      camGoalLook.copy(goal.lookPos);
    }

    function triggerFlipCard() {
      // Single-sided scratch card: flipping disabled
    }

    function debugAdvance() {
      if (disposed) return;
      if (phase === 'box1') {
        triggerBox1Step();
      } else if (phase === 'box2') {
        if (box2.variant === 'constellation') {
          const sm = box2.simon;
          if (sm.mode !== 'input') {
            sm.mode = 'input';
            sm.inputIdx = 0;
          }
          const nextId = sm.sequence[sm.inputIdx];
          if (box2.gems[nextId]) tapConstellationGem(box2.gems[nextId]);
        } else if (box2.variant === 'dials') {
          const optIdx = getOptimalVaultLeverIndex();
          if (box2.dials[optIdx]) unlockVaultDial(box2.dials[optIdx]);
        } else if (box2.variant === 'padlocks') {
          const next = box2.padlocks.find((p) => p.currentSym !== p.targetSym);
          if (next) cycleBox2Padlock(next);
        }
      } else if (phase === 'envelope') {
        openEnvelope();
      } else if (phase === 'envelopeOpen') {
        extractCardFromEnvelope();
      } else if (phase === 'scratchFront') {
        advFrontCount++;
        if (advFrontCount === 1) {
          card.frontSurface.eraseStroke(160, 190, 860, 440, 165);
          card.frontSurface.eraseStroke(220, 440, 780, 210, 145);
          card.frontSurface.recomposite(1);
          spawnBurst(new THREE.Vector3(0, 0, 0.25), {
            count: 28,
            colors: [0xffe796, 0xffd05c, 0xffffff],
            speed: 2.3,
            upBias: 0.9,
            life: 0.7,
          });
          onSfx?.('scratch');
          checkScratchRatio(true);
        } else {
          card.frontSurface.foilCtx.clearRect(0, 0, 1024, 640);
          card.frontSurface.recomposite(0);
          checkScratchRatio(true);
        }
      } else if (phase === 'scratchFrontRevealed') {
        triggerFlipCard();
      } else if (phase === 'scratchBack') {
        advBackCount++;
        if (advBackCount === 1) {
          card.backSurface.eraseStroke(160, 210, 860, 420, 155);
          card.backSurface.eraseStroke(200, 430, 800, 190, 140);
          card.backSurface.recomposite(1);
          spawnBurst(new THREE.Vector3(0, 0, 0.25), {
            count: 30,
            colors: [0x82d2ff, 0xffe89e, 0xffffff],
            speed: 2.4,
            upBias: 0.9,
            life: 0.75,
          });
          onSfx?.('scratch');
          checkScratchRatio(true);
        } else {
          card.backSurface.foilCtx.clearRect(0, 0, 1024, 640);
          card.backSurface.recomposite(0);
          checkScratchRatio(true);
        }
      }
    }

    function applyCameraForCurrentPhase() {
      let goal;
      if (phase === 'box1') goal = getBox1CameraGoal(variant);
      else if (phase === 'trans_b1_b2' || phase === 'box2') goal = getBox2CameraGoal(variant);
      else if (phase === 'trans_b2_env' || phase === 'envelope') goal = getEnvelopeCameraGoal(false);
      else if (phase === 'envelopeOpen') goal = getEnvelopeCameraGoal(true);
      else goal = getScratchCardCameraGoal(phase === 'scratchBackRevealed');
      camGoalPos.copy(goal.camPos);
      camGoalLook.copy(goal.lookPos);
    }

    function handlePointerDown(e, rc) {
      if (phase === 'scratchFront' || phase === 'scratchFrontRevealed' || phase === 'scratchBack') {
        scratchDownX = e.clientX;
        scratchDownY = e.clientY;
        swipeFlipSent = false;
        pointerDownAfterReveal = phase === 'scratchFrontRevealed' && (performance.now() - frontRevealedAt >= 650);

        const isCleared = scratchFlipped ? backCleared : frontCleared;
        const hits = rc.intersectObjects([getActiveCardMesh()], false);

        if (hits.length > 0 && !isCleared && (phase === 'scratchFront' || phase === 'scratchBack')) {
          const hit = hits[0];
          const px = hit.uv.x * 1024;
          const py = (1 - hit.uv.y) * 640;
          isScratching = true;
          isTiltDragging = false;
          lastPx = px;
          lastPy = py;
          const surf = getActiveCardSurface();
          surf.eraseCircle(px, py, 56);
          surf.recomposite(1);
          emitFoilFlakes(hit.point, scratchFlipped, 8);
          maybePlayScratchSfx();
          checkScratchRatio(true);
          onUserInteract?.();
          renderer.domElement.style.cursor = 'crosshair';
        } else {
          isScratching = false;
          isTiltDragging = true;
          lastTiltClientX = e.clientX;
          lastTiltClientY = e.clientY;
          renderer.domElement.style.cursor = 'grabbing';
        }
        return true;
      }
      if (phase === 'scratchFlip' || phase === 'scratchBackRevealed') return true;
      return false;
    }

    function handlePointerMove(e, rc, isHeld) {
      if (phase === 'scratchFront' || phase === 'scratchFrontRevealed' || phase === 'scratchBack') {
        if (isHeld && pointerDownAfterReveal && phase === 'scratchFrontRevealed' && !swipeFlipSent) {
          const dx = e.clientX - scratchDownX;
          const dy = e.clientY - scratchDownY;
          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            swipeFlipSent = true;
            triggerFlipCard();
            return true;
          }
        }

        if (isHeld && isScratching && (phase === 'scratchFront' || phase === 'scratchBack')) {
          const hits = rc.intersectObjects([getActiveCardMesh()], false);
          if (hits.length > 0) {
            const hit = hits[0];
            const px = hit.uv.x * 1024;
            const py = (1 - hit.uv.y) * 640;
            const surf = getActiveCardSurface();
            const dist = Math.hypot(px - lastPx, py - lastPy);
            if (dist >= 1.5) {
              surf.eraseStroke(lastPx, lastPy, px, py, 108);
              surf.recomposite(1);
              emitFoilFlakes(hit.point, scratchFlipped, dist > 22 ? 8 : 5);
              maybePlayScratchSfx();
              checkScratchRatio(false);
              lastPx = px;
              lastPy = py;
            }
          }
          const rect = renderer.domElement.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
          const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
          targetTiltY = nx * 0.14;
          targetTiltX = ny * 0.11;
          return true;
        }

        if (isHeld && isTiltDragging) {
          const dx = e.clientX - lastTiltClientX;
          const dy = e.clientY - lastTiltClientY;
          lastTiltClientX = e.clientX;
          lastTiltClientY = e.clientY;
          targetTiltY = clamp(targetTiltY + dx * 0.006, -0.45, 0.45);
          targetTiltX = clamp(targetTiltX + dy * 0.006, -0.35, 0.35);
          return true;
        }

        if (!isHeld && e.pointerType === 'mouse') {
          const rect = renderer.domElement.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
          const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
          targetTiltY = nx * 0.16;
          targetTiltX = ny * 0.12;
          const hits = rc.intersectObjects([getActiveCardMesh()], false);
          const isCleared = scratchFlipped ? backCleared : frontCleared;
          renderer.domElement.style.cursor = (hits.length > 0 && !isCleared) ? 'crosshair' : 'grab';
        }
        return true;
      }

      if (phase === 'scratchFlip' || phase === 'scratchBackRevealed') return true;
      return false;
    }

    function handlePointerUp() {
      if (phase === 'scratchFront' || phase === 'scratchFrontRevealed' || phase === 'scratchBack') {
        if (isScratching) checkScratchRatio(true);
        isScratching = false;
        isTiltDragging = false;
        pointerDownAfterReveal = false;
        targetTiltX = 0.03;
        targetTiltY = -0.04;
        return true;
      }
      return false;
    }

    function getInteractiveObjects() {
      if (phase === 'box1') return box1.hitTargets;
      if (phase === 'box2') return box2.hitTargets.filter((h) => h.visible);
      if (phase === 'envelope') return [env.envHit, env.waxFace];
      if (phase === 'envelopeOpen') return [env.envHit, card.frontMesh, card.cardBodyMesh];
      return [];
    }

    function handleTap(hits) {
      if (phase === 'box1') {
        if (hits.length > 0 || box1Step < 3) triggerBox1Step();
      } else if (phase === 'box2') {
        if (hits.length > 0) {
          if (box2.variant === 'constellation') {
            for (const h of hits) {
              const idx = h.object.userData.gemIndex;
              if (idx !== undefined && box2.gems[idx]) {
                tapConstellationGem(box2.gems[idx]);
                return;
              }
            }
          } else if (box2.variant === 'dials') {
            for (const h of hits) {
              const idx = h.object.userData.dialIndex;
              if (idx !== undefined && box2.dials[idx]) {
                unlockVaultDial(box2.dials[idx]);
                return;
              }
            }
          } else if (box2.variant === 'padlocks') {
            for (const h of hits) {
              const idx = h.object.userData.padlockIndex;
              if (idx !== undefined && box2.padlocks[idx]) {
                cycleBox2Padlock(box2.padlocks[idx]);
                return;
              }
            }
          }
        }
      } else if (phase === 'envelope') {
        openEnvelope();
      } else if (phase === 'envelopeOpen') {
        extractCardFromEnvelope();
      }
    }

    function handleSwipeUp() {
      if (phase === 'envelopeOpen') {
        extractCardFromEnvelope();
      }
    }

    function isOrbitDisabled() {
      return (
        phase === 'trans_b1_b2' ||
        phase === 'trans_b2_env' ||
        phase === 'trans_env_scratch' ||
        phase === 'scratchFront' ||
        phase === 'scratchFrontRevealed' ||
        phase === 'scratchFlip' ||
        phase === 'scratchBack' ||
        phase === 'scratchBackRevealed'
      );
    }

    function getOrbitSensitivity() {
      if (phase === 'box2') return 0.0095;
      if (phase === 'envelope' || phase === 'envelopeOpen') return 0.0072;
      return 0.0085;
    }

    function update(dt, t) {
      // Box 2 edge tapes: calm & sleek for the first 5s; after 5s of idle time on Box 2,
      // trigger an unmistakable rhythmic blinking glow so the user immediately knows to tap them!
      if (phase === 'box2') {
        box2HintElapsed += dt;
      } else {
        box2HintElapsed = 0;
      }

      // Gabriel ('g') — 3 Symbol Brass Padlocks + Wrapping Clue Seals shimmer & unlock cascade!
      if (box2.variant === 'padlocks' && (phase === 'box1' || phase === 'trans_b1_b2' || phase === 'box2' || phase === 'trans_b2_env')) {
        const hintActive = phase === 'box2' && !box2.padlocksSolved && box2HintElapsed >= 5.0;
        const blinkT = hintActive ? box2HintElapsed - 5.0 : 0;
        const ramp = hintActive ? clamp(blinkT / 0.42, 0, 1) : 0;
        const cycle = (blinkT % 1.25) / 1.25;
        const blink = hintActive ? Math.pow(Math.sin(cycle * Math.PI), 1.8) * ramp : 0;

        // Subtle warm shimmer on the 3 wrapping clue seals (stronger after 5s idle!)
        for (const cMat of box2.clueSealMats) {
          cMat.emissiveIntensity = 0.24 + Math.sin(t * 2.4) * 0.06 + blink * 0.62;
        }
        box2.topGuideMat.emissiveIntensity = 0.16 + blink * 0.48;

        for (let i = 0; i < box2.padlocks.length; i++) {
          const p = box2.padlocks[i];
          if (p.spinAnim > 0) {
            p.spinAnim = Math.max(0, p.spinAnim - dt * 5.2);
            const s = p.spinAnim;
            p.dialPivot.rotation.z = s * 0.45;
            p.bodyGroup.rotation.z = Math.sin(s * Math.PI * 2) * 0.06;
          } else {
            p.dialPivot.rotation.z = 0;
            p.bodyGroup.rotation.z = 0;
          }

          if (!box2.padlocksSolved) {
            p.auraMat.opacity = blink * 0.46;
            p.aura.visible = blink > 0.015;
            if (p.aura.visible) p.aura.scale.setScalar(0.94 + blink * 0.18);
            p.dialRimMat.emissiveIntensity = 0.14 + blink * 0.55;
          } else {
            p.aura.visible = false;
          }
        }

        // Staggered shackle pop-open cascade when all 3 symbols match the wrapping clues!
        if (box2.padlocksSolved && phase === 'box2') {
          box2.padlockUnlockT += dt;
          for (let i = 0; i < box2.padlocks.length; i++) {
            const p = box2.padlocks[i];
            const delay = i * 0.10;
            const u = clamp((box2.padlockUnlockT - delay) / 0.28, 0, 1);
            if (u > 0) {
              p.shacklePivot.position.y = 0.20 + easeOutBack(u) * 0.10;
              p.shacklePivot.rotation.y = easeOutCubic(u) * 0.68;
              if (!p.poppedBurst) {
                p.poppedBurst = true;
                const wp = new THREE.Vector3();
                p.lockAnchor.getWorldPosition(wp);
                spawnBurst(wp, {
                  count: 34,
                  colors: [0x88ffd0, 0xffe48e, 0xffffff],
                  speed: 2.8,
                  upBias: 1.2,
                  life: 0.9,
                  spread: 0.18,
                });
              }
            }
          }
          if (box2.padlockUnlockT >= 0.62) {
            beginBox2ToEnvTransition();
          }
        }
      }

      // Octagonal jewel box ('ga'): 4-Level Simon Says state machine, jewel flashes & clean progress rays
      if (box2.variant === 'constellation' && (phase === 'box2' || phase === 'trans_b2_env')) {
        const sm = box2.simon;
        const softPulse = (Math.sin(t * 3.8) + 1) * 0.5;

        if (phase === 'box2') {
          if (sm.mode === 'wait') {
            sm.timer += dt;
            if (sm.timer >= 0.65) startSimonPlayback();
          } else if (sm.mode === 'playing') {
            sm.timer += dt;
            const stepDur = sm.playLit ? 0.44 : 0.22;
            if (sm.timer >= stepDur) {
              sm.timer = 0;
              if (sm.playLit) {
                sm.playLit = false;
              } else {
                sm.playIdx++;
                if (sm.playIdx < sm.level) {
                  sm.playLit = true;
                  const gid = sm.sequence[sm.playIdx];
                  if (box2.gems[gid]) {
                    box2.gems[gid].flashT = 0.44;
                    onSfx?.('gem' + gid);
                  }
                } else {
                  sm.mode = 'input';
                  sm.inputIdx = 0;
                  box2HintElapsed = 0;
                }
              }
            }
          } else if (sm.mode === 'roundWin') {
            sm.timer += dt;
            if (sm.timer >= 0.65) startSimonPlayback();
          } else if (sm.mode === 'error') {
            sm.timer += dt;
            if (sm.timer >= 0.78) startSimonPlayback();
          } else if (sm.mode === 'input') {
            // After 5s of idle time waiting for input, replay the current level's sequence as a gentle reminder!
            if (box2HintElapsed >= 5.0) {
              box2HintElapsed = 0;
              startSimonPlayback();
            }
          }
        }

        // Render each of the 4 jewel-colored gems cleanly (zero square halo clipping!)
        for (let i = 0; i < box2.gems.length; i++) {
          const g = box2.gems[i];
          if (g.wrongShakeT > 0) {
            g.wrongShakeT = Math.max(0, g.wrongShakeT - dt);
            g.gemMesh.position.x = Math.sin(t * 58) * 0.042 * (g.wrongShakeT / 0.36);
          } else {
            g.gemMesh.position.x = 0;
          }

          if (g.flashT > 0) g.flashT = Math.max(0, g.flashT - dt);
          const fFrac = clamp(g.flashT / 0.44, 0, 1);
          const fGlow = Math.sin(fFrac * Math.PI); // Smooth bright bell curve
          const isError = sm.mode === 'error';

          if (isError) {
            g.gemMat.color.setHex(0xff5268);
            g.gemMat.emissive.setHex(0xff2944);
            g.gemMat.emissiveIntensity = 0.85 * Math.sin(clamp(sm.timer / 0.45, 0, 1) * Math.PI);
            g.haloMat.color.setHex(0xff4455);
            g.haloMat.opacity = 0.42 * Math.sin(clamp(sm.timer / 0.45, 0, 1) * Math.PI);
            g.halo.scale.setScalar(1.05);
          } else if (fGlow > 0.01) {
            g.gemMat.color.setHex(g.spec.baseHex).lerp(new THREE.Color(g.spec.litHex), fGlow);
            g.gemMat.emissive.setHex(g.spec.emissiveHex).lerp(new THREE.Color(0xffffff), fGlow * 0.32);
            g.gemMat.emissiveIntensity = 0.14 + fGlow * 1.55;
            g.gemMesh.rotation.y += dt * (0.4 + fGlow * 3.0);
            const pop = 1 + fGlow * 0.20;
            g.gemMesh.scale.set(0.95 * pop, 1.32 * pop, 0.95 * pop);
            g.haloMat.color.setHex(g.spec.haloHex);
            g.haloMat.opacity = fGlow * 0.72;
            g.halo.scale.setScalar(0.92 + fGlow * 0.32);
          } else {
            g.gemMat.color.setHex(g.spec.baseHex);
            g.gemMat.emissive.setHex(g.spec.emissiveHex);
            g.gemMat.emissiveIntensity = 0.12 + softPulse * 0.05;
            g.gemMesh.rotation.y += dt * 0.30;
            g.gemMesh.scale.set(0.95, 1.32, 0.95);
            g.haloMat.opacity = 0;
          }
        }

        // Render the 4 clean level-progress golden rays growing strictly outward from the center star
        for (const ray of box2.levelBeams) {
          if (ray.lit) {
            ray.litT = Math.min(1, ray.litT + dt * 3.2);
            const e = easeOutCubic(ray.litT);
            ray.beamMat.opacity = e * (0.86 + softPulse * 0.14);
            ray.beam.scale.set(1, 1, Math.max(0.01, e));
          } else {
            ray.beamMat.opacity = 0;
            ray.beam.scale.set(1, 1, 0.01);
          }
        }

        const litFrac = box2Broken / 4;
        box2.medStarMat.emissiveIntensity = 0.18 + litFrac * 0.95;
        box2.medallionGroup.rotation.y += dt * (0.25 + litFrac * 0.85);
      }

      // Hexagonal graphite vault ('s'): 3 Coupled Mechanical Levers + 5s smart optimal-lever blink hint!
      if (box2.variant === 'dials' && (phase === 'box2' || phase === 'trans_b2_env')) {
        const hintActive = phase === 'box2' && box2HintElapsed >= 5.0;
        const blinkT = hintActive ? box2HintElapsed - 5.0 : 0;
        const ramp = hintActive ? clamp(blinkT / 0.42, 0, 1) : 0;
        const cycle = (blinkT % 1.15) / 1.15;
        const blink = hintActive ? Math.pow(Math.sin(cycle * Math.PI), 1.8) * ramp : 0;
        const optimalIdx = hintActive ? getOptimalVaultLeverIndex() : -1;

        // Smoothly rotate top spoked vault wheel as mechanical gears turn!
        box2.wheelGroup.rotation.y = lerp(box2.wheelGroup.rotation.y, box2.wheelTargetRot, clamp(dt * 7.5, 0, 1));

        for (let i = 0; i < box2.dials.length; i++) {
          const d = box2.dials[i];
          const targetAngle = d.isVertical ? 0 : Math.PI / 2;
          d.animAngle = lerp(d.animAngle, targetAngle, clamp(dt * 11.0, 0, 1));
          d.leverPivot.rotation.z = d.animAngle;

          if (d.flashT > 0) d.flashT = Math.max(0, d.flashT - dt);
          const tapFlash = clamp(d.flashT / 0.45, 0, 1);
          const isHint = i === optimalIdx;

          if (d.unlocked) {
            d.coreMat.color.setHex(0x72dcff);
            d.coreMat.emissive.setHex(0x46c8ff);
            d.coreMat.emissiveIntensity = 1.0 + tapFlash * 0.6 + (isHint ? blink * 0.7 : 0);
            d.tickMat.color.setHex(0x72dcff);
            d.tickMat.emissive.setHex(0x46c8ff);
            d.tickMat.emissiveIntensity = 0.95;
            if (d.lidLedMat) {
              d.lidLedMat.color.setHex(0x72dcff);
              d.lidLedMat.emissive.setHex(0x46c8ff);
              d.lidLedMat.emissiveIntensity = 1.05;
            }
            d.auraMat.color.setHex(isHint ? 0xffd268 : 0x66d4ff);
            d.auraMat.opacity = Math.max(tapFlash * 0.32, isHint ? blink * 0.58 : 0);
            if (isHint && blink > 0.015) d.aura.scale.setScalar(0.92 + blink * 0.24);
          } else {
            d.coreMat.color.setHex(0xf59e0b);
            d.coreMat.emissive.setHex(0xf59e0b);
            d.coreMat.emissiveIntensity = 0.55 + tapFlash * 0.55 + (isHint ? blink * 1.0 : 0);
            d.tickMat.color.setHex(0xf59e0b);
            d.tickMat.emissive.setHex(0xf59e0b);
            d.tickMat.emissiveIntensity = 0.28 + (isHint ? blink * 0.75 : 0);
            if (d.lidLedMat) {
              d.lidLedMat.color.setHex(0xf59e0b);
              d.lidLedMat.emissive.setHex(0xf59e0b);
              d.lidLedMat.emissiveIntensity = 0.65 + (isHint ? blink * 0.8 : 0);
            }
            d.auraMat.color.setHex(0xffc85a);
            d.auraMat.opacity = Math.max(tapFlash * 0.28, isHint ? blink * 0.64 : 0);
            if (isHint && blink > 0.015) d.aura.scale.setScalar(0.92 + blink * 0.26);
          }
        }
      }

      // ---- PHASE: box1 ----
      if (phase === 'box1') {
        box1.group.rotation.x = orbit.rotX;
        box1.group.rotation.y = orbit.rotY;

        const bobY = Math.sin(t * 1.9) * 0.07;
        let shakeX = 0;
        let shakeZ = 0;

        if (box1ShakeT > 0) {
          box1ShakeT = Math.max(0, box1ShakeT - dt);
          const mag = box1ShakeT / 0.80;
          shakeX = Math.sin(t * 46) * 0.09 * mag;
          shakeZ = Math.cos(t * 52) * 0.07 * mag;
          box1.lidGroup.position.y = box1.boxH / 2 - 0.08 + Math.abs(Math.sin(t * 26)) * 0.12 * mag;
          box1.seamMat.opacity = 0.55 + Math.sin(t * 16) * 0.25;
          innerGlowLight.intensity = 2.8 + Math.sin(t * 14) * 1.0;
        } else if (box1Step === 2) {
          box1.lidGroup.position.y = box1.boxH / 2 - 0.03 + Math.sin(t * 5.2) * 0.03;
          box1.seamMat.opacity = 0.55 + Math.sin(t * 5.2) * 0.28;
          innerGlowLight.intensity = 2.6 + Math.sin(t * 5.2) * 0.9;
        }

        if (!ribbonsFlying) {
          box1.tagPivot.rotation.z = Math.sin(t * 2.1) * 0.045;
        } else {
          ribbonT += dt;
          const PEEL_DUR = 1.32;
          const p = clamp(ribbonT / PEEL_DUR, 0, 1);

          // 1. Cut at top center: the star bow + attached tag/cord lift off swiftly & cleanly
          //    within the first 0.58s, clearing the top so you watch the 4 bands peel like a banana!
          const bowP = clamp(p / 0.52, 0, 1);
          const bowE = easeInOutCubic(bowP);
          box1.bowGroup.position.y = (box1.lidTopY + 0.018) + bowE * 2.15;
          box1.bowGroup.rotation.y = bowE * 0.48;
          box1.bowGroup.rotation.x = -bowE * 0.16;
          box1.tagPivot.rotation.z = Math.sin(t * 2.1) * 0.045 - bowE * 0.22;

          for (const tier of box1.bowTiers) {
            const bloom = bowE * (0.14 + tier.tierIndex * 0.04);
            for (const lp of tier.loops) {
              lp.petal.rotation.z = lp.baseTilt - bloom;
            }
          }

          const bowAlpha = bowP <= 0.35 ? 1 : clamp(1 - (bowP - 0.35) / 0.65, 0, 1);
          box1.foilBowMat.opacity = bowAlpha;
          box1.silkKnotMat.opacity = bowAlpha;
          box1.tagMatFront.opacity = bowAlpha;
          box1.tagMatEdge.opacity = bowAlpha;
          if (bowP >= 1) box1.bowGroup.visible = false;

          // 2. BANANA-PEEL UNWRAPPING of the 4 wide cross-bands:
          //    Each band is cut at the top center (s=0) and progressively peels off the box
          //    from top to bottom as the peel hinge advances along the ribbon's exact arc length!
          //    Everything below the hinge stays glued flush to the box; everything above curls
          //    outward and drops gracefully downward in a true banana-peel arc!
          const peelPhase = clamp((p - 0.06) / 0.94, 0, 1);
          // Gravity-like acceleration as the peel progresses downward
          const peelProg = Math.pow(peelPhase, 1.32);

          const hingeTmp = new THREE.Vector3();
          const secCenter = new THREE.Vector3();

          for (let si = 0; si < box1.wrapStrips.length; si++) {
            const st = box1.wrapStrips[si];
            const posAttr = st.geo.attributes.position;
            const totalLen = st.totalLen;
            const peelS = peelProg * (totalLen + 1.15);
            const clampedPeelS = Math.min(peelS, totalLen);
            const pastEndDrop = Math.max(0, peelS - totalLen);

            // Sample exact hinge position on the box surface at clampedPeelS
            let hIdx = 0;
            while (hIdx < st.segsU - 1 && st.arcLens[hIdx + 1] < clampedPeelS) hIdx++;
            const s0 = st.arcLens[hIdx];
            const s1 = st.arcLens[Math.min(st.segsU, hIdx + 1)];
            const hFrac = s1 > s0 ? clamp((clampedPeelS - s0) / (s1 - s0), 0, 1) : 0;
            hingeTmp.lerpVectors(st.pts[hIdx], st.pts[Math.min(st.segsU, hIdx + 1)], hFrac);

            // Smoothly blend hinge orientation from lid top (horizontal) to side wall (vertical)
            const wallBlend = clamp((clampedPeelS - (st.topCornerS - 0.16)) / 0.30, 0, 1);
            const R = 0.25; // C1-continuous banana-peel curl radius (0..PI arc -> straight downward fall, ZERO kink!)

            for (let i = 0; i <= st.segsU; i++) {
              const s = st.arcLens[i];
              if (s >= peelS) {
                // Still glued firmly to the gift box!
                secCenter.copy(st.pts[i]);
              } else {
                // Already peeled: C1-smooth banana-peel 180-deg arch (+Y -> +out -> -Y) then gravity hang!
                const d = clampedPeelS - s;
                const theta = Math.min(d / R, Math.PI);
                const extra = Math.max(0, d - R * Math.PI);

                // While hinge is on horizontal lid top: curl lifts slightly & folds outward past lid corner
                const topTheta = Math.min(d / (R * 1.15), Math.PI * 0.85);
                const topExtra = Math.max(0, d - R * 1.15 * Math.PI * 0.85);
                const topOut = R * 1.15 * Math.sin(topTheta) + topExtra * 0.45 + d * 0.18;
                const topY = R * 1.15 * (1 - Math.cos(topTheta)) * 0.35 - topExtra * 0.92;

                // While hinge descends vertical wall: true C1 banana-peel arch (tangent +Y at hinge,
                // arching cleanly outward to 2R at theta=PI, then hanging smoothly downward in -Y!)
                const sideOut = R * (1 - Math.cos(theta)) + extra * 0.12;
                const sideY = R * Math.sin(theta) - extra;

                const offOut = lerp(topOut, sideOut, wallBlend);
                const offY = lerp(topY, sideY, wallBlend) - pastEndDrop * 1.45;

                secCenter.set(
                  hingeTmp.x + st.outward.x * offOut,
                  hingeTmp.y + offY,
                  hingeTmp.z + st.outward.z * offOut,
                );
              }

              const vi = i * 2;
              const bi0 = vi * 3;
              const bi1 = (vi + 1) * 3;
              posAttr.array[bi0] = secCenter.x - st.side.x * st.hw;
              posAttr.array[bi0 + 1] = secCenter.y - st.side.y * st.hw;
              posAttr.array[bi0 + 2] = secCenter.z - st.side.z * st.hw;
              posAttr.array[bi1] = secCenter.x + st.side.x * st.hw;
              posAttr.array[bi1 + 1] = secCenter.y + st.side.y * st.hw;
              posAttr.array[bi1 + 2] = secCenter.z + st.side.z * st.hw;
            }

            posAttr.needsUpdate = true;
            st.geo.computeVertexNormals();
          }

          // Fade the peeled bands only near the very end as they finish dropping off the bottom
          box1.silkMat.opacity = peelPhase <= 0.72 ? 1 : clamp(1 - (peelPhase - 0.72) / 0.28, 0, 1);

          // Delicate golden cut sparkles right at the top cut & along the falling peels
          ribbonDustTimer += dt;
          if (p > 0.04 && p < 0.78 && ribbonDustTimer >= 0.085) {
            ribbonDustTimer = 0;
            const ang = Math.random() * TWO_PI;
            const rad = 0.25 + peelProg * 1.15;
            spawnBurst(new THREE.Vector3(Math.cos(ang) * rad, 1.05 - peelProg * 1.1, Math.sin(ang) * rad), {
              count: 5,
              colors: [0xfff2c2, 0xffd268, 0xffffff],
              speed: 1.05,
              upBias: 0.35,
              gravity: 1.5,
              life: 0.68,
              spread: 0.22,
            });
          }

          if (p >= 1) {
            box1.ribbonGroup.visible = false;
          }
        }

        box2.group.rotation.y = t * 0.52;
        box1.group.position.set(shakeX, bobY, shakeZ);
      }

      // ---- TRANSITION: box1 -> box2 (continuous physical rise & scale!) ----
      else if (phase === 'trans_b1_b2') {
        lidT += dt;
        transT += dt;

        // Lid pops off and tumbles away immediately
        const lp = clamp(lidT / 0.78, 0, 1);
        const le = easeOutCubic(lp);
        box1.lidGroup.position.y = box1.boxH / 2 - 0.03 + le * 4.1;
        box1.lidGroup.position.z = -le * 1.4;
        box1.lidGroup.rotation.x = -le * 1.15;
        box1.lidGroup.rotation.z = le * 0.45;
        box1.seamMat.opacity = Math.max(0, 1 - lp * 2.4);
        if (lp >= 0.98) box1.lidGroup.visible = false;

        // Reparent REAL box2.group into rootGroup preserving exact world transform!
        if (!detachedInPhase && transT >= 0.14) {
          detachedInPhase = true;
          rootGroup.attach(box2.group);
          tStartPos.copy(box2.group.position);
          tStartQuat.copy(box2.group.quaternion);
          tStartScale.copy(box2.group.scale);
          tTargetQuat.setFromEuler(
            variant === 'ga'
              ? new THREE.Euler(0.62, -0.32, 0, 'YXZ')
              : variant === 's'
                ? new THREE.Euler(0.22, -0.28, 0, 'YXZ')
                : new THREE.Euler(0.32, -0.44, 0, 'YXZ'),
          );
          tEndScale.setScalar(1.0);
        }

        if (detachedInPhase) {
          const p = clamp((transT - 0.14) / 1.12, 0, 1);
          const e = easeInOutCubic(p);

          box2.group.position.lerpVectors(tStartPos, new THREE.Vector3(0, 0, 0), e);
          box2.group.position.y += Math.sin(p * Math.PI) * 0.55;
          box2.group.scale.lerpVectors(tStartScale, tEndScale, easeOutBack(clamp(p * 1.04, 0, 1)));
          box2.group.quaternion.slerpQuaternions(tStartQuat, tTargetQuat, e);

          // Box 1 body gently descends & fades out
          box1.group.position.y -= dt * 2.75 * e;
          box1Fader?.setOpacity(1 - easeOutCubic(clamp(p * 1.25, 0, 1)));

          innerGlowLight.color.setHex(theme.box2InnerGlow);
          innerGlowLight.intensity = lerp(3.4, 1.3, e);
          shadowMesh.position.y = lerp(-1.20, -1.35, e);
          shadowMesh.scale.setScalar(lerp(0.95, 0.84, e));

          if (p >= 1) {
            box1.group.visible = false;
            const settled = new THREE.Euler().setFromQuaternion(box2.group.quaternion, 'YXZ');
            orbit.rotX = orbit.targetX = settled.x;
            orbit.rotY = orbit.targetY = settled.y;
            orbit.velX = orbit.velY = 0;
            orbit.minX = -0.82;
            orbit.maxX = variant === 'ga' ? 1.18 : 0.96;
            orbit.autoSpin = 0.0; // NEVER auto-spin on Box 2!
            box2HintElapsed = 0;
            phase = 'box2';
            onPhaseChange?.('box2');
          }
        } else {
          // Initial pop lift inside Box 1 before detaching
          box2.group.position.y = lerp(variant === 'g' ? -0.22 : -0.20, 0.36, easeOutCubic(transT / 0.14));
          innerGlowLight.color.setHex(theme.box2InnerGlow);
          innerGlowLight.intensity = 4.2;
        }
      }

      // ---- PHASE: box2 (360° free orbit, NO auto-rotation on puzzle step!) ----
      else if (phase === 'box2') {
        let shakeX = 0;
        let shakeY = 0;
        let shakeZ = 0;
        if (box2ShakeT > 0) {
          box2ShakeT = Math.max(0, box2ShakeT - dt);
          const mag = box2ShakeT / 0.30;
          shakeX = Math.sin(t * 58) * 0.055 * mag;
          shakeY = Math.cos(t * 64) * 0.04 * mag;
          shakeZ = Math.sin(t * 50) * 0.03 * mag;
        }

        box2.group.rotation.order = 'YXZ';
        box2.group.rotation.x = orbit.rotX;
        box2.group.rotation.y = orbit.rotY;
        box2.group.position.set(shakeX, Math.sin(t * 2.0) * 0.065 + shakeY, shakeZ);

        // Inner envelope gently hovers inside Box 2
        env.group.rotation.y = t * 0.55;
        innerGlowLight.color.setHex(theme.box2InnerGlow);
        innerGlowLight.intensity = 1.05 + Math.sin(t * 3.0) * 0.32;
      }

      // ---- TRANSITION: box2 -> envelope (unfold + continuous rise!) ----
      else if (phase === 'trans_b2_env') {
        box2UnfoldT += dt;
        transT += dt;

        const up = clamp(box2UnfoldT / 0.72, 0, 1);
        const ue = easeOutBack(up);

        if (box2.variant === 'constellation') {
          // Octagonal lid spins & lifts gracefully; 8 side petals bloom outward like a lotus!
          const liftE = easeOutCubic(up);
          box2.medallionGroup.rotation.y += dt * 7.5;
          box2.lidGroup.position.y = 0.645 + liftE * 2.85;
          box2.lidGroup.rotation.y = liftE * 1.45;
          if (liftE > 0.92) box2.lidGroup.visible = false;
          const openAngle = ue * (Math.PI * 0.56);
          for (const piv of box2.sidePivots) {
            piv.rotation.x = openAngle;
          }
          for (const cp of box2.cornerPillars) {
            cp.group.position.x = Math.cos(cp.angle) * (0.92 + liftE * 0.85);
            cp.group.position.z = Math.sin(cp.angle) * (0.92 + liftE * 0.85);
            cp.group.position.y = -liftE * 0.45;
          }
        } else if (box2.variant === 'dials') {
          // Hexagonal vault lid lifts & spins; all 6 walls unfold cleanly outward!
          const liftE = easeOutCubic(up);
          box2.wheelGroup.rotation.y += dt * 8.0;
          box2.lidGroup.position.y = 0.70 + liftE * 2.85;
          box2.lidGroup.rotation.y = liftE * 1.35;
          if (liftE > 0.92) box2.lidGroup.visible = false;
          const openAngle = ue * (Math.PI * 0.58);
          for (const piv of box2.sidePivots) {
            piv.rotation.x = openAngle;
          }
          for (const vr of box2.vertexRibs) {
            vr.mesh.position.x = Math.sin(vr.angle) * (0.94 + liftE * 0.88);
            vr.mesh.position.z = Math.cos(vr.angle) * (0.94 + liftE * 0.88);
            vr.mesh.position.y = -liftE * 0.42;
          }
        } else {
          // Bloom all 4 cube walls + top lid cleanly outward; gently release unlocked padlocks!
          const openAngle = ue * (Math.PI * 0.58);
          box2.facePivots.front.rotation.x = openAngle;
          box2.facePivots.back.rotation.x = -openAngle;
          box2.facePivots.right.rotation.z = -openAngle;
          box2.facePivots.left.rotation.z = openAngle;
          box2.facePivots.top.rotation.x = -ue * (Math.PI * 0.85);
          if (box2.padlocksGroup) {
            box2.padlocksGroup.position.z += dt * 1.25;
            box2.padlocksGroup.position.y -= dt * 1.05;
          }
        }

        if (!detachedInPhase && transT >= 0.22) {
          detachedInPhase = true;
          rootGroup.attach(env.group);
          tStartPos.copy(env.group.position);
          tStartQuat.copy(env.group.quaternion);
          tStartScale.copy(env.group.scale);
          tTargetQuat.setFromEuler(new THREE.Euler(0.04, -0.10, 0, 'YXZ'));
          tEndScale.setScalar(1.0);
        }

        if (detachedInPhase) {
          const p = clamp((transT - 0.22) / 1.08, 0, 1);
          const e = easeInOutCubic(p);

          env.group.position.lerpVectors(tStartPos, new THREE.Vector3(0, 0, 0), e);
          env.group.position.y += Math.sin(p * Math.PI) * 0.42;
          env.group.scale.lerpVectors(tStartScale, tEndScale, easeOutBack(clamp(p * 1.03, 0, 1)));
          env.group.quaternion.slerpQuaternions(tStartQuat, tTargetQuat, e);

          // Box 2 descends gently & dissolves away
          box2.group.position.y -= dt * 2.55 * e;
          box2Fader?.setOpacity(1 - easeOutCubic(clamp(p * 1.3, 0, 1)));

          innerGlowLight.color.setHex(0xffd676);
          innerGlowLight.intensity = lerp(4.8, 1.8, e);
          shadowMesh.position.y = lerp(-1.35, -1.62, e);
          shadowMesh.scale.set(lerp(0.84, 1.18, e), lerp(0.84, 0.66, e), 1);

          if (p >= 1) {
            box2.group.visible = false;
            const settled = new THREE.Euler().setFromQuaternion(env.group.quaternion, 'YXZ');
            orbit.rotX = orbit.targetX = settled.x;
            orbit.rotY = orbit.targetY = settled.y;
            orbit.velX = orbit.velY = 0;
            orbit.minX = -0.45;
            orbit.maxX = 0.52;
            orbit.autoSpin = 0.0;
            phase = 'envelope';
            onPhaseChange?.('envelope');
          }
        } else {
          env.group.position.y = lerp(0, 0.52, easeOutCubic(transT / 0.22));
          innerGlowLight.color.setHex(0xffd676);
          innerGlowLight.intensity = 4.8;
        }
      }

      // ---- PHASE: envelope (360° rotatable, hermetically closed sides & bottom!) ----
      else if (phase === 'envelope') {
        env.group.rotation.order = 'YXZ';
        env.group.rotation.x = orbit.rotX;
        env.group.rotation.y = orbit.rotY;
        env.group.position.set(0, Math.sin(t * 1.65) * 0.042, 0);

        const p = (Math.sin(t * 3.8) + 1) * 0.5;
        env.waxHalo.scale.setScalar(1 + p * 0.28);
        env.haloMat.opacity = 0.78 - p * 0.55;
      }

      // ---- PHASE: envelopeOpen (flap open behind, real scratch card peeking!) ----
      else if (phase === 'envelopeOpen') {
        env.group.rotation.order = 'YXZ';
        env.group.rotation.x = orbit.rotX;
        env.group.rotation.y = orbit.rotY;
        env.group.position.set(0, Math.sin(t * 1.65) * 0.042, 0);

        // Hide top crease lip once flap starts lifting so inner cavity opens cleanly
        waxBreakT += dt;
        const sp = clamp(waxBreakT / 0.72, 0, 1);
        const se = easeOutCubic(sp);
        env.waxLeftHalf.position.set(-0.08 - se * 1.6, -se * 1.35 + Math.sin(sp * Math.PI) * 0.62, se * 1.85);
        env.waxLeftHalf.rotation.set(se * 3.2, -se * 2.5, se * 3.8);
        env.waxRightHalf.position.set(0.08 + se * 1.65, -se * 1.30 + Math.sin(sp * Math.PI) * 0.68, se * 1.95);
        env.waxRightHalf.rotation.set(-se * 2.8, se * 2.9, -se * 3.5);
        if (sp >= 1) {
          env.waxLeftHalf.visible = false;
          env.waxRightHalf.visible = false;
        }

        envOpenT += dt;
        const fp = clamp(envOpenT / 0.62, 0, 1);
        const fe = easeOutBack(fp);
        const hingeShift = easeInOutCubic(clamp(envOpenT / 0.30, 0, 1));
        env.flapPivot.position.z = lerp(env.dims.HALF_D + 0.002, -env.dims.HALF_D + 0.014, hingeShift);
        env.flapPivot.rotation.x = Math.min(Math.PI * 0.98, fe * (Math.PI * 0.92));

        // Card slides partway up cleanly through the open top slot (zero clipping!)
        const cp = easeOutBack(clamp((envOpenT - 0.28) / 0.56, 0, 1));
        card.group.position.y = lerp(-0.06, 0.70, cp) + Math.sin(t * 3.0) * 0.022;
        card.group.position.z = 0.0;
        innerGlowLight.intensity = 0.85 + Math.sin(t * 3.0) * 0.22;
      }

      // ---- TRANSITION: envelope -> scratchFront (real card slides out & centers!) ----
      else if (phase === 'trans_env_scratch') {
        envPullT += dt;
        const p = clamp(envPullT / 1.15, 0, 1);

        if (!detachedInPhase) {
          // Stage 1 (0 -> 0.42): slide straight UP inside local envelope slot until completely clear!
          const upP = easeOutCubic(clamp(p / 0.42, 0, 1));
          const clearY = env.dims.HH + (SCRATCH_CARD_H * ENV_INNER_CARD_SCALE) * 0.5 + 0.14; // ~1.96
          card.group.position.y = lerp(0.70, clearY, upP);
          card.group.position.z = 0;

          if (p >= 0.42) {
            detachedInPhase = true;
            rootGroup.attach(card.group);
            tStartPos.copy(card.group.position);
            tStartQuat.copy(card.group.quaternion);
            tStartScale.copy(card.group.scale);
            tTargetQuat.setFromEuler(new THREE.Euler(0.03, -0.04, 0, 'YXZ'));
            tEndScale.setScalar(1.0);
          }
        } else {
          // Stage 2 (0.42 -> 1.0): card glides smoothly forward & scales to 1.0; envelope fades below!
          const sp = clamp((p - 0.42) / 0.58, 0, 1);
          const se = easeInOutCubic(sp);

          card.group.position.lerpVectors(tStartPos, new THREE.Vector3(0, 0, 0), se);
          card.group.scale.lerpVectors(tStartScale, tEndScale, easeOutCubic(sp));
          card.group.quaternion.slerpQuaternions(tStartQuat, tTargetQuat, se);

          env.group.position.y -= dt * 3.1 * se;
          env.group.rotation.x += dt * 0.45 * se;
          envFader?.setOpacity(1 - easeOutCubic(clamp(sp * 1.35, 0, 1)));

          shadowMesh.position.y = -1.62;
          shadowMesh.scale.set(lerp(1.18, 1.05, se), lerp(0.66, 0.56, se), 1);
          innerGlowLight.intensity = lerp(2.5, 1.5, se);

          if (p >= 1) {
            env.group.visible = false;
            tiltX = targetTiltX = 0.03;
            tiltY = targetTiltY = -0.04;
            phase = 'scratchFront';
            onPhaseChange?.('scratchFront');
          }
        }
      }

      // ---- PHASE: scratchFront / scratchFrontRevealed / scratchFlip / scratchBack / scratchBackRevealed ----
      else {
        if (frontCleared && frontFadeT < 1) {
          frontFadeT = Math.min(1, frontFadeT + dt / 0.42);
          card.frontSurface.recomposite(1 - easeOutCubic(frontFadeT));
        }
        if (backCleared && backFadeT < 1) {
          backFadeT = Math.min(1, backFadeT + dt / 0.35);
          card.backSurface.recomposite(1 - easeOutCubic(backFadeT));
        }

        let baseRotY = scratchFlipped ? Math.PI : 0;
        let liftZ = 0;
        let flipTiltX = 0;

        if (phase === 'scratchFlip') {
          flipT += dt;
          const p = clamp(flipT / 0.90, 0, 1);
          const eased = easeOutBack(p);
          baseRotY = lerp(0, Math.PI, eased);
          liftZ = Math.sin(p * Math.PI) * 0.72;
          flipTiltX = Math.sin(p * Math.PI) * -0.14;

          if (p >= 1) {
            scratchFlipped = true;
            baseRotY = Math.PI;
            liftZ = 0;
            flipTiltX = 0;
            targetTiltX = 0.03;
            targetTiltY = -0.04;
            phase = 'scratchBack';
            onPhaseChange?.('scratchBack');
          }
        }

        if (phase === 'scratchFrontRevealed' || phase === 'scratchBackRevealed') {
          celebrateT += dt;
          const cp = clamp(celebrateT / 0.95, 0, 1);
          targetTiltY = Math.sin(t * 2.2) * 0.14;
          targetTiltX = -0.06 + Math.cos(t * 1.9) * 0.06;
          liftZ = easeOutBack(cp) * 0.32;
        } else {
          innerGlowLight.position.set(Math.sin(t * 1.2) * 1.6, 0.35, 2.4);
          innerGlowLight.intensity = 1.45 + Math.sin(t * 2.4) * 0.25;
        }

        const damp = 1 - Math.exp(-8.5 * dt);
        tiltX = lerp(tiltX, targetTiltX, damp);
        tiltY = lerp(tiltY, targetTiltY, damp);

        card.group.rotation.order = 'YXZ';
        card.group.rotation.y = baseRotY + tiltY;
        card.group.rotation.x = tiltX + flipTiltX;
        card.group.rotation.z = 0;
        card.group.position.set(0, Math.sin(t * 1.75) * 0.048, liftZ);
      }
    }

    seqState = {
      triggerFlipCard,
      debugAdvance,
      applyCameraForCurrentPhase,
      handlePointerDown,
      handlePointerMove,
      handlePointerUp,
      getInteractiveObjects,
      handleTap,
      handleSwipeUp,
      isOrbitDisabled,
      getOrbitSensitivity,
      update,
    };

    onPhaseChange?.('box1');
  }

  // =========================================================================
  // Pointer & Render Loop Wiring
  // =========================================================================

  function toNdc(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
  }

  function onPointerDown(e) {
    if (!active || !seqState || activePointerId !== null) return;
    activePointerId = e.pointerId;
    dragging = true;
    swipeTriggered = false;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    movedDist = 0;
    orbit.velX = 0;
    orbit.velY = 0;
    try {
      renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // ignore on older browsers
    }

    toNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(pointerNdc, camera);
    if (seqState.handlePointerDown(e, raycaster)) return;

    renderer.domElement.style.cursor = 'grabbing';
  }

  function onPointerMove(e) {
    if (!active || !seqState) return;

    toNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(pointerNdc, camera);
    if (seqState.handlePointerMove(e, raycaster, dragging && e.pointerId === activePointerId)) return;

    if (!dragging) {
      if (e.pointerType === 'mouse') {
        const hits = raycaster.intersectObjects(seqState.getInteractiveObjects(), false);
        renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      }
      return;
    }

    if (e.pointerId !== activePointerId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    movedDist += Math.hypot(dx, dy);

    const totalDx = e.clientX - downX;
    const totalDy = e.clientY - downY;

    if (!swipeTriggered && totalDy < -SWIPE_UP_THRESHOLD_PX && Math.abs(totalDy) > Math.abs(totalDx) * 1.1) {
      swipeTriggered = true;
      seqState.handleSwipeUp();
      return;
    }

    if (seqState.isOrbitDisabled()) return;

    const sensitivity = seqState.getOrbitSensitivity();
    orbit.targetY += dx * sensitivity;
    orbit.targetX = clamp(orbit.targetX + dy * sensitivity, orbit.minX, orbit.maxX);
    orbit.velY = dx * sensitivity * 0.55;
    orbit.velX = dy * sensitivity * 0.42;
  }

  function onPointerUp(e) {
    if (e.pointerId !== activePointerId) return;
    dragging = false;
    activePointerId = null;
    renderer.domElement.style.cursor = 'grab';
    try {
      renderer.domElement.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (!active || !seqState) return;
    if (seqState.handlePointerUp()) return;
    if (swipeTriggered) return;

    if (movedDist < DRAG_THRESHOLD_PX) {
      toNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(seqState.getInteractiveObjects(), false);
      seqState.handleTap(hits);
    }
  }

  function onContextLost(e) {
    e.preventDefault();
    if (rafId != null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function onContextRestored() {
    if (active && rafId == null) {
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  }

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointercancel', onPointerUp);
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  function tick(now) {
    if (!active || disposed) {
      rafId = null;
      return;
    }
    rafId = window.requestAnimationFrame(tick);

    const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
    lastTime = now;
    elapsedTime += dt;

    // Ambient floating golden motes
    const posAttr = dustGeo.attributes.position;
    for (let i = 0; i < DUST_COUNT; i++) {
      const ph = dustPhases[i];
      posAttr.array[i * 3] = dustBase[i * 3] + Math.sin(elapsedTime * 0.35 + ph) * 0.22;
      posAttr.array[i * 3 + 1] = dustBase[i * 3 + 1] + Math.sin(elapsedTime * 0.5 + ph * 1.7) * 0.35;
      posAttr.array[i * 3 + 2] = dustBase[i * 3 + 2] + Math.cos(elapsedTime * 0.28 + ph) * 0.18;
    }
    posAttr.needsUpdate = true;

    if (seqState && !seqState.isOrbitDisabled()) {
      if (!dragging) {
        orbit.targetY += orbit.velY;
        orbit.targetX = clamp(orbit.targetX + orbit.velX, orbit.minX, orbit.maxX);
        orbit.velY *= Math.exp(-5.5 * dt);
        orbit.velX *= Math.exp(-5.5 * dt);
        if (orbit.autoSpin !== 0) {
          orbit.targetY += orbit.autoSpin * dt;
        }
      }
      orbit.rotX = lerp(orbit.rotX, orbit.targetX, 1 - Math.exp(-10 * dt));
      orbit.rotY = dampAngle(orbit.rotY, orbit.targetY, 10, dt);
    }

    camera.position.lerp(camGoalPos, 1 - Math.exp(-5.5 * dt));
    camTarget.lerp(camGoalLook, 1 - Math.exp(-5.5 * dt));
    camera.lookAt(camTarget);

    seqState?.update(dt, elapsedTime);
    updateBurst(dt);
    renderer.render(scene, camera);
  }

  function resize() {
    if (disposed) return;
    const { w, h, aspect } = getViewportSize();
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    seqState?.applyCameraForCurrentPhase();
  }

  function setActive(visible) {
    active = Boolean(visible) && !disposed;
    if (active) {
      resize();
      lastTime = performance.now();
      if (rafId == null) {
        rafId = window.requestAnimationFrame(tick);
      }
    } else if (rafId != null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function flipCard() {
    if (disposed || !seqState) return;
    seqState.triggerFlipCard();
  }

  function debugAdvance() {
    if (disposed || !seqState) return;
    seqState.debugAdvance();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    setActive(false);
    clearSequence();

    renderer.domElement.removeEventListener('pointerdown', onPointerDown);
    renderer.domElement.removeEventListener('pointermove', onPointerMove);
    renderer.domElement.removeEventListener('pointerup', onPointerUp);
    renderer.domElement.removeEventListener('pointercancel', onPointerUp);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

    shadowGeo.dispose();
    shadowMat.dispose();
    dustGeo.dispose();
    dustMat.dispose();
    burstGeo.dispose();
    burstMat.dispose();
    glowTex.dispose();
    sparkTex.dispose();
    shadowTex.dispose();
    envTarget.dispose();
    renderer.dispose();

    if (renderer.domElement.parentNode === containerEl) {
      containerEl.removeChild(renderer.domElement);
    }
  }

  resize();

  return {
    startSequence,
    flipCard,
    setActive,
    resize,
    dispose,
    debugAdvance,
  };
}
