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
 * Draws refined minimalist royal vector emblem for each King:
 *  - Melchor: Royal Crown & Gold Treasure Chest (symbol of Gold) + M crest
 *  - Gaspar: Hanging Censer / Incense Vessel with rising wisps (symbol of Frankincense) + G crest
 */
function drawKingEmblem(ctx, cx, cy, scale, king, primaryColor, accentColor, showCrest = true) {
  const isMelchor = String(king || '').toLowerCase() === 'melchor';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Delicate halo ring behind emblem
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = primaryColor;
  ctx.fillStyle = primaryColor;

  if (isMelchor) {
    // --- MELCHOR: Royal Crown (top) + Treasure Chest (bottom) ---
    // Crown base
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-24, -12);
    ctx.lineTo(-30, -34);
    ctx.lineTo(-12, -22);
    ctx.lineTo(0, -40);
    ctx.lineTo(12, -22);
    ctx.lineTo(30, -34);
    ctx.lineTo(24, -12);
    ctx.closePath();
    ctx.stroke();

    // Crown jewel dots
    for (const [jx, jy, jr] of [[-30, -37, 3.2], [0, -43, 3.8], [30, -37, 3.2]]) {
      ctx.beginPath();
      ctx.arc(jx, jy, jr, 0, TWO_PI);
      ctx.fill();
    }

    // Chest lid (arched top)
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-28, 12);
    ctx.quadraticCurveTo(-28, -2, -14, -2);
    ctx.lineTo(14, -2);
    ctx.quadraticCurveTo(28, -2, 28, 12);
    ctx.closePath();
    ctx.stroke();

    // Chest body
    ctx.beginPath();
    ctx.rect(-28, 12, 56, 26);
    ctx.stroke();

    // Vertical brass bands
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-14, -2);
    ctx.lineTo(-14, 38);
    ctx.moveTo(14, -2);
    ctx.lineTo(14, 38);
    ctx.stroke();

    // Central diamond clasp
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(7, 13);
    ctx.lineTo(0, 20);
    ctx.lineTo(-7, 13);
    ctx.closePath();
    ctx.fill();

    if (showCrest) {
      ctx.font = `700 18px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('M', 0, 72);
    }
  } else {
    // --- GASPAR: Incense Censer / Vessel with rising wisps & Star ---
    // Top Bethlehem 4-point star
    drawFourPointStar(ctx, 0, -40, 9.5, primaryColor);

    // Rising delicate incense wisps
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.bezierCurveTo(-18, -16, -6, -24, -12, -32);
    ctx.moveTo(0, -10);
    ctx.bezierCurveTo(6, -18, -6, -25, 0, -33);
    ctx.moveTo(12, -8);
    ctx.bezierCurveTo(6, -16, 18, -24, 12, -32);
    ctx.stroke();

    // Conical pierced lid dome
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-24, 6);
    ctx.quadraticCurveTo(-14, -10, 0, -12);
    ctx.quadraticCurveTo(14, -10, 24, 6);
    ctx.closePath();
    ctx.stroke();

    // Vessel bowl rim & curved basin
    ctx.beginPath();
    ctx.moveTo(-28, 8);
    ctx.lineTo(28, 8);
    ctx.quadraticCurveTo(24, 28, 0, 30);
    ctx.quadraticCurveTo(-24, 28, -28, 8);
    ctx.stroke();

    // Decorative filigree dots along lid
    for (const dx of [-10, 0, 10]) {
      ctx.beginPath();
      ctx.arc(dx, 0, 2.2, 0, TWO_PI);
      ctx.fill();
    }

    // Chalice stem & pedestal foot
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.lineTo(0, 39);
    ctx.moveTo(-15, 41);
    ctx.quadraticCurveTo(0, 36, 15, 41);
    ctx.stroke();

    // Subtle side handles
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-28, 15, 5.5, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(28, 15, 5.5, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();

    if (showCrest) {
      ctx.font = `700 18px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('G', 0, 72);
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

function createRoyalPaperTextures() {
  const size = 512;
  const col = createCanvas(size, size);
  const cctx = col.getContext('2d');
  const bmp = createCanvas(size, size);
  const bctx = bmp.getContext('2d');

  cctx.fillStyle = '#730f25';
  cctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    cctx.fillStyle = y % 8 === 0 ? 'rgba(255,215,170,0.024)' : 'rgba(20,0,6,0.032)';
    cctx.fillRect(0, y, size, 1);
    bctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.09)';
    bctx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 4) {
    cctx.fillStyle = x % 8 === 0 ? 'rgba(255,220,180,0.022)' : 'rgba(20,0,6,0.028)';
    cctx.fillRect(x, 0, 1, size);
    bctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    bctx.fillRect(x, 0, 1, size);
  }

  cctx.strokeStyle = 'rgba(244, 198, 104, 0.085)';
  cctx.lineWidth = 1;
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

      cctx.fillStyle = 'rgba(255, 224, 148, 0.09)';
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
  map.repeat.set(0.48, 0.48);
  const bumpMap = new THREE.CanvasTexture(bmp);
  bumpMap.wrapS = bumpMap.wrapT = THREE.MirroredRepeatWrapping;
  bumpMap.repeat.set(0.48, 0.48);
  return { map, bumpMap };
}

