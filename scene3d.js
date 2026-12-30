import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const TWO_PI = Math.PI * 2;
const DRAG_THRESHOLD_PX = 10;
const SWIPE_UP_THRESHOLD_PX = 38;
const SWIPE_HORIZ_THRESHOLD_PX = 58;

// Canonical dimensions shared across nested Russian-doll instances
const BOX2_SIZE = 1.62;
const ENV_W = 3.20;
const ENV_H = 2.08;
const ENV_CARD_W = 2.48;
const ENV_CARD_H = 1.54;
const SCRATCH_CARD_W = 3.10;
const SCRATCH_CARD_H = 2.00;
const SCRATCH_CARD_DEPTH = 0.092;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp(t, 0, 1);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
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

// =========================================================================
// Procedural High-Resolution PBR Textures & Studio Environment Map
// =========================================================================

function createStudioEnvMap(renderer) {
  const c = createCanvas(512, 256);
  const ctx = c.getContext('2d');

  // Deep midnight-royal backdrop with warm-to-celestial horizon
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0.0, '#10244a');
  bg.addColorStop(0.35, '#1d325e');
  bg.addColorStop(0.55, '#181426');
  bg.addColorStop(0.78, '#2a1622');
  bg.addColorStop(1.0, '#0a0912');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Overhead warm champagne softbox
  const topBox = ctx.createRadialGradient(210, 48, 8, 210, 48, 120);
  topBox.addColorStop(0, 'rgba(255, 244, 212, 1.0)');
  topBox.addColorStop(0.35, 'rgba(255, 216, 145, 0.72)');
  topBox.addColorStop(1, 'rgba(255, 200, 120, 0.0)');
  ctx.fillStyle = topBox;
  ctx.fillRect(0, 0, 512, 256);

  // Cool celestial sky-blue rim strip (entre CIELOS accent)
  const rim = ctx.createRadialGradient(410, 96, 6, 410, 96, 115);
  rim.addColorStop(0, 'rgba(195, 236, 255, 1.0)');
  rim.addColorStop(0.4, 'rgba(105, 198, 255, 0.65)');
  rim.addColorStop(1, 'rgba(70, 150, 255, 0.0)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, 512, 256);

  // Crisp studio vertical light strips for metallic reflections
  ctx.fillStyle = 'rgba(255, 246, 224, 0.85)';
  ctx.fillRect(88, 28, 18, 110);
  ctx.fillStyle = 'rgba(165, 225, 255, 0.8)';
  ctx.fillRect(326, 36, 14, 98);
  ctx.fillStyle = 'rgba(255, 218, 152, 0.55)';
  ctx.fillRect(18, 118, 476, 10);

  // Warm floor bounce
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

  // Subtle 4-point star flare
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 30 : 6;
    const a = (i * Math.PI) / 4;
    const x = 32 + Math.cos(a) * r;
    const y = 32 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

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

  // Uniform deep royal crimson base (zero tile seams)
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

  // Embossed royal diamond micro-pattern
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

function createGiftTagTexture(profile) {
  const c = createCanvas(512, 300);
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 512, 300);
  bg.addColorStop(0, '#fffaf0');
  bg.addColorStop(0.5, '#f6ecda');
  bg.addColorStop(1, '#eadbc0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 300);

  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180,145,88,0.05)' : 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.random() * 512, Math.random() * 300, 3, 1);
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

  ctx.fillStyle = '#c68d26';
  ctx.beginPath();
  ctx.moveTo(256, 86);
  ctx.lineTo(240, 62);
  ctx.lineTo(256, 70);
  ctx.lineTo(272, 52);
  ctx.lineTo(288, 70);
  ctx.lineTo(304, 62);
  ctx.lineTo(288, 86);
  ctx.closePath();
  ctx.fill();

  const name = (profile?.fullName || profile?.name || 'Gabriel').toUpperCase();
  const king = (profile?.king || 'Gaspar').toUpperCase();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8d6424';
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('PARA:', 274, 122);

  ctx.fillStyle = '#2d0c18';
  ctx.font = '800 56px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(name, 274, 174, 340);

  ctx.strokeStyle = 'rgba(198,141,38,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(160, 214);
  ctx.lineTo(388, 214);
  ctx.stroke();

  ctx.fillStyle = '#6f4c1a';
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`DE: ${king}`, 274, 240);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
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

  // Deterministic cloud wisps so Box 1 preview and Box 2 look 100% identical!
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

  ctx.fillStyle = 'rgba(8, 26, 52, 0.85)';
  ctx.beginPath();
  ctx.arc(128, 128, 84, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#ffe28e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 92px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(String(labelNum), 128, 134);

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
// High-Res 1024×640 Canvases for Scratch Card (Preview + Interactive 3D)
// =========================================================================

function drawFrontUnderCanvas(w, h) {
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');

  // Deep royal obsidian-velvet backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0.0, '#13162b');
  bg.addColorStop(0.45, '#1d1c36');
  bg.addColorStop(1.0, '#0d1020');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle warm champagne ambient glow behind center text
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, w * 0.46);
  glow.addColorStop(0.0, 'rgba(245, 196, 81, 0.16)');
  glow.addColorStop(0.6, 'rgba(212, 148, 34, 0.05)');
  glow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Refined double gold pinstripe frame
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.48)';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, w - 56, h - 56);
  ctx.strokeStyle = 'rgba(255, 232, 160, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  // Subtle circular gold ring badge holding 🔄
  const iconY = h * 0.36;
  ctx.strokeStyle = 'rgba(255, 224, 136, 0.52)';
  ctx.fillStyle = 'rgba(255, 214, 110, 0.09)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w * 0.5, iconY, 62, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 66px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.fillText('🔄', w * 0.5, iconY + 4);

  // Bold refined typography — strictly ONLY "Cara incorrecta"
  ctx.fillStyle = '#FFE9A8';
  ctx.font = '800 78px "Syne", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Cara incorrecta', w * 0.5, h * 0.65, w - 120);

  return c;
}

function drawBackUnderCanvas(w, h) {
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');

  // Luminous sky-blue & celestial gold entre CIELOS backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0.0, '#0a2550');
  bg.addColorStop(0.32, '#14518c');
  bg.addColorStop(0.68, '#3f9fe0');
  bg.addColorStop(1.0, '#133a6b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft celestial sunbeam glow
  const sun = ctx.createRadialGradient(w * 0.5, h * 0.42, 16, w * 0.5, h * 0.42, w * 0.52);
  sun.addColorStop(0.0, 'rgba(255, 248, 220, 0.42)');
  sun.addColorStop(0.35, 'rgba(135, 206, 250, 0.28)');
  sun.addColorStop(1.0, 'rgba(10, 35, 80, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Painterly fluffy cloud silhouettes along bottom horizon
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
    cg.addColorStop(0.55, 'rgba(210, 238, 255, 0.25)');
    cg.addColorStop(1.0, 'rgba(210, 238, 255, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TWO_PI);
    ctx.fill();
  }

  // Subtle twinkling starlight glints
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 197 + 43) % (w - 80)) + 40;
    const sy = ((i * 113 + 31) % (h - 140)) + 36;
    const sr = 1.4 + (i % 4) * 1.1;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 238, 175, 0.9)' : 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, TWO_PI);
    ctx.fill();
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

  // Top luminous pill badge
  const pillW = 540;
  const pillH = 60;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.strokeStyle = 'rgba(255, 232, 160, 0.78)';
  ctx.lineWidth = 2.5;
  drawRoundedRectPath(ctx, w * 0.5 - pillW / 2, h * 0.24 - pillH / 2, pillW, pillH, 30);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFF7DA';
  ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('☁️ ¡LO ENCONTRASTE! ✨', w * 0.5, h * 0.24 + 2, pillW - 28);

  // Main title: PAULO LONDRA
  ctx.fillStyle = 'rgba(8, 24, 58, 0.45)';
  ctx.font = '800 94px "Syne", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('PAULO LONDRA', w * 0.5, h * 0.50 + 5, w - 110);

  const tg = ctx.createLinearGradient(0, h * 0.38, 0, h * 0.62);
  tg.addColorStop(0.0, '#FFFFFF');
  tg.addColorStop(0.55, '#E3F4FF');
  tg.addColorStop(1.0, '#FFE496');
  ctx.fillStyle = tg;
  ctx.fillText('PAULO LONDRA', w * 0.5, h * 0.50, w - 110);

  // Divider accent
  ctx.strokeStyle = 'rgba(255, 230, 150, 0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - 220, h * 0.635);
  ctx.lineTo(w * 0.5 + 220, h * 0.635);
  ctx.stroke();

  // Subtitle: entre CIELOS · MADRID
  ctx.fillStyle = '#FFE89E';
  ctx.font = '800 42px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('entre CIELOS · MADRID', w * 0.5, h * 0.735, w - 120);

  return c;
}