function createGoldRibbonTexture() {
  const c = createCanvas(256, 256);
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0.0, '#c8922d');
  g.addColorStop(0.18, '#f6d57c');
  g.addColorStop(0.45, '#ffeab0');
  g.addColorStop(0.75, '#e8b954');
  g.addColorStop(1.0, '#b98020');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,252,230,0.12)' : 'rgba(130,85,18,0.08)';
    ctx.fillRect(0, y, 256, 1);
  }

  ctx.fillStyle = 'rgba(255,244,200,0.68)';
  ctx.fillRect(10, 0, 4, 256);
  ctx.fillRect(242, 0, 4, 256);
  ctx.strokeStyle = 'rgba(125,78,10,0.55)';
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

function paintGiftTagCanvas(canvas, profile) {
  const ctx = canvas.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 512, 300);
  bg.addColorStop(0, '#fffaf0');
  bg.addColorStop(0.5, '#f6ecda');
  bg.addColorStop(1, '#eadbc0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 300);

  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180,145,88,0.05)' : 'rgba(255,255,255,0.16)';
    ctx.fillRect(((i * 97) % 512), ((i * 131) % 300), 3, 1);
  }

  ctx.strokeStyle = '#c99330';
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, 476, 264);
  ctx.strokeStyle = 'rgba(176,120,26,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 452, 240);

  ctx.fillStyle = '#c99330';
  ctx.beginPath();
  ctx.arc(62, 150, 19, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = '#4e1222';
  ctx.beginPath();
  ctx.arc(62, 150, 10, 0, TWO_PI);
  ctx.fill();

  // Crisp vector royal crown mark
  ctx.fillStyle = '#c68d26';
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
  const king = (profile?.king || 'Gaspar').toUpperCase();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8d6424';
  ctx.font = `700 22px ${FONT_BODY}`;
  drawTrackedText(ctx, 'PARA:', 274, 120, 4);

  ctx.fillStyle = '#2d0c18';
  ctx.font = `700 58px ${FONT_DISPLAY}`;
  ctx.fillText(name, 274, 172, 340);

  ctx.strokeStyle = 'rgba(198,141,38,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(160, 214);
  ctx.lineTo(388, 214);
  ctx.stroke();

  ctx.fillStyle = '#6f4c1a';
  ctx.font = `600 24px ${FONT_BODY}`;
  drawTrackedText(ctx, `DE: ${king}`, 274, 240, 3);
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

function createSealMedallionTexture(labelNum) {
  const c = createCanvas(256, 256);
  const ctx = c.getContext('2d');

  const bg = ctx.createRadialGradient(128, 112, 16, 128, 128, 124);
  bg.addColorStop(0, '#fff7d4');
  bg.addColorStop(0.35, '#ffcf63');
  bg.addColorStop(0.72, '#4cc4ff');
  bg.addColorStop(1, '#12538a');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, TWO_PI);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, TWO_PI);
  ctx.stroke();

  ctx.fillStyle = 'rgba(8, 26, 52, 0.88)';
  ctx.beginPath();
  ctx.arc(128, 128, 84, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#ffe28e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 94px ${FONT_DISPLAY}`;
  ctx.fillText(String(labelNum), 128, 132);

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
  const w = c.width;
  const h = c.height;
  const ctx = c.getContext('2d');

  // Deep royal obsidian-velvet backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0.0, '#12152a');
  bg.addColorStop(0.5, '#1b1b34');
  bg.addColorStop(1.0, '#0c0f1f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Warm champagne center glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, w * 0.46);
  glow.addColorStop(0.0, 'rgba(245, 196, 81, 0.16)');
  glow.addColorStop(0.6, 'rgba(212, 148, 34, 0.05)');
  glow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Double gold pinstripe frame
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.50)';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, w - 56, h - 56);
  ctx.strokeStyle = 'rgba(255, 232, 160, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  // Corner 4-point gold stars
  drawFourPointStar(ctx, 64, 64, 10, 'rgba(255, 224, 136, 0.65)');
  drawFourPointStar(ctx, w - 64, 64, 10, 'rgba(255, 224, 136, 0.65)');
  drawFourPointStar(ctx, 64, h - 64, 10, 'rgba(255, 224, 136, 0.65)');
  drawFourPointStar(ctx, w - 64, h - 64, 10, 'rgba(255, 224, 136, 0.65)');

  // Circular gold medallion holding pure vector flip-arrow icon (NO emoji)
  const iconY = h * 0.365;
  ctx.strokeStyle = 'rgba(255, 224, 136, 0.55)';
  ctx.fillStyle = 'rgba(255, 214, 110, 0.08)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w * 0.5, iconY, 64, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  drawFlipArrowIcon(ctx, w * 0.5, iconY, 44, '#FFE59B');

  // Clean Outfit typography: strictly "Cara incorrecta"
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFE9A8';
  ctx.font = `600 84px ${FONT_DISPLAY}`;
  ctx.fillText('Cara incorrecta', w * 0.5, h * 0.665, w - 120);
}

function paintBackUnderCanvas(c) {
  const w = c.width;
  const h = c.height;
  const ctx = c.getContext('2d');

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
  drawTrackedText(ctx, 'LO ENCONTRASTE', w * 0.5, h * 0.24 + 1, 5);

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
  drawTrackedText(ctx, 'entre CIELOS · MADRID', w * 0.5, h * 0.745, 3);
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
    ctx.strokeStyle = 'rgba(168, 122, 34, 0.58)';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, w - 56, h - 56);
    ctx.strokeStyle = 'rgba(16, 42, 84, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(42, 42, w - 84, h - 84);

    // Subtle corner stars in gold
    drawFourPointStar(ctx, 68, 68, 13, '#b88424');
    drawFourPointStar(ctx, w - 68, 68, 13, '#b88424');
    drawFourPointStar(ctx, 68, h - 68, 13, '#b88424');
    drawFourPointStar(ctx, w - 68, h - 68, 13, '#b88424');

    // Prominent custom vector King emblem in crisp warm gold lines
    drawKingEmblem(
      ctx,
      w * 0.5,
      h * 0.31,
      1.26,
      king,
      '#9e6c14',
      'rgba(168, 122, 34, 0.38)',
      true,
    );

    // Clean Outfit typography: back foil uses regal Orient wording without label prefixes or emojis
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#6f4e16';
    ctx.font = `600 28px ${FONT_DISPLAY}`;
    drawTrackedText(ctx, 'ENVIADO DESDE ORIENTE', w * 0.5, h * 0.615, 7);

    // Subtle gold hairline under top line
    ctx.strokeStyle = 'rgba(158, 108, 20, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 150, h * 0.665);
    ctx.lineTo(w * 0.5 + 150, h * 0.665);
    ctx.stroke();

    ctx.fillStyle = '#11294f';
    ctx.font = `600 74px ${FONT_DISPLAY}`;
    ctx.fillText('Otra oportunidad', w * 0.5, h * 0.77, w - 150);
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

    // Refined thin ornamental double border
    ctx.strokeStyle = 'rgba(72, 34, 6, 0.48)';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, w - 56, h - 56);
    ctx.strokeStyle = 'rgba(72, 34, 6, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(42, 42, w - 84, h - 84);

    drawFourPointStar(ctx, 68, 68, 13, '#5c3108');
    drawFourPointStar(ctx, w - 68, 68, 13, '#5c3108');
    drawFourPointStar(ctx, 68, h - 68, 13, '#5c3108');
    drawFourPointStar(ctx, w - 68, h - 68, 13, '#5c3108');

    // Subtle King vector emblem (minimalist bronze linework)
    drawKingEmblem(
      ctx,
      w * 0.5,
      h * 0.34,
      1.08,
      king,
      'rgba(62, 28, 4, 0.78)',
      'rgba(72, 34, 6, 0.24)',
      false,
    );

    // Subtle thin pill framing the clean Outfit CTA
    ctx.fillStyle = 'rgba(58, 30, 8, 0.08)';
    ctx.strokeStyle = 'rgba(72, 34, 6, 0.42)';
    ctx.lineWidth = 3;
    drawRoundedRectPath(ctx, 180, h * 0.56, w - 360, 128, 64);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2d1404';
    ctx.font = `700 68px ${FONT_DISPLAY}`;
    drawTrackedText(ctx, 'RASCA AQUÍ', w * 0.5, h * 0.56 + 66, 8);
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

  function getBox1CameraGoal() {
    const dist = getResponsiveDistance(9.6, 8.2);
    return {
      camPos: new THREE.Vector3(0, 1.32, dist),
      lookPos: new THREE.Vector3(0, 0.20, 0),
    };
  }

  function getBox2CameraGoal() {
    const dist = getResponsiveDistance(8.0, 6.9);
    return {
      camPos: new THREE.Vector3(0, 1.28, dist),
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
  // BUILDER 1: Royal Crimson Box 1
  // =========================================================================

  function buildBox1(profile) {
    const group = new THREE.Group();
    const paperTex = createRoyalPaperTextures();
    trackTex(paperTex.map);
    trackTex(paperTex.bumpMap);
    const goldTex = createGoldRibbonTexture();
    trackTex(goldTex);

    const tagCanvas = createCanvas(512, 300);
    paintGiftTagCanvas(tagCanvas, profile);
    const tagTex = trackTex(new THREE.CanvasTexture(tagCanvas));
    tagTex.colorSpace = THREE.SRGBColorSpace;
    tagTex.anisotropy = 4;

    const boxMat = trackMat(new THREE.MeshStandardMaterial({
      map: paperTex.map,
      bumpMap: paperTex.bumpMap,
      bumpScale: 0.022,
      roughness: 0.44,
      metalness: 0.14,
      envMapIntensity: 0.85,
    }));

    const velvetMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x260510,
      roughness: 0.92,
      metalness: 0.05,
    }));

    const goldMat = trackMat(new THREE.MeshStandardMaterial({
      map: goldTex,
      color: 0xffe49c,
      roughness: 0.24,
      metalness: 0.92,
      envMapIntensity: 1.5,
    }));

    const goldSolidMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xf4c861,
      roughness: 0.22,
      metalness: 0.94,
      envMapIntensity: 1.55,
    }));

    const boxW = 1.92;
    const boxH = 1.48;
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
    const bodyMesh = new THREE.Mesh(bodyGeo, boxMat);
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

    const seamMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffdd78,
      transparent: true,
      opacity: 0.0,
    }));
    const seamGlow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(boxW - 0.06, 0.06, boxW - 0.06)),
      seamMat,
    );
    seamGlow.position.y = boxH / 2 - 0.09;
    group.add(seamGlow);

    // Lid
    const lidGroup = new THREE.Group();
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
    const lidMesh = new THREE.Mesh(lidGeo, boxMat);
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

    // Ribbons & Bow
    const ribbonGroup = new THREE.Group();
    group.add(ribbonGroup);

    const rWidth = 0.28;
    const rSpanBody = boxW + 0.085;
    const rSpanLid = lidW + 0.09;

    const bodyBandH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rSpanBody, boxH + 0.04, rWidth)), goldMat);
    bodyBandH.position.y = -0.10;
    ribbonGroup.add(bodyBandH);

    const bodyBandV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rWidth, boxH + 0.04, rSpanBody)), goldMat);
    bodyBandV.position.y = -0.10;
    ribbonGroup.add(bodyBandV);

    const lidBandY = boxH / 2 + 0.13;
    const lidBandH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rSpanLid, lidH + 0.08, rWidth)), goldMat);
    lidBandH.position.y = lidBandY;
    ribbonGroup.add(lidBandH);

    const lidBandV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(rWidth, lidH + 0.08, rSpanLid)), goldMat);
    lidBandV.position.y = lidBandY;
    ribbonGroup.add(lidBandV);

    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, boxH / 2 + lidH - 0.12, 0);
    ribbonGroup.add(bowGroup);

    const addBowLoop = (angleY, scaleX, scaleY, tiltZ) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, 0),
        new THREE.Vector3(0.26 * scaleX, 0.24 * scaleY, 0.08),
        new THREE.Vector3(0.68 * scaleX, 0.42 * scaleY, 0.04),
        new THREE.Vector3(0.84 * scaleX, 0.18 * scaleY, -0.02),
        new THREE.Vector3(0.45 * scaleX, 0.02, -0.05),
        new THREE.Vector3(0, 0.01, 0),
      ]);
      const geo = trackGeo(new THREE.TubeGeometry(curve, 24, 0.095, 10, false));
      geo.scale(1, 0.85, 1.35);
      const mesh = new THREE.Mesh(geo, goldMat);
      mesh.rotation.y = angleY;
      mesh.rotation.z = tiltZ;
      bowGroup.add(mesh);
    };

    addBowLoop(0, 1.02, 1.0, 0.06);
    addBowLoop(Math.PI, 1.02, 1.0, 0.06);
    addBowLoop(Math.PI / 2, 0.9, 0.88, 0.08);
    addBowLoop(-Math.PI / 2, 0.9, 0.88, 0.08);
    addBowLoop(0.68, 0.72, 1.15, -0.14);
    addBowLoop(0.68 + Math.PI, 0.72, 1.15, -0.14);

    for (const sign of [-1, 1]) {
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sign * 0.08, 0.02, 0.12),
        new THREE.Vector3(sign * 0.28, -0.01, 0.56),
        new THREE.Vector3(sign * 0.44, -0.05, 0.98),
        new THREE.Vector3(sign * 0.52, -0.26, 1.16),
      ]);
      const tailGeo = trackGeo(new THREE.TubeGeometry(tailCurve, 18, 0.065, 8, false));
      tailGeo.scale(1.2, 0.28, 1);
      bowGroup.add(new THREE.Mesh(tailGeo, goldMat));
    }

    const knotGeo = trackGeo(new THREE.SphereGeometry(0.18, 20, 16));
    knotGeo.scale(1.2, 0.86, 1.1);
    const knot = new THREE.Mesh(knotGeo, goldSolidMat);
    knot.position.y = 0.1;
    bowGroup.add(knot);

    // Gift Tag
    const tagPivot = new THREE.Group();
    tagPivot.position.set(0.32, 0.06, 0.42);
    bowGroup.add(tagPivot);

    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, 0.02, -0.22),
      new THREE.Vector3(-0.08, 0.06, 0.18),
      new THREE.Vector3(0.18, -0.04, 0.52),
      new THREE.Vector3(0.32, -0.18, 0.78),
    ]);
    tagPivot.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(cordCurve, 16, 0.016, 6, false)), goldSolidMat));

    const tagMatFront = trackMat(new THREE.MeshStandardMaterial({
      map: tagTex,
      roughness: 0.46,
      metalness: 0.08,
    }));
    const tagMatEdge = trackMat(new THREE.MeshStandardMaterial({
      color: 0xc99330,
      roughness: 0.35,
      metalness: 0.75,
    }));
    const tagMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.96, 0.56, 0.028)),
      [tagMatEdge, tagMatEdge, tagMatEdge, tagMatEdge, tagMatFront, tagMatFront],
    );
    tagMesh.position.set(0.58, -0.34, 0.86);
    tagMesh.rotation.set(-0.28, -0.12, -0.14);
    tagPivot.add(tagMesh);

    const hitSphere = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(1.75, 12, 12)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    group.add(hitSphere);

    return {
      group,
      boxH,
      lidGroup,
      ribbonGroup,
      tagPivot,
      seamMat,
      hitTargets: [hitSphere, bodyMesh, lidMesh, tagMesh],
      repaintFonts: () => {
        paintGiftTagCanvas(tagCanvas, profile);
        tagTex.needsUpdate = true;
      },
    };
  }

  // =========================================================================
  // BUILDER 2: Mirrored Obsidian Box 2 with 3 Edge-Mounted 90-Degree Seals
  // =========================================================================

  function buildBox2() {
    const group = new THREE.Group();

    const mirrorTex = createMirroredObsidianTexture();
    trackTex(mirrorTex);
    const goldTex = createGoldRibbonTexture();
    trackTex(goldTex);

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

    const sealStrapMat = trackMat(new THREE.MeshStandardMaterial({
      map: goldTex,
      color: 0xffe49e,
      roughness: 0.22,
      metalness: 0.86,
      emissive: new THREE.Color(0x1f6294),
      emissiveIntensity: 0.38,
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

    // 3 EDGE-MOUNTED 90-DEGREE SECURITY SEALS on 3 DIFFERENT edges of the lid seam!
    // Each seal lives in local edge space where:
    //   +Y is straight up out of the top face,
    //   +Z is straight out of the vertical side face,
    //   the 90-degree edge ridge runs along local X at (y=0, z=0).
    // Rotating around Y places it identically on front-top, right-top, or back-top edge!
    const EDGE_OFFSET = HALF + 0.056; // Hugs directly outside the 0.0475 gold edge trim
    const STRAP_W = 0.28;
    const STRAP_LEN = 0.44;
    const STRAP_T = 0.028;

    const topLegGeo = trackGeo(new THREE.BoxGeometry(STRAP_W, STRAP_T, STRAP_LEN));
    const sideLegGeo = trackGeo(new THREE.BoxGeometry(STRAP_W, STRAP_LEN, STRAP_T));
    const bendGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, STRAP_W + 0.012, 14));
    bendGeo.rotateZ(Math.PI / 2);

    const medallionGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.22, 0.055, 28));
    medallionGeo.rotateX(Math.PI / 2);
    const badgeFaceGeo = trackGeo(new THREE.CircleGeometry(0.195, 32));
    const ringGeo = trackGeo(new THREE.RingGeometry(0.22, 0.255, 32));
    const hitGeo = trackGeo(new THREE.SphereGeometry(0.49, 12, 12));
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

    const sideGoldMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.2,
      metalness: 0.9,
    }));

    const edgeConfigs = [
      // Seal 1: Front-Top Edge (straddling top face & front face)
      {
        id: 0,
        label: '1',
        pos: new THREE.Vector3(0, EDGE_OFFSET, EDGE_OFFSET),
        rotY: 0,
        burstDir: new THREE.Vector3(0, 1, 1).normalize(),
      },
      // Seal 2: Right-Top Edge (straddling top face & right face)
      {
        id: 1,
        label: '2',
        pos: new THREE.Vector3(EDGE_OFFSET, EDGE_OFFSET, 0),
        rotY: Math.PI / 2,
        burstDir: new THREE.Vector3(1, 1, 0).normalize(),
      },
      // Seal 3: Back-Left Top Edge (straddling top face & back face)
      {
        id: 2,
        label: '3',
        pos: new THREE.Vector3(-0.22, EDGE_OFFSET, -EDGE_OFFSET),
        rotY: Math.PI,
        burstDir: new THREE.Vector3(-0.25, 1, -1).normalize(),
      },
    ];

    const seals = [];
    const hitTargets = [];

    for (const cfg of edgeConfigs) {
      const anchor = new THREE.Group();
      anchor.position.copy(cfg.pos);
      anchor.rotation.y = cfg.rotY;
      group.add(anchor);

      const badgeTex = trackTex(createSealMedallionTexture(cfg.label));
      const faceMat = trackMat(new THREE.MeshStandardMaterial({
        map: badgeTex,
        emissive: new THREE.Color(0x52caff),
        emissiveIntensity: 0.42,
        roughness: 0.22,
        metalness: 0.35,
      }));

      // Top half (lifts up & back when seal splits!)
      const topHalf = new THREE.Group();
      anchor.add(topHalf);
      const topLeg = new THREE.Mesh(topLegGeo, sealStrapMat);
      topLeg.position.set(0, 0, -STRAP_LEN / 2);
      topHalf.add(topLeg);
      const bendHalfTop = new THREE.Mesh(bendGeo, goldMat);
      bendHalfTop.position.set(0, 0.008, -0.008);
      topHalf.add(bendHalfTop);

      // Side half (snaps out & down when seal splits!)
      const sideHalf = new THREE.Group();
      anchor.add(sideHalf);
      const sideLeg = new THREE.Mesh(sideLegGeo, sealStrapMat);
      sideLeg.position.set(0, -STRAP_LEN / 2, 0);
      sideHalf.add(sideLeg);
      const bendHalfSide = new THREE.Mesh(bendGeo, goldMat);
      bendHalfSide.position.set(0, -0.008, 0.008);
      sideHalf.add(bendHalfSide);

      // Sleek embossed circular medallion mounted RIGHT ON THE 45-DEGREE EDGE BEVEL!
      const medPivot = new THREE.Group();
      medPivot.position.set(0, 0.03, 0.03);
      medPivot.rotation.x = -Math.PI / 4; // faces cleanly diagonally up-and-out!
      anchor.add(medPivot);

      const medallion = new THREE.Mesh(medallionGeo, sideGoldMat);
      medPivot.add(medallion);

      const badgeFront = new THREE.Mesh(badgeFaceGeo, faceMat);
      badgeFront.position.z = 0.032;
      medPivot.add(badgeFront);

      const badgeBack = new THREE.Mesh(badgeFaceGeo, faceMat);
      badgeBack.rotation.y = Math.PI;
      badgeBack.position.z = -0.032;
      medPivot.add(badgeBack);

      // Subtle glowing halo hugging the edge medallion
      const pulseMat = trackMat(new THREE.MeshBasicMaterial({
        color: 0x74dcff,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }));
      const pulseRing = new THREE.Mesh(ringGeo, pulseMat);
      pulseRing.position.z = 0.034;
      medPivot.add(pulseRing);

      // Generous invisible raycast hitbox centered directly on the edge seal
      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.set(0, 0.03, 0.03);
      hit.userData.sealIndex = cfg.id;
      anchor.add(hit);
      hitTargets.push(hit);

      seals.push({
        cfg,
        anchor,
        topHalf,
        sideHalf,
        medPivot,
        pulseRing,
        pulseMat,
        hit,
        broken: false,
        breakT: 0,
      });
    }

    return { group, facePivots, seals, hitTargets };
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
      roughness: 0.54,
      metalness: 0.05,
      envMapIntensity: 0.72,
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
      roughness: 0.26,
      metalness: 0.14,
      envMapIntensity: 1.15,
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
      const underCanvas = createCanvas(TEX_W, TEX_H);
      if (variant === 'back') paintBackUnderCanvas(underCanvas);
      else paintFrontUnderCanvas(underCanvas);

      const foilCanvas = createCanvas(TEX_W, TEX_H);
      const foilCtx = foilCanvas.getContext('2d', { willReadFrequently: true });
      paintScratchFoilCanvas(foilCtx, TEX_W, TEX_H, variant, profile);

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
        if (variant === 'back') paintBackUnderCanvas(underCanvas);
        else paintFrontUnderCanvas(underCanvas);
        if (!touched) {
          paintScratchFoilCanvas(foilCtx, TEX_W, TEX_H, variant, profile);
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

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Build all 4 nested physical objects ONCE in the exact same 3D scene!
    const box1 = buildBox1(profile);
    const box2 = buildBox2();
    const env = buildEnvelope(profile);
    const card = buildScratchCard(profile);

    // True Russian-doll physical nesting:
    //   rootGroup -> box1 -> box2 -> env -> card
    rootGroup.add(box1.group);

    box2.group.scale.setScalar(0.55);
    box2.group.position.set(0, -0.22, 0);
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
    const b1Goal = getBox1CameraGoal();
    camGoalPos.copy(b1Goal.camPos);
    camGoalLook.copy(b1Goal.lookPos);
    camera.position.copy(camGoalPos);
    camTarget.copy(camGoalLook);

    orbit.rotX = 0.26;
    orbit.targetX = 0.26;
    orbit.rotY = -0.45;
    orbit.targetY = -0.45;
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
      if (!isBack && ratio >= 0.42) {
        frontCleared = true;
        frontRevealedAt = performance.now();
        pointerDownAfterReveal = false;
        frontFadeT = 0;
        isScratching = false;
        phase = 'scratchFrontRevealed';
        spawnBurst(new THREE.Vector3(0, 0, 0.25), {
          count: 42,
          colors: [0xffe796, 0xffc64b, 0xffffff],
          speed: 2.8,
          upBias: 1.1,
          life: 0.9,
        });
        onSfx?.('troll');
        onPhaseChange?.('scratchFrontRevealed');
      } else if (isBack && ratio >= 0.38) {
        backCleared = true;
        backFadeT = 0;
        isScratching = false;
        celebrateT = 0;
        phase = 'scratchBackRevealed';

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
        onPhaseChange?.('scratchBackRevealed');
        scheduleTimer(() => onComplete?.(), 1050);
      }
    }

    function triggerBox1Step() {
      if (phase !== 'box1') return;
      onUserInteract?.();
      if (box1Step === 0) {
        box1Step = 1;
        ribbonsFlying = true;
        ribbonT = 0;
        spawnBurst(new THREE.Vector3(0, 1.15, 0), {
          count: 52,
          colors: [0xffe796, 0xffc64b, 0xffffff, 0xff8ea2],
          speed: 3.1,
          upBias: 1.7,
        });
        onSfx?.('ribbon');
      } else if (box1Step === 1) {
        box1Step = 2;
        box1ShakeT = 0.80;
        spawnBurst(new THREE.Vector3(0, 0.72, 0), {
          count: 34,
          colors: [0xffe796, 0xffcf5c, 0x87d8ff],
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
          colors: [0xffe58c, 0xffffff, 0x74d1ff, 0xffbe4a],
          speed: 4.1,
          upBias: 2.4,
          life: 1.45,
        });
        onSfx?.('openBox');

        const b2Goal = getBox2CameraGoal();
        camGoalPos.copy(b2Goal.camPos);
        camGoalLook.copy(b2Goal.lookPos);
      }
    }

    function breakBox2Seal(sealObj) {
      if (phase !== 'box2' || !sealObj || sealObj.broken) return;
      onUserInteract?.();
      sealObj.broken = true;
      sealObj.breakT = 0;
      if (sealObj.hit) sealObj.hit.visible = false;
      box2Broken++;

      // Short tactile shake impulse ONLY — NEVER modifies orbit.targetX / orbit.targetY!
      box2ShakeT = 0.30;

      const wp = new THREE.Vector3();
      sealObj.medPivot.getWorldPosition(wp);
      spawnBurst(wp, {
        count: 48,
        colors: [0x6fd8ff, 0xffe48e, 0xffffff],
        speed: 3.1,
        upBias: 1.0,
        life: 1.0,
      });

      if (box2Broken < 3) {
        onSfx?.('seal');
      } else {
        phase = 'trans_b2_env';
        box2UnfoldT = 0;
        transT = 0;
        detachedInPhase = false;
        box2Fader = createGroupFader(box2.group, new Set([env.group]));

        spawnBurst(new THREE.Vector3(0, 0.35, 0), {
          count: 105,
          colors: [0xffe58c, 0x74d1ff, 0xffffff, 0xffc64b],
          speed: 4.3,
          upBias: 1.9,
          life: 1.4,
        });
        onSfx?.('openBox');

        const envGoal = getEnvelopeCameraGoal(false);
        camGoalPos.copy(envGoal.camPos);
        camGoalLook.copy(envGoal.lookPos);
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
      if (disposed || phase !== 'scratchFrontRevealed' || scratchFlipped) return;
      onUserInteract?.();
      phase = 'scratchFlip';
      flipT = 0;
      isScratching = false;
      isTiltDragging = false;
      onSfx?.('flip');
    }

    function debugAdvance() {
      if (disposed) return;
      if (phase === 'box1') {
        triggerBox1Step();
      } else if (phase === 'box2') {
        const next = box2.seals.find((s) => !s.broken);
        if (next) breakBox2Seal(next);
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
      if (phase === 'box1') goal = getBox1CameraGoal();
      else if (phase === 'trans_b1_b2' || phase === 'box2') goal = getBox2CameraGoal();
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
          // Pick closest unbroken seal hit
          for (const h of hits) {
            const idx = h.object.userData.sealIndex;
            if (idx !== undefined && box2.seals[idx] && !box2.seals[idx].broken) {
              breakBox2Seal(box2.seals[idx]);
              return;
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
      // Animate pulsing edge seals while Box 2 is inside Box 1 or active
      if (phase === 'box1' || phase === 'trans_b1_b2' || phase === 'box2') {
        for (let i = 0; i < box2.seals.length; i++) {
          const s = box2.seals[i];
          if (!s.broken) {
            const p = (Math.sin(t * 4.2 + i * 1.4) + 1) * 0.5;
            s.pulseRing.scale.setScalar(1 + p * 0.18);
            s.pulseMat.opacity = 0.65 - p * 0.52;
          }
        }
      }

      // Split & fly Box 2 edge seal halves apart!
      if (phase === 'box2' || phase === 'trans_b2_env') {
        for (const s of box2.seals) {
          if (!s.broken || !s.anchor.visible) continue;
          s.breakT += dt;
          const p = clamp(s.breakT / 0.62, 0, 1);
          const e = easeOutCubic(p);

          // Top strap flies up & back
          s.topHalf.position.set(0, e * 0.95, -e * 0.85);
          s.topHalf.rotation.x = -e * 3.1;
          s.topHalf.rotation.z = e * 1.4;

          // Side strap flies outward & down
          s.sideHalf.position.set(0, -e * 0.72, e * 1.15);
          s.sideHalf.rotation.x = e * 3.4;
          s.sideHalf.rotation.z = -e * 1.2;

          // Medallion pops diagonally outward & spins off
          s.medPivot.position.set(0, 0.03 + e * 1.15, 0.03 + e * 1.25);
          s.medPivot.rotation.z = e * 5.2;
          s.medPivot.scale.setScalar(Math.max(0.01, 1 - p * 0.92));

          s.topHalf.scale.setScalar(Math.max(0.01, 1 - p * 0.85));
          s.sideHalf.scale.setScalar(Math.max(0.01, 1 - p * 0.85));
          s.pulseRing.visible = false;

          if (p >= 1) s.anchor.visible = false;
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
          box1.tagPivot.rotation.z = Math.sin(t * 2.1) * 0.05;
        } else {
          ribbonT += dt;
          const p = clamp(ribbonT / 0.95, 0, 1);
          const e = easeOutCubic(p);
          box1.ribbonGroup.position.y = e * 4.4;
          box1.ribbonGroup.rotation.y = e * 3.8;
          box1.ribbonGroup.rotation.z = e * 0.55;
          box1.ribbonGroup.scale.setScalar(Math.max(0.01, 1 - p * 0.82));
          if (p >= 1) box1.ribbonGroup.visible = false;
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
          tTargetQuat.setFromEuler(new THREE.Euler(0.32, -0.44, 0, 'YXZ'));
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

          innerGlowLight.color.setHex(0x88d8ff);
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
            orbit.maxX = 0.96;
            orbit.autoSpin = 0.0; // NEVER auto-spin on Box 2!
            phase = 'box2';
            onPhaseChange?.('box2');
          }
        } else {
          // Initial pop lift inside Box 1 before detaching
          box2.group.position.y = lerp(-0.22, 0.36, easeOutCubic(transT / 0.14));
          innerGlowLight.color.setHex(0x88d8ff);
          innerGlowLight.intensity = 4.2;
        }
      }

      // ---- PHASE: box2 (360° free orbit, NO auto-rotation on seal break!) ----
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
        innerGlowLight.color.setHex(0x69cbff);
        innerGlowLight.intensity = 1.05 + Math.sin(t * 3.0) * 0.32;
      }

      // ---- TRANSITION: box2 -> envelope (unfold + continuous rise!) ----
      else if (phase === 'trans_b2_env') {
        box2UnfoldT += dt;
        transT += dt;

        // Bloom all 4 walls + top lid cleanly outward
        const up = clamp(box2UnfoldT / 0.72, 0, 1);
        const ue = easeOutBack(up);
        const openAngle = ue * (Math.PI * 0.58);
        box2.facePivots.front.rotation.x = openAngle;
        box2.facePivots.back.rotation.x = -openAngle;
        box2.facePivots.right.rotation.z = -openAngle;
        box2.facePivots.left.rotation.z = openAngle;
        box2.facePivots.top.rotation.x = -ue * (Math.PI * 0.85);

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

        if (phase === 'scratchBackRevealed') {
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