function paintScratchFoilCanvas(ctx, w, h, variant, profile) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, w, h);

  if (variant === 'back') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0.0, '#eaf5ff');
    g.addColorStop(0.24, '#8ecaff');
    g.addColorStop(0.50, '#c9beff');
    g.addColorStop(0.76, '#ffeaa8');
    g.addColorStop(1.0, '#78baff');
    ctx.fillStyle = g;
  } else {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0.0, '#c98e26');
    g.addColorStop(0.22, '#f9dc84');
    g.addColorStop(0.45, '#fff3c4');
    g.addColorStop(0.68, '#eab84c');
    g.addColorStop(0.88, '#c78c28');
    g.addColorStop(1.0, '#a36d16');
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, w, h);

  // Brushed horizontal metallic lines
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0
      ? (variant === 'back' ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.12)')
      : (variant === 'back' ? 'rgba(18,52,110,0.05)' : 'rgba(120,76,12,0.07)');
    ctx.fillRect(0, y, w, 1);
  }

  // Diagonal holographic light sheen
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-0.46);
  const hg = ctx.createLinearGradient(-190, 0, 190, 0);
  hg.addColorStop(0.0, 'rgba(255,255,255,0)');
  hg.addColorStop(0.45, 'rgba(255,255,255,0.34)');
  hg.addColorStop(0.55, 'rgba(255,255,255,0.14)');
  hg.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(-190, -h, 380, h * 2);
  ctx.restore();

  // Micro metallic speckles
  for (let i = 0; i < 190; i++) {
    const sx = ((i * 89 + 13) % (w - 20)) + 10;
    const sy = ((i * 197 + 29) % (h - 20)) + 10;
    const sr = 1.2 + (i % 3) * 0.9;
    ctx.fillStyle = i % 2 === 0
      ? 'rgba(255,255,255,0.48)'
      : variant === 'back'
        ? 'rgba(16,48,110,0.14)'
        : 'rgba(84,48,8,0.14)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, TWO_PI);
    ctx.fill();
  }

  // Ornate dashed border frame
  ctx.strokeStyle = variant === 'back'
    ? 'rgba(14, 46, 98, 0.36)'
    : 'rgba(72, 34, 6, 0.42)';
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 10]);
  ctx.strokeRect(30, 30, w - 60, h - 60);
  ctx.setLineDash([]);

  // Crisp corner stars
  const drawStar = (x, y, r) => {
    ctx.fillStyle = variant === 'back' ? 'rgba(16, 52, 112, 0.65)' : '#532908';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 === 0 ? r : r * 0.34;
      const a = (i * Math.PI) / 4;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  };
  drawStar(74, 74, 18);
  drawStar(w - 74, 74, 18);
  drawStar(74, h - 74, 18);
  drawStar(w - 74, h - 74, 18);

  // Subtle king caption on top (only small touch)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const kingUpper = (profile?.king || 'GASPAR').toUpperCase();
  ctx.fillStyle = variant === 'back' ? 'rgba(12, 42, 92, 0.68)' : 'rgba(72, 38, 8, 0.72)';
  ctx.font = '800 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    variant === 'back' ? `★  DE ${kingUpper} · OTRA OPORTUNIDAD  ★` : `★  EDICIÓN REAL · DE ${kingUpper}  ★`,
    w * 0.5,
    h * 0.24,
    w - 160,
  );

  // Main foil CTA pill
  ctx.fillStyle = variant === 'back' ? 'rgba(255,255,255,0.22)' : 'rgba(58,30,8,0.12)';
  ctx.strokeStyle = variant === 'back' ? 'rgba(12,42,92,0.38)' : 'rgba(92,50,10,0.48)';
  ctx.lineWidth = 4;
  drawRoundedRectPath(ctx, 96, h * 0.37, w - 192, h * 0.26, 22);
  ctx.fill();
  ctx.stroke();

  if (variant === 'back') {
    ctx.fillStyle = '#0c2754';
    ctx.font = '800 66px "Syne", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('CARA B · RASCA AQUÍ 👀', w * 0.5, h * 0.505, w - 240);
  } else {
    ctx.fillStyle = '#2d1404';
    ctx.font = '800 78px "Syne", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('RASCA AQUÍ ✨', w * 0.5, h * 0.505, w - 240);
  }

  // Bottom subtle helper label
  ctx.fillStyle = variant === 'back' ? 'rgba(12, 42, 92, 0.72)' : 'rgba(72, 38, 8, 0.72)';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('DESLIZA CON EL DEDO O RATÓN', w * 0.5, h * 0.76, w - 160);

  ctx.restore();
}

function createStaticScratchPreviewTexture(profile) {
  const w = 1024;
  const h = 640;
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');
  paintScratchFoilCanvas(ctx, w, h, 'front', profile);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// =========================================================================
// Main 3D Engine Factory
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

  const hemiLight = new THREE.HemisphereLight(0xdcefff, 0x2c1424, 0.94);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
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

  // Reusable 3D Particle Burst System (also used for foil flakes while scratching!)
  const MAX_BURST = 360;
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

  // Orbit & Scene Lifecycle State
  let active = false;
  let disposed = false;
  let rafId = null;
  let lastTime = 0;
  let elapsedTime = 0;
  let sceneToken = 0;
  let pendingTimers = [];
  let currentController = null;
  let activeFlipFn = null;
  let currentResources = [];
  let rootGroup = null;

  const baseCamPos = new THREE.Vector3(0, 0.45, 7.2);
  const camTarget = new THREE.Vector3(0, 0.05, 0);
  const camGoalPos = new THREE.Vector3(0, 0.45, 7.2);
  const camGoalLook = new THREE.Vector3(0, 0.05, 0);

  const orbit = {
    rotX: 0.25,
    rotY: -0.42,
    targetX: 0.25,
    targetY: -0.42,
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

  function trackGeo(g) {
    currentResources.push(g);
    return g;
  }

  function trackMat(m) {
    currentResources.push(m);
    return m;
  }

  function trackTex(t) {
    currentResources.push(t);
    return t;
  }

  function scheduleTimer(fn, ms) {
    const myToken = sceneToken;
    const id = window.setTimeout(() => {
      pendingTimers = pendingTimers.filter((t) => t !== id);
      if (disposed || myToken !== sceneToken) return;
      fn();
    }, ms);
    pendingTimers.push(id);
    return id;
  }

  function clearActiveScene() {
    sceneToken++;
    pendingTimers.forEach((id) => window.clearTimeout(id));
    pendingTimers = [];

    if (rootGroup) {
      scene.remove(rootGroup);
      rootGroup = null;
    }

    currentResources.forEach((res) => {
      try {
        if (res && typeof res.dispose === 'function') res.dispose();
      } catch {
        // ignore disposal warnings
      }
    });
    currentResources = [];
    currentController = null;
    activeFlipFn = null;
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

  // Exact FOV-based camera framing for Envelope (both closed & open) on mobile & desktop
  function getEnvelopeCameraGoal(isOpen) {
    const { aspect } = getViewportSize();
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)); // ~0.34433
    const isLandscape = aspect >= 1.0;

    // Envelope body: W=3.20, H=2.08 (y in [-1.04, +1.04])
    // Open flap tip reaches y ≈ +2.26; peeking card top is y ≈ +1.45
    const objW = ENV_W;
    const objH = isOpen ? 3.30 : ENV_H;
    const centerY = isOpen ? 0.61 : 0.0;

    // Strict vertical safe band on desktop/short laptops (1280×800 & 1262×648)
    // leaves abundant room above & below .game-top / .game-bottom HUD text.
    const safeHFrac = isOpen
      ? (isLandscape ? 0.48 : 0.48)
      : (isLandscape ? 0.44 : 0.42);
    const safeWFrac = isLandscape ? 0.60 : 0.84;

    const distForH = (objH / safeHFrac) / (2 * tanHalfFov);
    const distForW = (objW / safeWFrac) / (2 * tanHalfFov * Math.max(aspect, 0.35));
    const dist = Math.max(distForH, distForW) * (isLandscape ? 1.15 : 1.0);

    // Positive lookY shifts the envelope down into the dead center between
    // .game-top (taller title+subtitle) and .game-bottom on wide/short laptops.
    const lookY = isOpen
      ? centerY + (isLandscape ? 0.46 : 0.02)
      : (isLandscape ? 0.38 : 0.04);
    const camY = isOpen ? lookY + 0.10 : (isLandscape ? lookY + 0.10 : 0.26);

    return { camPos: new THREE.Vector3(0, camY, dist), lookPos: new THREE.Vector3(0, lookY, 0) };
  }

  function getScratchCardCameraGoal(isCelebrating = false) {
    const { aspect } = getViewportSize();
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const isLandscape = aspect >= 1.0;
    const safeWFrac = isLandscape ? 0.52 : 0.86;
    const safeHFrac = isLandscape ? 0.46 : 0.46;

    const distForH = (SCRATCH_CARD_H / safeHFrac) / (2 * tanHalfFov);
    const distForW = (SCRATCH_CARD_W / safeWFrac) / (2 * tanHalfFov * Math.max(aspect, 0.35));
    const dist = Math.max(distForH, distForW) * (isCelebrating ? 0.94 : 1.0);

    const lookY = isLandscape ? 0.0 : 0.04;
    return { camPos: new THREE.Vector3(0, lookY + 0.06, dist), lookPos: new THREE.Vector3(0, lookY, 0) };
  }

  function resize() {
    if (disposed) return;
    const { w, h, aspect } = getViewportSize();
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (currentController?.onResize) {
      currentController.onResize();
    }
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

  function toNdc(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
  }

  function onPointerDown(e) {
    if (!active || !currentController) return;
    if (activePointerId !== null) return;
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

    if (currentController.onPointerDown) {
      toNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const handled = currentController.onPointerDown(e, raycaster, camera);
      if (handled) return;
    }

    renderer.domElement.style.cursor = 'grabbing';
  }

  function onPointerMove(e) {
    if (!active || !currentController) return;

    if (currentController.onPointerMove) {
      toNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const handled = currentController.onPointerMove(e, raycaster, camera, dragging && e.pointerId === activePointerId);
      if (handled) return;
    }

    if (!dragging) {
      if (e.pointerType === 'mouse' && currentController.getInteractiveObjects) {
        toNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(currentController.getInteractiveObjects(), false);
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

    if (!swipeTriggered && currentController.onSwipeUp && totalDy < -SWIPE_UP_THRESHOLD_PX && Math.abs(totalDy) > Math.abs(totalDx) * 1.1) {
      swipeTriggered = true;
      currentController.onSwipeUp();
      return;
    }

    if (currentController.disableOrbit) return;

    const sensitivity = currentController.orbitSensitivity ?? 0.0085;
    orbit.targetY += dx * sensitivity;
    orbit.targetX = clamp(orbit.targetX + dy * sensitivity, orbit.minX, orbit.maxX);
    orbit.velY = dx * sensitivity * 0.6;
    orbit.velX = dy * sensitivity * 0.45;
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

    if (!active || !currentController) return;

    if (currentController.onPointerUp) {
      const handled = currentController.onPointerUp(e);
      if (handled) return;
    }

    if (swipeTriggered) return;

    if (movedDist < DRAG_THRESHOLD_PX && currentController.onTap) {
      toNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const targets = currentController.getInteractiveObjects ? currentController.getInteractiveObjects() : [];
      const hits = raycaster.intersectObjects(targets, false);
      currentController.onTap(hits);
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

    // Ambient dust drift
    const posAttr = dustGeo.attributes.position;
    for (let i = 0; i < DUST_COUNT; i++) {
      const ph = dustPhases[i];
      posAttr.array[i * 3] = dustBase[i * 3] + Math.sin(elapsedTime * 0.35 + ph) * 0.22;
      posAttr.array[i * 3 + 1] = dustBase[i * 3 + 1] + Math.sin(elapsedTime * 0.5 + ph * 1.7) * 0.35;
      posAttr.array[i * 3 + 2] = dustBase[i * 3 + 2] + Math.cos(elapsedTime * 0.28 + ph) * 0.18;
    }
    posAttr.needsUpdate = true;

    if (!currentController?.disableOrbit) {
      if (!dragging) {
        orbit.targetY += orbit.velY;
        orbit.targetX = clamp(orbit.targetX + orbit.velX, orbit.minX, orbit.maxX);
        orbit.velY *= Math.exp(-5.5 * dt);
        orbit.velX *= Math.exp(-5.5 * dt);
        orbit.targetY += orbit.autoSpin * dt;
      }

      orbit.rotX = lerp(orbit.rotX, orbit.targetX, 1 - Math.exp(-10 * dt));
      orbit.rotY = dampAngle(orbit.rotY, orbit.targetY, 10, dt);
    }

    camera.position.lerp(camGoalPos, 1 - Math.exp(-5.5 * dt));
    camTarget.lerp(camGoalLook, 1 - Math.exp(-5.5 * dt));
    camera.lookAt(camTarget);

    if (currentController) {
      currentController.update(dt, elapsedTime);
    }

    updateBurst(dt);
    renderer.render(scene, camera);
  }

  // =========================================================================
  // REUSABLE RUSSIAN-DOLL MESH BUILDERS
  // =========================================================================

  function createScratchCardGeometry(w, h, depth, cornerRadius = 0.14) {
    const sh = makeRoundedRectShape(w, h, cornerRadius);
    const geo = trackGeo(new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: true,
      bevelThickness: Math.min(0.016, depth * 0.26),
      bevelSize: Math.min(0.016, depth * 0.26),
      bevelSegments: 4,
      curveSegments: 10,
    }));
    geo.translate(0, 0, -depth / 2);
    return geo;
  }

  /**
   * Builds the exact midnight-obsidian & mirrored sky-blue cube with gold corner
   * trim and the 3 cyan numbered seal medallions (1, 2, 3).
   * Reused identically inside Box 1 AND as the interactive hero cube in Box 2!
   */
  function createBox2Model(profile, { interactiveSeals = false } = {}) {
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
      metalness: 0.85,
      emissive: new THREE.Color(0x1f6294),
      emissiveIntensity: 0.35,
    }));

    const SIZE = BOX2_SIZE;
    const HALF = SIZE / 2;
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

    // 3 Cyan/Gold Numbered Seals (1: Front, 2: Right, 3: Back-Left)
    const sealConfigs = [
      {
        id: 0,
        parent: frontPivot,
        localPos: new THREE.Vector3(0, HALF + 0.06, 0.07),
        localRot: new THREE.Euler(0, 0, 0),
        targetOrbitY: 0.0,
        label: '1',
      },
      {
        id: 1,
        parent: rightPivot,
        localPos: new THREE.Vector3(0.07, HALF + 0.04, 0),
        localRot: new THREE.Euler(0, Math.PI / 2, 0),
        targetOrbitY: -Math.PI / 2,
        label: '2',
      },
      {
        id: 2,
        parent: backPivot,
        localPos: new THREE.Vector3(-0.24, HALF - 0.02, -0.07),
        localRot: new THREE.Euler(0, Math.PI, 0),
        targetOrbitY: Math.PI - 0.22,
        label: '3',
      },
    ];

    const seals = [];
    const hitTargets = [];

    const strapGeo = trackGeo(new THREE.BoxGeometry(0.28, 1.02, 0.032));
    const medallionGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.27, 0.06, 28));
    medallionGeo.rotateX(Math.PI / 2);
    const badgeFaceGeo = trackGeo(new THREE.CircleGeometry(0.245, 32));
    const ringGeo = trackGeo(new THREE.RingGeometry(0.29, 0.38, 32));
    const sealHitGeo = interactiveSeals ? trackGeo(new THREE.SphereGeometry(0.62, 12, 12)) : null;
    const sealHitMat = interactiveSeals ? trackMat(new THREE.MeshBasicMaterial({ visible: false })) : null;

    for (const cfg of sealConfigs) {
      const grp = new THREE.Group();
      grp.position.copy(cfg.localPos);
      grp.rotation.copy(cfg.localRot);
      cfg.parent.add(grp);

      const badgeTex = createSealMedallionTexture(cfg.label);
      trackTex(badgeTex);

      const strap = new THREE.Mesh(strapGeo, sealStrapMat);
      strap.position.z = -0.01;
      grp.add(strap);

      const faceMat = trackMat(new THREE.MeshStandardMaterial({
        map: badgeTex,
        emissive: new THREE.Color(0x52caff),
        emissiveIntensity: interactiveSeals ? 0.44 : 0.36,
        roughness: 0.22,
        metalness: 0.35,
      }));
      const sideMat = trackMat(new THREE.MeshStandardMaterial({
        color: 0xffd166,
        roughness: 0.2,
        metalness: 0.9,
      }));
      const medallion = new THREE.Mesh(medallionGeo, sideMat);
      medallion.position.z = 0.025;
      grp.add(medallion);

      const badgeFront = new THREE.Mesh(badgeFaceGeo, faceMat);
      badgeFront.position.z = 0.058;
      grp.add(badgeFront);

      const badgeBack = new THREE.Mesh(badgeFaceGeo, faceMat);
      badgeBack.rotation.y = Math.PI;
      badgeBack.position.z = -0.008;
      grp.add(badgeBack);

      const pulseMat = trackMat(new THREE.MeshBasicMaterial({
        color: 0x74dcff,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }));
      const pulseRing = new THREE.Mesh(ringGeo, pulseMat);
      pulseRing.position.z = 0.032;
      grp.add(pulseRing);

      let hit = null;
      if (interactiveSeals) {
        hit = new THREE.Mesh(sealHitGeo, sealHitMat);
        hit.position.z = 0.14;
        hit.userData.sealIndex = cfg.id;
        grp.add(hit);
        hitTargets.push(hit);
      }

      seals.push({
        cfg,
        grp,
        pulseRing,
        pulseMat,
        hit,
        broken: false,
        breakT: 0,
      });
    }

    return { group, facePivots, seals, hitTargets };
  }

  /**
   * Builds the exact seamless pearl-ivory envelope with gold trim, hinged top
   * triangular flap (opens BACKWARD into -Z!), crimson embossed wax seal
   * (profile.initial), and strictly narrower inner golden card at z = 0.00.
   * Reused identically inside Box 2 AND as the hero envelope in Chapter 4!
   */
  function createEnvelopeModel(profile, { interactive = false } = {}) {
    const group = new THREE.Group();

    const ivoryTex = createIvoryPaperTextures();
    trackTex(ivoryTex.map);
    trackTex(ivoryTex.bumpMap);
    const goldLiningTex = createGoldLiningTexture();
    trackTex(goldLiningTex);
    const waxTex = createWaxSealTexture(profile?.initial || 'G');
    trackTex(waxTex);
    const cardTex = createStaticScratchPreviewTexture(profile);
    trackTex(cardTex);

    const ivoryMat = trackMat(new THREE.MeshStandardMaterial({
      map: ivoryTex.map,
      bumpMap: ivoryTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.54,
      metalness: 0.06,
      envMapIntensity: 0.72,
    }));

    const liningMat = trackMat(new THREE.MeshStandardMaterial({
      map: goldLiningTex,
      roughness: 0.28,
      metalness: 0.88,
      envMapIntensity: 1.45,
      side: THREE.DoubleSide,
    }));

    const goldEdgeMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xd9a63c,
      roughness: 0.22,
      metalness: 0.94,
      envMapIntensity: 1.6,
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
    const HW = W / 2;
    const HH = H / 2;
    const FLAP_LEN = 1.24;

    // 1. Back panel (z centered around -0.08, front face at -0.058)
    const backShape = makeRoundedRectShape(W, H, 0.06);
    const backGeo = trackGeo(new THREE.ExtrudeGeometry(backShape, {
      depth: 0.044,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }));
    backGeo.translate(0, 0, -0.102);
    group.add(new THREE.Mesh(backGeo, ivoryMat));

    // Gold diamond-lattice inner lining facing +Z at z = -0.048
    const innerGeo = trackGeo(new THREE.PlaneGeometry(W - 0.08, H - 0.08));
    const innerLining = new THREE.Mesh(innerGeo, liningMat);
    innerLining.position.z = -0.048;
    group.add(innerLining);

    // 2. Inner Golden Scratch Card STRICTLY narrower & shorter (2.48 × 1.54 inside 3.20 × 2.08!)
    //    Tucked cleanly at z = 0.00 between back lining (-0.048) and front pocket (+0.046..+0.082)
    const cardGroup = new THREE.Group();
    cardGroup.position.set(0, -0.06, 0.00);

    const cardGeo = createScratchCardGeometry(ENV_CARD_W, ENV_CARD_H, 0.036, 0.10);
    const cardEdgeMesh = new THREE.Mesh(cardGeo, goldEdgeMat);
    cardGroup.add(cardEdgeMesh);

    const cardFaceGeo = trackGeo(new THREE.PlaneGeometry(ENV_CARD_W - 0.12, ENV_CARD_H - 0.12));
    const cardFaceMat = trackMat(new THREE.MeshStandardMaterial({
      map: cardTex,
      roughness: 0.22,
      metalness: 0.72,
      emissive: new THREE.Color(0x3a2400),
      emissiveIntensity: 0.18,
      envMapIntensity: 1.55,
    }));
    const cardFront = new THREE.Mesh(cardFaceGeo, cardFaceMat);
    cardFront.position.z = 0.028;
    cardGroup.add(cardFront);

    const cardBack = new THREE.Mesh(cardFaceGeo, cardFaceMat);
    cardBack.rotation.y = Math.PI;
    cardBack.position.z = -0.028;
    cardGroup.add(cardBack);

    group.add(cardGroup);

    // 3. Front pocket triangular panels (z = +0.048 .. +0.082, occluding card bottom cleanly!)
    const makeTriangleGeo = (pts, depth = 0.012) => {
      const sh = new THREE.Shape();
      sh.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
      sh.closePath();
      return trackGeo(new THREE.ExtrudeGeometry(sh, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 1,
      }));
    };

    const leftFlap = new THREE.Mesh(
      makeTriangleGeo([[-HW, -HH], [-HW, HH], [0.14, -0.02]]),
      ivoryMat,
    );
    leftFlap.position.z = 0.046;
    group.add(leftFlap);

    const rightFlap = new THREE.Mesh(
      makeTriangleGeo([[HW, -HH], [HW, HH], [-0.14, -0.02]]),
      ivoryMat,
    );
    rightFlap.position.z = 0.056;
    group.add(rightFlap);

    const botFlap = new THREE.Mesh(
      makeTriangleGeo([[-HW, -HH], [HW, -HH], [0, 0.20]]),
      ivoryMat,
    );
    botFlap.position.z = 0.068;
    group.add(botFlap);

    // Subtle crisp gold hairline trim along the pocket V edges
    const vPoints = [
      new THREE.Vector3(-HW + 0.01, -HH + 0.01, 0.086),
      new THREE.Vector3(0, 0.20, 0.086),
      new THREE.Vector3(HW - 0.01, -HH + 0.01, 0.086),
    ];
    const vLineGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(vPoints));
    group.add(new THREE.Line(vLineGeo, trackMat(new THREE.LineBasicMaterial({ color: 0xc99632 }))));

    // Gold perimeter frame hairline on front envelope edges
    const perimPts = [
      new THREE.Vector3(-HW + 0.02, -HH + 0.02, 0.085),
      new THREE.Vector3(-HW + 0.02, HH - 0.02, 0.085),
      new THREE.Vector3(HW - 0.02, HH - 0.02, 0.085),
      new THREE.Vector3(HW - 0.02, -HH + 0.02, 0.085),
      new THREE.Vector3(-HW + 0.02, -HH + 0.02, 0.085),
    ];
    const perimGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(perimPts));
    group.add(new THREE.Line(perimGeo, trackMat(new THREE.LineBasicMaterial({ color: 0xd4a644, transparent: true, opacity: 0.55 }))));

    // 4. Hinged Top Triangular Flap
    //    Starts at z = +0.084 (flush in front of pocket when closed).
    //    When opening, glides hinge to z = -0.062 (flush with back panel) AND rotates
    //    by POSITIVE +0.92 * PI around +X so it swings UP and BEHIND (z < -0.062)!
    const flapPivot = new THREE.Group();
    flapPivot.position.set(0, HH, 0.084);
    group.add(flapPivot);

    const topOuterGeo = makeTriangleGeo([[-HW, 0], [HW, 0], [0, -FLAP_LEN]], 0.014);
    const topOuter = new THREE.Mesh(topOuterGeo, ivoryMat);
    topOuter.position.z = 0;
    flapPivot.add(topOuter);

    const topInnerGeo = makeTriangleGeo([[-HW + 0.07, -0.02], [HW - 0.07, -0.02], [0, -FLAP_LEN + 0.10]], 0.008);
    const topInner = new THREE.Mesh(topInnerGeo, liningMat);
    topInner.position.z = -0.012;
    flapPivot.add(topInner);

    // 5. Sculpted Crimson Embossed Wax Seal with profile.initial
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
    const waxFaceGeo = trackGeo(new THREE.CircleGeometry(0.30, 32));
    const waxFace = new THREE.Mesh(waxFaceGeo, waxMatFront);
    waxFace.position.z = 0.076;
    intactWaxGroup.add(waxFace);
    sealGroup.add(intactWaxGroup);

    let waxHalo = null;
    let haloMat = null;
    let waxLeftHalf = null;
    let waxRightHalf = null;
    let envHit = null;

    if (interactive) {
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
      waxBreakGroup.position.set(0, HH - FLAP_LEN + 0.04, 0.125);
      group.add(waxBreakGroup);

      waxLeftHalf = new THREE.Mesh(buildWaxHalfGeo(-1), waxMatSide);
      waxLeftHalf.visible = false;
      waxBreakGroup.add(waxLeftHalf);

      waxRightHalf = new THREE.Mesh(buildWaxHalfGeo(1), waxMatSide);
      waxRightHalf.visible = false;
      waxBreakGroup.add(waxRightHalf);

      const haloGeo = trackGeo(new THREE.RingGeometry(0.36, 0.45, 32));
      haloMat = trackMat(new THREE.MeshBasicMaterial({
        color: 0xffd770,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }));
      waxHalo = new THREE.Mesh(haloGeo, haloMat);
      waxHalo.position.z = 0.018;
      sealGroup.add(waxHalo);

      const envHitGeo = trackGeo(new THREE.BoxGeometry(W + 0.5, H + 0.8, 0.7));
      const envHitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
      envHit = new THREE.Mesh(envHitGeo, envHitMat);
      group.add(envHit);
    }

    return {
      group,
      cardGroup,
      cardFront,
      cardEdgeMesh,
      flapPivot,
      intactWaxGroup,
      waxFace,
      waxHalo,
      haloMat,
      waxLeftHalf,
      waxRightHalf,
      envHit,
      dims: { W, H, HW, HH, FLAP_LEN },
    };
  }

  // =========================================================================
  // SCENE 1 — Chapter 2: La Caja Real 3D (Royal Crimson + Exact Inner Box 2!)
  // =========================================================================

  function showBox1(profile, callbacks = {}) {
    clearActiveScene();
    const { onProgress, onSfx, onComplete } = callbacks;

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const setCameraHome = () => {
      const dist = getResponsiveDistance(9.6, 8.5);
      camGoalPos.set(0, 1.35, dist);
      camGoalLook.set(0, 0.22, 0);
      baseCamPos.copy(camGoalPos);
    };
    setCameraHome();
    camera.position.copy(camGoalPos);
    camTarget.copy(camGoalLook);

    orbit.rotX = 0.26;
    orbit.targetX = 0.26;
    orbit.rotY = -0.45;
    orbit.targetY = -0.45;
    orbit.velX = orbit.velY = 0;
    orbit.minX = -0.3;
    orbit.maxX = 0.88;
    orbit.autoSpin = 0.16;

    shadowMesh.position.set(0, -1.2, 0);
    shadowMesh.scale.set(0.95, 0.95, 1);
    shadowMat.opacity = 0.68;

    const paperTex = createRoyalPaperTextures();
    trackTex(paperTex.map);
    trackTex(paperTex.bumpMap);
    const goldTex = createGoldRibbonTexture();
    trackTex(goldTex);
    const tagTex = createGiftTagTexture(profile);
    trackTex(tagTex);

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

    const giftPivot = new THREE.Group();
    rootGroup.add(giftPivot);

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
    giftPivot.add(bodyMesh);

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
    giftPivot.add(new THREE.Mesh(floorGeo, boxMat));

    const velvetFloorGeo = trackGeo(new THREE.PlaneGeometry(boxW - wallT * 2.1, boxW - wallT * 2.1));
    const velvetFloor = new THREE.Mesh(velvetFloorGeo, velvetMat);
    velvetFloor.rotation.x = -Math.PI / 2;
    velvetFloor.position.y = -boxH / 2 + 0.02;
    giftPivot.add(velvetFloor);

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
    giftPivot.add(new THREE.Mesh(baseTrimGeo, goldSolidMat));

    const seamGeo = trackGeo(new THREE.BoxGeometry(boxW - 0.06, 0.06, boxW - 0.06));
    const seamMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffdd78,
      transparent: true,
      opacity: 0.0,
    }));
    const seamGlow = new THREE.Mesh(seamGeo, seamMat);
    seamGlow.position.y = boxH / 2 - 0.09;
    giftPivot.add(seamGlow);

    // EXACT Russian-doll continuity: nestled inner object IS createBox2Model(profile)!
    const innerBox2Model = createBox2Model(profile, { interactiveSeals: false });
    const innerCubeGroup = innerBox2Model.group;
    innerCubeGroup.scale.setScalar(0.58);
    innerCubeGroup.position.y = -0.22;
    giftPivot.add(innerCubeGroup);

    // Lid Group
    const lidGroup = new THREE.Group();
    lidGroup.position.y = boxH / 2 - 0.08;
    giftPivot.add(lidGroup);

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

    // Ribbons group
    const ribbonGroup = new THREE.Group();
    giftPivot.add(ribbonGroup);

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

    function addBowLoop(angleY, scaleX, scaleY, tiltZ) {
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
    }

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
    const tagGeo = trackGeo(new THREE.BoxGeometry(0.96, 0.56, 0.028));
    const tagMesh = new THREE.Mesh(tagGeo, [
      tagMatEdge, tagMatEdge, tagMatEdge, tagMatEdge, tagMatFront, tagMatFront,
    ]);
    tagMesh.position.set(0.58, -0.34, 0.86);
    tagMesh.rotation.set(-0.28, -0.12, -0.14);
    tagPivot.add(tagMesh);

    const hitSphere = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(1.75, 12, 12)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    giftPivot.add(hitSphere);

    let step = 0;
    let ribbonsFlying = false;
    let ribbonT = 0;
    let shakeTime = 0;
    let lidOpening = false;
    let lidT = 0;
    let completing = false;

    function triggerNextStep() {
      if (completing) return;

      if (step === 0) {
        step = 1;
        ribbonsFlying = true;
        ribbonT = 0;
        spawnBurst(new THREE.Vector3(0, 1.15, 0), {
          count: 52,
          colors: [0xffe796, 0xffc64b, 0xffffff, 0xff8ea2],
          speed: 3.1,
          upBias: 1.7,
        });
        onSfx?.('ribbon');
        onProgress?.(1, 3, '¡Lazo fuera! Toca la caja para aflojar la tapa');
      } else if (step === 1) {
        step = 2;
        shakeTime = 0.82;
        spawnBurst(new THREE.Vector3(0, 0.72, 0), {
          count: 34,
          colors: [0xffe796, 0xffcf5c, 0x87d8ff],
          speed: 2.3,
          upBias: 0.9,
        });
        onSfx?.('shake');
        onProgress?.(2, 3, '¡Algo brilla dentro! Un toque más para abrirla');
      } else if (step === 2) {
        step = 3;
        completing = true;
        lidOpening = true;
        lidT = 0;
        orbit.autoSpin = 0.08;
        orbit.targetX = 0.42;
        orbit.targetY = -0.32;
        const zoomDist = getResponsiveDistance(7.2, 6.2);
        camGoalPos.set(0, 2.15, zoomDist);
        camGoalLook.set(0, 0.54, 0);

        spawnBurst(new THREE.Vector3(0, 0.85, 0), {
          count: 95,
          colors: [0xffe58c, 0xffffff, 0x74d1ff, 0xffbe4a],
          speed: 4.1,
          upBias: 2.4,
          life: 1.45,
        });
        onSfx?.('openBox');
        onProgress?.(3, 3, '¡Espera… hay otra caja dentro!');
        scheduleTimer(() => onComplete?.(), 1150);
      }
    }

    currentController = {
      orbitSensitivity: 0.0085,
      onResize: () => {
        if (step < 3) setCameraHome();
      },
      getInteractiveObjects: () => [hitSphere, bodyMesh, lidMesh, tagMesh],
      onTap: (hits) => {
        if (hits.length > 0 || step < 3) triggerNextStep();
      },
      advance: triggerNextStep,
      update: (dt, t) => {
        giftPivot.rotation.x = orbit.rotX;
        giftPivot.rotation.y = orbit.rotY;

        const bobY = Math.sin(t * 1.9) * 0.07;
        let shakeX = 0;
        let shakeZ = 0;

        if (shakeTime > 0) {
          shakeTime = Math.max(0, shakeTime - dt);
          const mag = shakeTime / 0.82;
          shakeX = Math.sin(t * 46) * 0.09 * mag;
          shakeZ = Math.cos(t * 52) * 0.07 * mag;
          lidGroup.position.y = boxH / 2 - 0.08 + Math.abs(Math.sin(t * 26)) * 0.12 * mag;
          seamMat.opacity = 0.55 + Math.sin(t * 16) * 0.25;
          innerGlowLight.intensity = 2.8 + Math.sin(t * 14) * 1.0;
        } else if (step === 2 && !lidOpening) {
          lidGroup.position.y = boxH / 2 - 0.03 + Math.sin(t * 5.2) * 0.03;
          seamMat.opacity = 0.55 + Math.sin(t * 5.2) * 0.28;
          innerGlowLight.intensity = 2.6 + Math.sin(t * 5.2) * 0.9;
        }

        if (!ribbonsFlying) {
          tagPivot.rotation.z = Math.sin(t * 2.1) * 0.05;
        }

        if (ribbonsFlying) {
          ribbonT += dt;
          const p = clamp(ribbonT / 0.95, 0, 1);
          const e = easeOutCubic(p);
          ribbonGroup.position.y = e * 4.4;
          ribbonGroup.rotation.y = e * 3.8;
          ribbonGroup.rotation.z = e * 0.55;
          ribbonGroup.scale.setScalar(Math.max(0.01, 1 - p * 0.82));
          if (p >= 1) ribbonGroup.visible = false;
        }

        // Subtle pulse on the real inner Box 2 seal medallions
        for (let i = 0; i < innerBox2Model.seals.length; i++) {
          const s = innerBox2Model.seals[i];
          const p = (Math.sin(t * 4.2 + i * 1.4) + 1) * 0.5;
          s.pulseRing.scale.setScalar(1 + p * 0.36);
          s.pulseMat.opacity = 0.82 - p * 0.58;
        }

        if (lidOpening) {
          lidT += dt;
          const p = clamp(lidT / 0.92, 0, 1);
          const e = easeOutCubic(p);
          lidGroup.position.y = boxH / 2 - 0.03 + e * 3.9;
          lidGroup.position.z = -e * 1.2;
          lidGroup.rotation.x = -e * 1.15;
          lidGroup.rotation.z = e * 0.45;
          seamMat.opacity = Math.max(0, 1 - p * 2.0);

          const ce = easeOutBack(clamp((lidT - 0.06) / 0.72, 0, 1));
          innerCubeGroup.position.y = lerp(-0.22, 0.90, ce);
          innerCubeGroup.scale.setScalar(lerp(0.58, 0.72, ce));
          innerCubeGroup.rotation.y = t * 0.75;
          innerCubeGroup.rotation.x = Math.sin(t * 1.2) * 0.10;
          innerGlowLight.color.setHex(0x88d8ff);
          innerGlowLight.intensity = lerp(3.0, 5.2, ce);
          innerGlowLight.position.set(0, 1.0, 0.4);
          if (p >= 0.98) lidGroup.visible = false;
        } else {
          innerCubeGroup.rotation.y = t * 0.55;
        }

        giftPivot.position.set(shakeX, bobY, shakeZ);
      },
    };

    onProgress?.(0, 3, 'Toca el lazo dorado para desatarlo');
  }

  // =========================================================================
  // SCENE 2 — Chapter 3: La Caja Espejada 3D (Mirrored Obsidian + Exact Env!)
  // =========================================================================

  function showBox2(profile, callbacks = {}) {
    clearActiveScene();
    const { onProgress, onSfx, onComplete } = callbacks;

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const setCameraHome = () => {
      const dist = getResponsiveDistance(8.2, 7.7);
      camGoalPos.set(0, 0.78, dist);
      camGoalLook.set(0, 0.14, 0);
      baseCamPos.copy(camGoalPos);
    };
    setCameraHome();
    camera.position.copy(camGoalPos);
    camTarget.copy(camGoalLook);

    orbit.rotX = 0.24;
    orbit.targetX = 0.24;
    orbit.rotY = -0.32;
    orbit.targetY = -0.32;
    orbit.velX = orbit.velY = 0;
    orbit.minX = -0.68;
    orbit.maxX = 0.85;
    orbit.autoSpin = 0.12;

    shadowMesh.position.set(0, -1.35, 0);
    shadowMesh.scale.set(0.84, 0.84, 1);
    shadowMat.opacity = 0.62;

    // Shared exact Box 2 model with interactive seals!
    const box2Model = createBox2Model(profile, { interactiveSeals: true });
    const cubePivot = box2Model.group;
    rootGroup.add(cubePivot);

    const { facePivots, seals, hitTargets } = box2Model;

    // EXACT Russian-doll continuity: inside Box 2 sits an actual createEnvelopeModel!
    const innerEnvModel = createEnvelopeModel(profile, { interactive: false });
    const innerEnvGroup = innerEnvModel.group;
    innerEnvGroup.scale.setScalar(0.35);
    innerEnvGroup.position.set(0, 0, 0);
    cubePivot.add(innerEnvGroup);

    let brokenCount = 0;
    let unfolding = false;
    let unfoldT = 0;
    let completing = false;

    function nudgeTowardNextUnbroken() {
      const next = seals.find((s) => !s.broken);
      if (next) {
        orbit.targetY = next.cfg.targetOrbitY;
        orbit.targetX = 0.22;
      }
    }

    function breakSeal(sealObj) {
      if (!sealObj || sealObj.broken || completing) return;
      sealObj.broken = true;
      sealObj.breakT = 0;
      if (sealObj.hit) sealObj.hit.visible = false;
      brokenCount++;

      const worldPos = new THREE.Vector3();
      sealObj.grp.getWorldPosition(worldPos);
      spawnBurst(worldPos, {
        count: 46,
        colors: [0x6fd8ff, 0xffe48e, 0xffffff],
        speed: 3.1,
        upBias: 1.0,
        life: 1.0,
      });
      onSfx?.('seal');

      if (brokenCount < 3) {
        const msg = brokenCount === 1
          ? '¡Bien! Gira el cubo para encontrar los otros 2'
          : '¡Solo falta 1 precinto! Sigue girando el cubo';
        onProgress?.(brokenCount, 3, msg);
        nudgeTowardNextUnbroken();
      } else {
        completing = true;
        unfolding = true;
        unfoldT = 0;
        orbit.autoSpin = 0.08;
        orbit.targetX = 0.34;
        orbit.targetY = -0.14;
        const zoomDist = getResponsiveDistance(7.8, 6.8);
        camGoalPos.set(0, 1.24, zoomDist);
        camGoalLook.set(0, 0.42, 0);

        spawnBurst(new THREE.Vector3(0, 0.35, 0), {
          count: 100,
          colors: [0xffe58c, 0x74d1ff, 0xffffff, 0xffc64b],
          speed: 4.3,
          upBias: 1.9,
          life: 1.4,
        });
        onSfx?.('openBox');
        onProgress?.(3, 3, '¡Abierta! Mira lo que escondía dentro...');
        scheduleTimer(() => onComplete?.(), 1100);
      }
    }

    function advanceActionBox2() {
      if (completing) return;
      const next = seals.find((s) => !s.broken);
      if (!next) return;
      orbit.targetY = next.cfg.targetOrbitY;
      breakSeal(next);
    }

    currentController = {
      orbitSensitivity: 0.0095,
      onResize: () => {
        if (!unfolding) setCameraHome();
      },
      getInteractiveObjects: () => hitTargets.filter((h) => h.visible),
      onTap: (hits) => {
        if (hits.length > 0) {
          const idx = hits[0].object.userData.sealIndex;
          breakSeal(seals[idx]);
        }
      },
      advance: advanceActionBox2,
      update: (dt, t) => {
        cubePivot.rotation.x = orbit.rotX;
        cubePivot.rotation.y = orbit.rotY;
        cubePivot.position.y = Math.sin(t * 2.0) * 0.075;

        for (let i = 0; i < seals.length; i++) {
          const s = seals[i];
          if (!s.broken) {
            const p = (Math.sin(t * 4.2 + i * 1.4) + 1) * 0.5;
            s.pulseRing.scale.setScalar(1 + p * 0.42);
            s.pulseMat.opacity = 0.85 - p * 0.62;
          } else if (s.grp.visible) {
            s.breakT += dt;
            const p = clamp(s.breakT / 0.55, 0, 1);
            const e = easeOutCubic(p);
            const dir = s.cfg.id === 0 ? new THREE.Vector3(0, 1.4, 2.2)
              : s.cfg.id === 1 ? new THREE.Vector3(2.2, 1.4, 0)
              : new THREE.Vector3(-0.6, 1.4, -2.2);
            s.grp.position.x = s.cfg.localPos.x + dir.x * e * 0.7;
            s.grp.position.y = s.cfg.localPos.y + dir.y * e * 0.7;
            s.grp.position.z = s.cfg.localPos.z + dir.z * e * 0.7;
            s.grp.rotation.z += dt * 7;
            s.grp.scale.setScalar(Math.max(0.01, 1 - p * 0.95));
            if (p >= 1) s.grp.visible = false;
          }
        }

        if (unfolding) {
          unfoldT += dt;
          const p = clamp(unfoldT / 0.85, 0, 1);
          const e = easeOutBack(p);
          const openAngle = e * (Math.PI * 0.54);
          facePivots.front.rotation.x = openAngle;
          facePivots.back.rotation.x = -openAngle;
          facePivots.right.rotation.z = -openAngle;
          facePivots.left.rotation.z = openAngle;
          facePivots.top.rotation.x = -e * (Math.PI * 0.82);

          innerGlowLight.color.setHex(0xffd676);
          innerGlowLight.intensity = lerp(1.2, 5.4, clamp(p, 0, 1));
          const envScale = lerp(0.35, 0.52, easeOutCubic(p));
          innerEnvGroup.scale.setScalar(envScale);
          innerEnvGroup.position.y = lerp(0, 0.86, easeOutCubic(p));
          innerEnvGroup.rotation.y = lerp(t * 0.65, 0.14, clamp(p * 1.15, 0, 1));
          innerEnvGroup.rotation.x = lerp(0, -0.22, clamp(p, 0, 1));
        } else {
          innerEnvGroup.rotation.y = t * 0.65;
          innerGlowLight.color.setHex(0x69cbff);
          innerGlowLight.intensity = 1.1 + Math.sin(t * 3.0) * 0.35;
        }
      },
    };

    onProgress?.(0, 3, 'Gira la caja 3D con el dedo y rompe los 3 precintos (0/3)');
  }

  // =========================================================================
  // SCENE 3 — Chapter 4: El Sobre Real Lacrado 3D (ZERO Clipping!)
  // =========================================================================

  function showEnvelope(profile, callbacks = {}) {
    clearActiveScene();
    const { onProgress, onSfx, onComplete } = callbacks;

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    let stage = 0; // 0: sealed, 1: opened + card peeking, 2: card sliding out
    let openT = 0;
    let pullT = 0;
    let sealBreakT = 0;
    let completing = false;

    const applyEnvelopeCamera = (snap = false) => {
      const { camPos, lookPos } = getEnvelopeCameraGoal(stage >= 1);
      camGoalPos.copy(camPos);
      camGoalLook.copy(lookPos);
      baseCamPos.copy(camPos);
      if (snap) {
        camera.position.copy(camPos);
        camTarget.copy(lookPos);
      }
    };
    applyEnvelopeCamera(true);

    orbit.rotX = 0.05;
    orbit.targetX = 0.05;
    orbit.rotY = -0.10;
    orbit.targetY = -0.10;
    orbit.velX = orbit.velY = 0;
    orbit.minX = -0.35;
    orbit.maxX = 0.45;
    orbit.autoSpin = 0.0;

    shadowMesh.position.set(0, -1.62, 0);
    shadowMesh.scale.set(1.18, 0.66, 1);
    shadowMat.opacity = 0.56;

    const envModel = createEnvelopeModel(profile, { interactive: true });
    const envPivot = envModel.group;
    rootGroup.add(envPivot);

    const {
      cardGroup,
      cardFront,
      cardEdgeMesh,
      flapPivot,
      intactWaxGroup,
      waxFace,
      waxHalo,
      haloMat,
      waxLeftHalf,
      waxRightHalf,
      envHit,
      dims: { HH },
    } = envModel;

    function triggerStage() {
      if (completing) return;

      if (stage === 0) {
        stage = 1;
        openT = 0;
        sealBreakT = 0;
        intactWaxGroup.visible = false;
        if (waxHalo) waxHalo.visible = false;
        if (waxLeftHalf) waxLeftHalf.visible = true;
        if (waxRightHalf) waxRightHalf.visible = true;

        orbit.targetX = 0.02;
        orbit.targetY = 0.0;
        applyEnvelopeCamera(false);

        innerGlowLight.color.setHex(0xffe084);
        innerGlowLight.intensity = 2.6;

        spawnBurst(new THREE.Vector3(0, -0.1, 0.30), {
          count: 54,
          colors: [0xe0324c, 0xffe48e, 0xffffff, 0xff8a7a],
          speed: 3.1,
          upBias: 1.35,
        });
        onSfx?.('wax');
        onProgress?.(1, '¡Sello roto! Desliza hacia arriba o toca la tarjeta');
      } else if (stage === 1) {
        stage = 2;
        completing = true;
        pullT = 0;
        spawnBurst(new THREE.Vector3(0, 0.75, 0.4), {
          count: 72,
          colors: [0xffe796, 0xffffff, 0xffc64b, 0x86dbff],
          speed: 3.4,
          upBias: 1.8,
          life: 1.15,
        });
        onSfx?.('cardSlide');
        onProgress?.(2, '¡Tarjeta extraída!');
        scheduleTimer(() => onComplete?.(), 820);
      }
    }

    currentController = {
      orbitSensitivity: 0.0046,
      onResize: () => applyEnvelopeCamera(false),
      getInteractiveObjects: () => [envHit, cardFront, cardEdgeMesh, waxFace].filter(Boolean),
      onTap: () => triggerStage(),
      onSwipeUp: () => {
        if (stage === 1) triggerStage();
      },
      advance: triggerStage,
      update: (dt, t) => {
        envPivot.rotation.x = orbit.rotX;
        envPivot.rotation.y = orbit.rotY;
        const bob = stage === 2 ? 0 : Math.sin(t * 1.65) * 0.045;
        envPivot.position.y = stage === 2 ? envPivot.position.y : bob;

        if (stage === 0 && waxHalo && haloMat) {
          const p = (Math.sin(t * 3.8) + 1) * 0.5;
          waxHalo.scale.setScalar(1 + p * 0.28);
          haloMat.opacity = 0.78 - p * 0.55;
        }

        if (stage >= 1) {
          // Wax halves crack outward
          sealBreakT += dt;
          const sp = clamp(sealBreakT / 0.72, 0, 1);
          const se = easeOutCubic(sp);
          if (waxLeftHalf && waxRightHalf) {
            waxLeftHalf.position.set(-0.08 - se * 1.6, -se * 1.35 + Math.sin(sp * Math.PI) * 0.62, se * 1.85);
            waxLeftHalf.rotation.set(se * 3.2, -se * 2.5, se * 3.8);
            waxRightHalf.position.set(0.08 + se * 1.65, -se * 1.30 + Math.sin(sp * Math.PI) * 0.68, se * 1.95);
            waxRightHalf.rotation.set(-se * 2.8, se * 2.9, -se * 3.5);
            if (sp >= 1) {
              waxLeftHalf.visible = false;
              waxRightHalf.visible = false;
            }
          }

          // Top flap hinge smoothly glides from front (+0.084) to back (-0.062)
          // AND rotates POSITIVE around +X (+0.92 * PI) so it swings UP and BEHIND (-Z)!
          openT += dt;
          const fp = clamp(openT / 0.62, 0, 1);
          const fe = easeOutBack(fp);
          const hingeShift = easeInOutCubic(clamp(openT / 0.30, 0, 1));
          flapPivot.position.z = lerp(0.084, -0.062, hingeShift);
          flapPivot.rotation.x = Math.min(Math.PI * 0.98, fe * (Math.PI * 0.92));

          // Card waits until flap is well behind -Z before sliding up at z = 0.00!
          if (stage === 1) {
            const cp = easeOutBack(clamp((openT - 0.28) / 0.56, 0, 1));
            // Max y = +0.68 -> card top is +1.45 (well below open flap tip +2.26!)
            // card bottom is -0.09 (still cleanly tucked behind pocket lip!)
            cardGroup.position.y = lerp(-0.06, 0.68, cp) + Math.sin(t * 3.0) * 0.025;
            cardGroup.position.z = 0.00;
            innerGlowLight.intensity = 2.0 + Math.sin(t * 3.0) * 0.55;
          }
        }

        if (stage === 2) {
          // Two-phase physical extraction:
          // Phase 1: slide cleanly UP at z = 0.00 until bottom clears envelope top (+HH)
          // Phase 2: glide forward toward camera and settle at center
          pullT += dt;
          const p = clamp(pullT / 0.78, 0, 1);
          const upPhase = easeOutCubic(clamp(p / 0.44, 0, 1));
          const fwdPhase = easeInOutCubic(clamp((p - 0.38) / 0.62, 0, 1));

          const clearTopY = HH + ENV_CARD_H * 0.5 + 0.14; // +1.95
          cardGroup.position.y = lerp(0.68, clearTopY, upPhase) - fwdPhase * 1.38;
          cardGroup.position.z = lerp(0.00, 1.55, fwdPhase);
          cardGroup.rotation.x = lerp(0, -0.04, fwdPhase);
          cardGroup.scale.setScalar(lerp(1.0, 1.15, fwdPhase));

          envPivot.position.y = lerp(0, -0.95, fwdPhase);
          envPivot.rotation.x = lerp(orbit.rotX, 0.34, fwdPhase);
          innerGlowLight.intensity = lerp(2.5, 4.8, fwdPhase);
        }
      },
    };

    onProgress?.(0, 'Toca el sello de lacre para abrir el sobre');
  }

  // =========================================================================
  // SCENE 4 — Chapter 5: True 3D Scratch-Off Card in Three.js!
  // =========================================================================

  function showScratchCard(profile, callbacks = {}) {
    clearActiveScene();
    const {
      onProgress,
      onFrontRevealed,
      onFlipped,
      onBackRevealed,
      onSfx,
      onComplete,
    } = callbacks;

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    let flipped = false;
    let flipping = false;
    let flipT = 0;
    let frontCleared = false;
    let backCleared = false;
    let frontFadeT = 0;
    let backFadeT = 0;
    let celebrating = false;
    let celebrateT = 0;
    let advanceFrontCount = 0;
    let advanceBackCount = 0;

    const applyScratchCamera = (snap = false) => {
      const { camPos, lookPos } = getScratchCardCameraGoal(celebrating);
      camGoalPos.copy(camPos);
      camGoalLook.copy(lookPos);
      baseCamPos.copy(camPos);
      if (snap) {
        camera.position.copy(camPos);
        camTarget.copy(lookPos);
      }
    };
    applyScratchCamera(true);

    shadowMesh.position.set(0, -1.62, 0);
    shadowMesh.scale.set(1.05, 0.56, 1);
    shadowMat.opacity = 0.44;

    // Thick brushed metallic gold 3D card body
    const cardPivot = new THREE.Group();
    rootGroup.add(cardPivot);

    const goldBump = createBrushedGoldBumpTexture();
    trackTex(goldBump);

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
    );
    const cardBodyMesh = new THREE.Mesh(cardBodyGeo, goldFrameMat);
    cardPivot.add(cardBodyMesh);

    // Inner recessed bevel trim hairline on both sides
    const padW = SCRATCH_CARD_W - 0.22; // 2.88
    const padH = SCRATCH_CARD_H - 0.22; // 1.78
    const bezelBorderGeo = trackGeo(new THREE.PlaneGeometry(padW + 0.06, padH + 0.06));
    const bezelBorderMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x3b2408,
      roughness: 0.45,
      metalness: 0.72,
    }));
    const frontBezel = new THREE.Mesh(bezelBorderGeo, bezelBorderMat);
    frontBezel.position.z = SCRATCH_CARD_DEPTH / 2 + 0.015;
    cardPivot.add(frontBezel);

    const backBezel = new THREE.Mesh(bezelBorderGeo, bezelBorderMat);
    backBezel.rotation.y = Math.PI;
    backBezel.position.z = -(SCRATCH_CARD_DEPTH / 2 + 0.015);
    cardPivot.add(backBezel);

    // High-res 1024×640 scratchable CanvasTexture system for both faces
    const TEX_W = 1024;
    const TEX_H = 640;

    function createFaceSurface(variant) {
      const underCanvas = variant === 'back'
        ? drawBackUnderCanvas(TEX_W, TEX_H)
        : drawFrontUnderCanvas(TEX_W, TEX_H);

      const foilCanvas = createCanvas(TEX_W, TEX_H);
      const foilCtx = foilCanvas.getContext('2d', { willReadFrequently: true });
      paintScratchFoilCanvas(foilCtx, TEX_W, TEX_H, variant, profile);

      const compCanvas = createCanvas(TEX_W, TEX_H);
      const compCtx = compCanvas.getContext('2d');

      const tex = new THREE.CanvasTexture(compCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      trackTex(tex);

      const recomposite = (foilAlpha = 1) => {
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
        foilCtx.save();
        foilCtx.globalCompositeOperation = 'destination-out';
        foilCtx.beginPath();
        foilCtx.arc(cx, cy, radius, 0, TWO_PI);
        foilCtx.fill();
        foilCtx.restore();
      };

      const eraseStroke = (x1, y1, x2, y2, width = 112) => {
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
        // Sample inner 88% box with stride 8px (fast & forgiving corners!)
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

      recomposite(1);

      return {
        variant,
        foilCanvas,
        foilCtx,
        compCanvas,
        tex,
        recomposite,
        eraseCircle,
        eraseStroke,
        measureRatio,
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
    const frontScratchMesh = new THREE.Mesh(padGeo, frontPadMat);
    frontScratchMesh.position.z = SCRATCH_CARD_DEPTH / 2 + 0.019;
    frontScratchMesh.userData.side = 'front';
    cardPivot.add(frontScratchMesh);

    const backPadMat = trackMat(new THREE.MeshStandardMaterial({
      map: backSurface.tex,
      roughness: 0.28,
      metalness: 0.30,
      envMapIntensity: 1.10,
    }));
    const backScratchMesh = new THREE.Mesh(padGeo, backPadMat);
    backScratchMesh.rotation.y = Math.PI;
    backScratchMesh.position.z = -(SCRATCH_CARD_DEPTH / 2 + 0.019);
    backScratchMesh.userData.side = 'back';
    cardPivot.add(backScratchMesh);

    // Subtle glowing edge aura once revealed on Cara B
    innerGlowLight.color.setHex(0xffd268);
    innerGlowLight.intensity = 1.6;
    innerGlowLight.position.set(0, 0.2, 2.2);

    // Interactive tilt & scratching state
    let tiltX = 0.0;
    let tiltY = 0.0;
    let targetTiltX = 0.04;
    let targetTiltY = -0.05;
    let isScratching = false;
    let isTiltDragging = false;
    let lastPx = 0;
    let lastPy = 0;
    let lastTiltX = 0;
    let lastTiltY = 0;
    let scratchStartX = 0;
    let scratchStartY = 0;
    let lastSampleTime = 0;
    let lastSfxTime = 0;
    let swipeFlipSent = false;
    let frontRevealedAt = 0;
    let pointerDownAfterReveal = false;

    function getActiveSide() {
      return flipped ? 'back' : 'front';
    }

    function getActiveSurface() {
      return flipped ? backSurface : frontSurface;
    }

    function getActiveMesh() {
      return flipped ? backScratchMesh : frontScratchMesh;
    }

    function emitFoilFlakes(worldPoint, variant, count = 7) {
      const colors = variant === 'back'
        ? [0xe6f6ff, 0x72c8ff, 0xcabaff, 0xffe89e, 0xffffff]
        : [0xfff5cb, 0xffd96c, 0xf2b538, 0xffffff];
      const zDir = variant === 'back' ? 1.1 : 1.1;
      spawnBurst(worldPoint, {
        count,
        colors,
        speed: 1.9,
        upBias: 0.75,
        gravity: 3.4,
        life: 0.62,
        spread: 0.12,
        zBias: zDir,
      });
    }

    function checkSideProgress(force = false) {
      const now = performance.now();
      if (!force && now - lastSampleTime < 110) return;
      lastSampleTime = now;

      const side = getActiveSide();
      const surf = getActiveSurface();
      if (side === 'front' && frontCleared) return;
      if (side === 'back' && backCleared) return;

      const ratio = surf.measureRatio();
      const pct = Math.min(100, Math.round(ratio * 100));
      onProgress?.(side, pct);

      if (side === 'front' && ratio >= 0.42) {
        frontCleared = true;
        frontRevealedAt = performance.now();
        pointerDownAfterReveal = false;
        frontFadeT = 0;
        isScratching = false;
        spawnBurst(new THREE.Vector3(0, 0, 0.25), {
          count: 42,
          colors: [0xffe796, 0xffc64b, 0xffffff],
          speed: 2.8,
          upBias: 1.1,
          life: 0.9,
        });
        onProgress?.('front', 100);
        onSfx?.('troll');
        onFrontRevealed?.();
      } else if (side === 'back' && ratio >= 0.38) {
        backCleared = true;
        backFadeT = 0;
        isScratching = false;
        celebrating = true;
        celebrateT = 0;
        applyScratchCamera(false);
        innerGlowLight.color.setHex(0x7fd4ff);
        innerGlowLight.intensity = 4.2;

        spawnBurst(new THREE.Vector3(0, 0.1, 0.35), {
          count: 110,
          colors: [0x72c8ff, 0xffe58c, 0xffffff, 0xbfeaff, 0xffc64b],
          speed: 4.5,
          upBias: 2.0,
          life: 1.45,
          spread: 0.45,
        });
        onProgress?.('back', 100);
        onSfx?.('fanfare');
        onBackRevealed?.();
        scheduleTimer(() => onComplete?.(), 1050);
      }
    }

    function flipCard() {
      if (flipping || flipped || disposed) return;
      flipping = true;
      flipT = 0;
      isScratching = false;
      isTiltDragging = false;
      onSfx?.('flip');
    }
    activeFlipFn = flipCard;

    function autoAdvanceScratch() {
      if (flipping || celebrating) return;
      if (!flipped) {
        if (!frontCleared) {
          advanceFrontCount++;
          if (advanceFrontCount === 1) {
            // Satisfying sweeping diagonal band (~26% erased)
            frontSurface.eraseStroke(160, 190, 860, 440, 165);
            frontSurface.eraseStroke(220, 440, 780, 210, 145);
            frontSurface.recomposite(1);
            spawnBurst(new THREE.Vector3(0, 0, 0.25), {
              count: 28,
              colors: [0xffe796, 0xffd05c, 0xffffff],
              speed: 2.3,
              upBias: 0.9,
              life: 0.7,
            });
            onSfx?.('scratch');
            checkSideProgress(true);
          } else {
            frontSurface.foilCtx.clearRect(0, 0, TEX_W, TEX_H);
            frontSurface.recomposite(0);
            checkSideProgress(true);
          }
        } else {
          flipCard();
        }
      } else if (!backCleared) {
        advanceBackCount++;
        if (advanceBackCount === 1) {
          backSurface.eraseStroke(160, 210, 860, 420, 155);
          backSurface.eraseStroke(200, 430, 800, 190, 140);
          backSurface.recomposite(1);
          spawnBurst(new THREE.Vector3(0, 0, 0.25), {
            count: 30,
            colors: [0x82d2ff, 0xffe89e, 0xffffff],
            speed: 2.4,
            upBias: 0.9,
            life: 0.75,
          });
          onSfx?.('scratch');
          checkSideProgress(true);
        } else {
          backSurface.foilCtx.clearRect(0, 0, TEX_W, TEX_H);
          backSurface.recomposite(0);
          checkSideProgress(true);
        }
      }
    }

    function maybePlayScratchSfx() {
      const now = performance.now();
      if (now - lastSfxTime > 60) {
        lastSfxTime = now;
        onSfx?.('scratch');
      }
    }

    currentController = {
      disableOrbit: true,
      onResize: () => applyScratchCamera(false),
      getInteractiveObjects: () => [getActiveMesh()],
      onPointerDown: (e, rc) => {
        if (flipping || celebrating) return true;
        scratchStartX = e.clientX;
        scratchStartY = e.clientY;
        swipeFlipSent = false;
        pointerDownAfterReveal = frontCleared && !flipped && (performance.now() - frontRevealedAt >= 650);

        const side = getActiveSide();
        const isCleared = side === 'front' ? frontCleared : backCleared;
        const hits = rc.intersectObjects([getActiveMesh()], false);

        if (hits.length > 0 && !isCleared) {
          const hit = hits[0];
          const px = hit.uv.x * TEX_W;
          const py = (1 - hit.uv.y) * TEX_H;
          isScratching = true;
          isTiltDragging = false;
          lastPx = px;
          lastPy = py;

          const surf = getActiveSurface();
          surf.eraseCircle(px, py, 56);
          surf.recomposite(1);
          emitFoilFlakes(hit.point, side, 8);
          maybePlayScratchSfx();
          checkSideProgress(true);
          renderer.domElement.style.cursor = 'crosshair';
        } else {
          isScratching = false;
          isTiltDragging = true;
          lastTiltX = e.clientX;
          lastTiltY = e.clientY;
          renderer.domElement.style.cursor = 'grabbing';
        }
        return true;
      },
      onPointerMove: (e, rc, _cam, isHeld) => {
        if (flipping || celebrating) return true;

        // Horizontal swipe on front card triggers 3D flip ONLY on a fresh drag
        // started >= 650ms after Cara A reveal (prevents accidental skip!).
        if (isHeld && pointerDownAfterReveal && frontCleared && !flipped && !swipeFlipSent) {
          const dx = e.clientX - scratchStartX;
          const dy = e.clientY - scratchStartY;
          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            swipeFlipSent = true;
            flipCard();
            return true;
          }
        }

        if (isHeld && isScratching) {
          const hits = rc.intersectObjects([getActiveMesh()], false);
          if (hits.length > 0) {
            const hit = hits[0];
            const px = hit.uv.x * TEX_W;
            const py = (1 - hit.uv.y) * TEX_H;
            const side = getActiveSide();
            const surf = getActiveSurface();

            const dist = Math.hypot(px - lastPx, py - lastPy);
            if (dist >= 1.5) {
              surf.eraseStroke(lastPx, lastPy, px, py, 108);
              surf.recomposite(1);
              emitFoilFlakes(hit.point, side, dist > 22 ? 8 : 5);
              maybePlayScratchSfx();
              checkSideProgress(false);
              lastPx = px;
              lastPy = py;
            }
          }
          // Gentle tactile tilt toward scratch finger
          const rect = renderer.domElement.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
          const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
          targetTiltY = nx * 0.14;
          targetTiltX = ny * 0.11;
          return true;
        }

        if (isHeld && isTiltDragging) {
          const dx = e.clientX - lastTiltX;
          const dy = e.clientY - lastTiltY;
          lastTiltX = e.clientX;
          lastTiltY = e.clientY;
          targetTiltY = clamp(targetTiltY + dx * 0.006, -0.45, 0.45);
          targetTiltX = clamp(targetTiltX + dy * 0.006, -0.35, 0.35);
          return true;
        }

        // Subtle desktop hover parallax tilt + pointer cue
        if (!isHeld && e.pointerType === 'mouse') {
          const rect = renderer.domElement.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
          const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
          targetTiltY = nx * 0.16;
          targetTiltX = ny * 0.12;
          const hits = rc.intersectObjects([getActiveMesh()], false);
          const side = getActiveSide();
          const isCleared = side === 'front' ? frontCleared : backCleared;
          renderer.domElement.style.cursor = (hits.length > 0 && !isCleared) ? 'crosshair' : 'grab';
        }
        return true;
      },
      onPointerUp: () => {
        if (isScratching) {
          checkSideProgress(true);
        }
        isScratching = false;
        isTiltDragging = false;
        pointerDownAfterReveal = false;
        targetTiltX = 0.03;
        targetTiltY = -0.04;
        return true;
      },
      advance: autoAdvanceScratch,
      update: (dt, t) => {
        // Smooth fade-out of remaining foil after threshold reveal
        if (frontCleared && frontFadeT < 1) {
          frontFadeT = Math.min(1, frontFadeT + dt / 0.42);
          frontSurface.recomposite(1 - easeOutCubic(frontFadeT));
        }
        if (backCleared && backFadeT < 1) {
          backFadeT = Math.min(1, backFadeT + dt / 0.35);
          backSurface.recomposite(1 - easeOutCubic(backFadeT));
        }

        // Buttery 0.9s spring 3D flip showing the thick metallic gold edges!
        let baseRotY = flipped ? Math.PI : 0;
        let liftZ = 0;
        let flipTiltX = 0;

        if (flipping) {
          flipT += dt;
          const p = clamp(flipT / 0.90, 0, 1);
          const eased = easeOutBack(p);
          baseRotY = lerp(0, Math.PI, eased);
          liftZ = Math.sin(p * Math.PI) * 0.72;
          flipTiltX = Math.sin(p * Math.PI) * -0.14;

          if (p >= 1) {
            flipping = false;
            flipped = true;
            baseRotY = Math.PI;
            liftZ = 0;
            flipTiltX = 0;
            targetTiltX = 0.03;
            targetTiltY = -0.04;
            onFlipped?.();
          }
        }

        // Triumphant floating settle on Cara B reveal
        if (celebrating) {
          celebrateT += dt;
          const cp = clamp(celebrateT / 0.95, 0, 1);
          targetTiltY = Math.sin(t * 2.2) * 0.14;
          targetTiltX = -0.06 + Math.cos(t * 1.9) * 0.06;
          liftZ = easeOutBack(cp) * 0.32;
        }

        const damp = 1 - Math.exp(-8.5 * dt);
        tiltX = lerp(tiltX, targetTiltX, damp);
        tiltY = lerp(tiltY, targetTiltY, damp);

        cardPivot.rotation.y = baseRotY + tiltY;
        cardPivot.rotation.x = tiltX + flipTiltX;
        cardPivot.position.y = Math.sin(t * 1.75) * 0.048;
        cardPivot.position.z = liftZ;

        // Subtle animated specular pulse on metallic key light angle
        if (!celebrating) {
          innerGlowLight.position.set(Math.sin(t * 1.2) * 1.6, 0.35, 2.4);
          innerGlowLight.intensity = 1.45 + Math.sin(t * 2.4) * 0.25;
        }
      },
    };
  }

  function flipCard() {
    if (disposed || !activeFlipFn) return;
    activeFlipFn();
  }

  function advanceAction() {
    if (!currentController || disposed) return;
    currentController.advance?.();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    activeFlipFn = null;
    setActive(false);
    clearActiveScene();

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
    showBox1,
    showBox2,
    showEnvelope,
    showScratchCard,
    flipCard,
    advanceAction,
    setActive,
    resize,
    dispose,
  };
}
