import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const TWO_PI = Math.PI * 2;
const DRAG_THRESHOLD_PX = 10;
const SWIPE_UP_THRESHOLD_PX = 38;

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
  let diff = ((target - current + Math.PI) % TWO_PI + TWO_PI) % TWO_PI - Math.PI;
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

  // Uniform deep royal crimson base (no directional gradient -> zero tile seams)
  cctx.fillStyle = '#730f25';
  cctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Subtle seamless linen crosshatch texture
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

  // Delicate embossed royal diamond micro-pattern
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

  // Tiny random micro-grain specks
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

  // Fine brushed satin streaks
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,252,230,0.12)' : 'rgba(130,85,18,0.08)';
    ctx.fillRect(0, y, 256, 1);
  }

  // Woven stitched borders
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

function createGiftTagTexture(profile) {
  const c = createCanvas(512, 300);
  const ctx = c.getContext('2d');

  // Cream cotton card
  const bg = ctx.createLinearGradient(0, 0, 512, 300);
  bg.addColorStop(0, '#fffaf0');
  bg.addColorStop(0.5, '#f6ecda');
  bg.addColorStop(1, '#eadbc0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 300);

  // Subtle paper fibers
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180,145,88,0.05)' : 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.random() * 512, Math.random() * 300, 3, 1);
  }

  // Double gold foil border
  ctx.strokeStyle = '#c99330';
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, 476, 264);
  ctx.strokeStyle = 'rgba(176,120,26,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 452, 240);

  // Left punch eyelet
  ctx.fillStyle = '#c99330';
  ctx.beginPath();
  ctx.arc(62, 150, 19, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = '#4e1222';
  ctx.beginPath();
  ctx.arc(62, 150, 10, 0, TWO_PI);
  ctx.fill();

  // Tiny gold crown at top center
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

  const name = (profile?.name || 'Gabi').toUpperCase();
  const king = (profile?.king || 'Gaspar').toUpperCase();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8d6424';
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('PARA:', 274, 122);

  ctx.fillStyle = '#2d0c18';
  ctx.font = '800 62px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(name, 274, 174);

  // Divider line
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

  // Deep midnight obsidian-to-mirrored-sky gradient (entre CIELOS easter egg)
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0.0, '#071225');
  g.addColorStop(0.28, '#102849');
  g.addColorStop(0.52, '#22598a');
  g.addColorStop(0.68, '#5eb7eb');
  g.addColorStop(0.80, '#143154');
  g.addColorStop(1.0, '#050b16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Iridescent diagonal sky reflection bands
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

  // Subtle celestial cloud wisps
  for (let i = 0; i < 18; i++) {
    const cx = Math.random() * size;
    const cy = Math.random() * size;
    const rx = 50 + Math.random() * 110;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    cg.addColorStop(0, i % 3 === 0 ? 'rgba(205,238,255,0.18)' : 'rgba(98,178,238,0.12)');
    cg.addColorStop(1, 'rgba(10,20,40,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, size, size);
  }

  // Fine mirror starlight glints
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 1.9 + 0.5;
    ctx.fillStyle = `rgba(230,248,255,${0.25 + Math.random() * 0.55})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.fill();
  }

  // Inner beveled mirror frame border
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

  // Glowing cyan-to-gold wax badge
  const bg = ctx.createRadialGradient(128, 112, 16, 128, 128, 124);
  bg.addColorStop(0, '#fff7d4');
  bg.addColorStop(0.35, '#ffcf63');
  bg.addColorStop(0.72, '#4cc4ff');
  bg.addColorStop(1, '#12538a');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, TWO_PI);
  ctx.fill();

  // Inner ring
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, TWO_PI);
  ctx.stroke();

  // Subtle dark face
  ctx.fillStyle = 'rgba(8, 26, 52, 0.85)';
  ctx.beginPath();
  ctx.arc(128, 128, 84, 0, TWO_PI);
  ctx.fill();

  // Crisp break/lock icon & number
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

  // Uniform warm pearl-ivory cotton base (no directional gradient -> zero tile seams)
  cctx.fillStyle = '#f5ede0';
  cctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 1 + Math.random() * 4;
    const light = Math.random() > 0.5;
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

  // Uniform champagne-gold base so mirrored repeats stay completely seamless
  ctx.fillStyle = '#d9a438';
  ctx.fillRect(0, 0, size, size);

  // Art deco geometric diamond lattice (step=64 divides 512 evenly)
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

  // Deep glossy crimson wax radial base
  const g = ctx.createRadialGradient(220, 195, 22, 256, 256, 248);
  g.addColorStop(0.0, '#d8364e');
  g.addColorStop(0.38, '#a8172c');
  g.addColorStop(0.75, '#72091b');
  g.addColorStop(1.0, '#44030e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Raised embossed outer ridge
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

  // Subtle gold dusting around embossed inner circle
  ctx.strokeStyle = 'rgba(255, 214, 128, 0.45)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(256, 256, 146, 0, TWO_PI);
  ctx.stroke();

  const letter = (initial || 'G').toUpperCase().slice(0, 1);

  // Embossed shadow
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 220px Georgia, "Times New Roman", serif';
  ctx.fillStyle = 'rgba(42, 0, 8, 0.65)';
  ctx.fillText(letter, 263, 276);

  // Highlight rim
  ctx.fillStyle = 'rgba(255, 218, 155, 0.55)';
  ctx.fillText(letter, 252, 262);

  // Main wax initial
  ctx.fillStyle = '#cf3648';
  ctx.fillText(letter, 256, 268);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createScratchCardTexture(profile) {
  const c = createCanvas(768, 480);
  const ctx = c.getContext('2d');

  // Luxury brushed champagne gold metallic base
  const g = ctx.createLinearGradient(0, 0, 768, 480);
  g.addColorStop(0.0, '#c68a24');
  g.addColorStop(0.22, '#f9dc84');
  g.addColorStop(0.45, '#fff3c4');
  g.addColorStop(0.68, '#eab84c');
  g.addColorStop(0.88, '#c78c28');
  g.addColorStop(1.0, '#9e6914');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 768, 480);

  // Brushed metallic horizontal shimmer lines
  for (let y = 0; y < 480; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(120,76,12,0.07)';
    ctx.fillRect(0, y, 768, 1);
  }

  // Holographic diagonal light band
  ctx.save();
  ctx.translate(384, 240);
  ctx.rotate(-0.45);
  const hg = ctx.createLinearGradient(-150, 0, 150, 0);
  hg.addColorStop(0, 'rgba(255,255,255,0)');
  hg.addColorStop(0.5, 'rgba(255,255,255,0.34)');
  hg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(-150, -500, 300, 1000);
  ctx.restore();

  // Ornate dark-royal border frame
  ctx.strokeStyle = 'rgba(72, 34, 6, 0.72)';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 720, 432);
  ctx.strokeStyle = 'rgba(255, 250, 224, 0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(38, 38, 692, 404);

  // Corner stars
  const drawStar = (x, y, r) => {
    ctx.fillStyle = '#532908';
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
  drawStar(78, 78, 16);
  drawStar(690, 78, 16);
  drawStar(78, 402, 16);
  drawStar(690, 402, 16);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#4e2708';
  ctx.font = '800 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`EDICIÓN REAL · DE ${(profile?.king || 'GASPAR').toUpperCase()}`, 384, 120);

  // Foil scratch window strip
  ctx.fillStyle = 'rgba(58, 30, 8, 0.14)';
  ctx.fillRect(92, 178, 584, 124);
  ctx.strokeStyle = 'rgba(92, 50, 10, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(92, 178, 584, 124);

  ctx.fillStyle = '#2d1404';
  ctx.font = '800 66px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('RASCA Y GANA', 384, 244);

  ctx.fillStyle = '#5a2e0a';
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('★  DESLIZA O TOCA PARA EXTRAER  ★', 384, 368);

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

  // Clear container and mount single shared canvas
  while (containerEl.firstChild) containerEl.removeChild(containerEl.firstChild);
  containerEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(0, 0.4, 7.6);
  camera.lookAt(0, 0, 0);

  // Studio Environment Map (single shared asset)
  const envTarget = createStudioEnvMap(renderer);
  scene.environment = envTarget.texture;

  // Shared lights
  const hemiLight = new THREE.HemisphereLight(0xdcefff, 0x2c1424, 0.92);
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

  // Shared lightweight textures
  const glowTex = createSoftGlowTexture();
  const sparkTex = createSparkTexture();
  const shadowTex = createContactShadowTexture();

  // Contact shadow disc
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
  const MAX_BURST = 320;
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

    const tmpColor = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const idx = burstCursor % MAX_BURST;
      burstCursor++;

      const theta = Math.random() * TWO_PI;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = speed * (0.45 + Math.random() * 0.78);

      burstPos[idx * 3] = origin.x + (Math.random() - 0.5) * 0.14;
      burstPos[idx * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.14;
      burstPos[idx * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.14;

      burstVel[idx * 3] = Math.sin(phi) * Math.cos(theta) * spd;
      burstVel[idx * 3 + 1] = Math.abs(Math.cos(phi)) * spd * 0.9 + upBias * (0.4 + Math.random() * 0.8);
      burstVel[idx * 3 + 2] = Math.sin(phi) * Math.sin(theta) * spd;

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

      // Subtle fade out via vertex color darkening (additive blending -> invisible)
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
  let currentResources = [];
  let rootGroup = null;

  // Camera framing
  const baseCamPos = new THREE.Vector3(0, 0.45, 7.2);
  const camTarget = new THREE.Vector3(0, 0.05, 0);
  const camGoalPos = new THREE.Vector3(0, 0.45, 7.2);
  const camGoalLook = new THREE.Vector3(0, 0.05, 0);

  // Pointer Orbit State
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
    innerGlowLight.intensity = 0;
    innerGlowLight.color.setHex(0xffd066);
    innerGlowLight.position.set(0, 0.5, 0.2);

    // Clear burst particles cleanly
    for (let i = 0; i < MAX_BURST; i++) {
      burstLife[i] = 0;
      burstPos[i * 3 + 1] = -999;
    }
    burstGeo.attributes.position.needsUpdate = true;
  }

  function getResponsiveDistance(portraitDist, landscapeDist) {
    const w = Math.max(containerEl.clientWidth || window.innerWidth, 1);
    const h = Math.max(containerEl.clientHeight || window.innerHeight, 1);
    const aspect = w / h;
    if (aspect < 0.62) return portraitDist * 1.12;
    if (aspect < 0.85) return lerp(portraitDist, landscapeDist, (aspect - 0.62) / 0.23);
    return landscapeDist;
  }

  function resize() {
    if (disposed) return;
    const w = Math.max(containerEl.clientWidth || window.innerWidth, 1);
    const h = Math.max(containerEl.clientHeight || window.innerHeight, 1);
    camera.aspect = w / h;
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
    renderer.domElement.style.cursor = 'grabbing';
    try {
      renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // ignore on older browsers
    }
  }

  function onPointerMove(e) {
    if (!active || !currentController) return;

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

    // Detect upward swipe for Envelope Stage 2
    if (!swipeTriggered && currentController.onSwipeUp && totalDy < -SWIPE_UP_THRESHOLD_PX && Math.abs(totalDy) > Math.abs(totalDx) * 1.1) {
      swipeTriggered = true;
      currentController.onSwipeUp();
      return;
    }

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

    if (!active || !currentController || swipeTriggered) return;

    // Distinguish tap from drag
    if (movedDist < DRAG_THRESHOLD_PX) {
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

    // Inertia & auto-spin
    if (!dragging) {
      orbit.targetY += orbit.velY;
      orbit.targetX = clamp(orbit.targetX + orbit.velX, orbit.minX, orbit.maxX);
      orbit.velY *= Math.exp(-5.5 * dt);
      orbit.velX *= Math.exp(-5.5 * dt);
      orbit.targetY += orbit.autoSpin * dt;
    }

    orbit.rotX = lerp(orbit.rotX, orbit.targetX, 1 - Math.exp(-10 * dt));
    orbit.rotY = dampAngle(orbit.rotY, orbit.targetY, 10, dt);

    // Smooth camera tracking
    camera.position.lerp(camGoalPos, 1 - Math.exp(-5.2 * dt));
    camTarget.lerp(camGoalLook, 1 - Math.exp(-5.2 * dt));
    camera.lookAt(camTarget);

    if (currentController) {
      currentController.update(dt, elapsedTime);
    }

    updateBurst(dt);
    renderer.render(scene, camera);
  }

  // =========================================================================
  // SCENE 1 — Chapter 2: La Caja Real 3D (Royal Crimson + Gold Bow + Tag)
  // =========================================================================

  function showBox1(profile, callbacks = {}) {
    clearActiveScene();
    const { onProgress, onSfx, onComplete } = callbacks;

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const setCameraHome = () => {
      const dist = getResponsiveDistance(9.6, 6.2);
      camGoalPos.set(0, 1.35, dist);
      camGoalLook.set(0, 0.24, 0);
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

    // Materials
    const paperTex = createRoyalPaperTextures();
    trackTex(paperTex.map);
    trackTex(paperTex.bumpMap);
    const goldTex = createGoldRibbonTexture();
    trackTex(goldTex);
    const tagTex = createGiftTagTexture(profile);
    trackTex(tagTex);
    const miniCubeTex = createMirroredObsidianTexture();
    trackTex(miniCubeTex);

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

    // Hollow rounded box body using ExtrudeGeometry with inner hole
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

    // Bottom floor plate + velvet lining inside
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
    const floorMesh = new THREE.Mesh(floorGeo, boxMat);
    giftPivot.add(floorMesh);

    const velvetFloorGeo = trackGeo(new THREE.PlaneGeometry(boxW - wallT * 2.1, boxW - wallT * 2.1));
    const velvetFloor = new THREE.Mesh(velvetFloorGeo, velvetMat);
    velvetFloor.rotation.x = -Math.PI / 2;
    velvetFloor.position.y = -boxH / 2 + 0.02;
    giftPivot.add(velvetFloor);

    // Gold base trim plinth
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

    // Inner glowing seam rim (lights up brightly in Step 2!)
    const seamGeo = trackGeo(new THREE.BoxGeometry(boxW - 0.06, 0.06, boxW - 0.06));
    const seamMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffdd78,
      transparent: true,
      opacity: 0.0,
    }));
    const seamGlow = new THREE.Mesh(seamGeo, seamMat);
    seamGlow.position.y = boxH / 2 - 0.09;
    giftPivot.add(seamGlow);

    // Nestled Inner Glowing Mirrored Cube (teases Chapter 3!)
    const innerCubeGroup = new THREE.Group();
    innerCubeGroup.position.y = -0.22;
    const innerCubeGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.92, 0.92));
    const innerCubeMat = trackMat(new THREE.MeshStandardMaterial({
      map: miniCubeTex,
      roughness: 0.12,
      metalness: 0.9,
      emissive: new THREE.Color(0x2884c8),
      emissiveIntensity: 0.45,
      envMapIntensity: 1.8,
    }));
    const innerCube = new THREE.Mesh(innerCubeGeo, innerCubeMat);
    innerCubeGroup.add(innerCube);

    // Gold wireframe edges on inner cube
    const innerEdges = trackGeo(new THREE.EdgesGeometry(innerCubeGeo));
    const innerEdgeMat = trackMat(new THREE.LineBasicMaterial({ color: 0xffe084 }));
    innerCubeGroup.add(new THREE.LineSegments(innerEdges, innerEdgeMat));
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

    // Delicate gold rim lip around lid bottom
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

    // Ribbons group (floats & spins away on Step 1!)
    const ribbonGroup = new THREE.Group();
    giftPivot.add(ribbonGroup);

    const rThick = 0.042;
    const rWidth = 0.28;
    const rSpanBody = boxW + 0.085;
    const rSpanLid = lidW + 0.09;

    // Body cross bands
    const bodyBandHGeo = trackGeo(new THREE.BoxGeometry(rSpanBody, boxH + 0.04, rWidth));
    const bodyBandH = new THREE.Mesh(bodyBandHGeo, goldMat);
    bodyBandH.position.y = -0.10;
    ribbonGroup.add(bodyBandH);

    const bodyBandVGeo = trackGeo(new THREE.BoxGeometry(rWidth, boxH + 0.04, rSpanBody));
    const bodyBandV = new THREE.Mesh(bodyBandVGeo, goldMat);
    bodyBandV.position.y = -0.10;
    ribbonGroup.add(bodyBandV);

    // Lid cross bands
    const lidBandY = boxH / 2 + 0.13;
    const lidBandHGeo = trackGeo(new THREE.BoxGeometry(rSpanLid, lidH + 0.08, rWidth));
    const lidBandH = new THREE.Mesh(lidBandHGeo, goldMat);
    lidBandH.position.y = lidBandY;
    ribbonGroup.add(lidBandH);

    const lidBandVGeo = trackGeo(new THREE.BoxGeometry(rWidth, lidH + 0.08, rSpanLid));
    const lidBandV = new THREE.Mesh(lidBandVGeo, goldMat);
    lidBandV.position.y = lidBandY;
    ribbonGroup.add(lidBandV);

    // Sculpted 3D Double-Loop Royal Bow on top of lid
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

    // 4 outer lush loops + 2 inner upright loops
    addBowLoop(0, 1.02, 1.0, 0.06);
    addBowLoop(Math.PI, 1.02, 1.0, 0.06);
    addBowLoop(Math.PI / 2, 0.9, 0.88, 0.08);
    addBowLoop(-Math.PI / 2, 0.9, 0.88, 0.08);
    addBowLoop(0.68, 0.72, 1.15, -0.14);
    addBowLoop(0.68 + Math.PI, 0.72, 1.15, -0.14);

    // 2 draped ribbon tails cascading gently off the front edge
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

    // Central knot pillow
    const knotGeo = trackGeo(new THREE.SphereGeometry(0.18, 20, 16));
    knotGeo.scale(1.2, 0.86, 1.1);
    const knot = new THREE.Mesh(knotGeo, goldSolidMat);
    knot.position.y = 0.1;
    bowGroup.add(knot);

    // Hanging Gift Tag angled clearly on the front-right
    const tagPivot = new THREE.Group();
    tagPivot.position.set(0.32, 0.06, 0.42);
    bowGroup.add(tagPivot);

    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, 0.02, -0.22),
      new THREE.Vector3(-0.08, 0.06, 0.18),
      new THREE.Vector3(0.18, -0.04, 0.52),
      new THREE.Vector3(0.32, -0.18, 0.78),
    ]);
    const cordGeo = trackGeo(new THREE.TubeGeometry(cordCurve, 16, 0.016, 6, false));
    tagPivot.add(new THREE.Mesh(cordGeo, goldSolidMat));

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

    // Generous invisible tap target wrapping the whole box
    const hitGeo = trackGeo(new THREE.SphereGeometry(1.75, 12, 12));
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const hitSphere = new THREE.Mesh(hitGeo, hitMat);
    giftPivot.add(hitSphere);

    // Step animation state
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
        orbit.targetX = 0.56;
        const zoomDist = getResponsiveDistance(7.4, 4.6);
        camGoalPos.set(0, 2.75, zoomDist);
        camGoalLook.set(0, 0.28, 0);

        spawnBurst(new THREE.Vector3(0, 0.85, 0), {
          count: 95,
          colors: [0xffe58c, 0xffffff, 0x74d1ff, 0xffbe4a],
          speed: 4.1,
          upBias: 2.4,
          life: 1.45,
        });
        onSfx?.('openBox');
        onProgress?.(3, 3, '¡Espera… hay otra caja dentro!');
        scheduleTimer(() => onComplete?.(), 1050);
      }
    }

    currentController = {
      orbitSensitivity: 0.0085,
      onResize: () => {
        if (step < 3) setCameraHome();
      },
      getInteractiveObjects: () => [hitSphere, bodyMesh, lidMesh, tagMesh],
      onTap: (hits) => {
        if (hits.length > 0 || step < 3) {
          triggerNextStep();
        }
      },
      advance: triggerNextStep,
      update: (dt, t) => {
        giftPivot.rotation.x = orbit.rotX;
        giftPivot.rotation.y = orbit.rotY;

        // Gentle luxurious levitation float
        let bobY = Math.sin(t * 1.9) * 0.07;
        let shakeX = 0;
        let shakeZ = 0;

        if (shakeTime > 0) {
          shakeTime = Math.max(0, shakeTime - dt);
          const mag = (shakeTime / 0.82);
          shakeX = Math.sin(t * 46) * 0.09 * mag;
          shakeZ = Math.cos(t * 52) * 0.07 * mag;
          lidGroup.position.y = boxH / 2 - 0.08 + Math.abs(Math.sin(t * 26)) * 0.12 * mag;
          seamMat.opacity = 0.55 + Math.sin(t * 16) * 0.25;
          innerGlowLight.intensity = 2.8 + Math.sin(t * 14) * 1.0;
        } else if (step === 2 && !lidOpening) {
          // Anticipatory pulsing seam glow waiting for final tap
          lidGroup.position.y = boxH / 2 - 0.03 + Math.sin(t * 5.2) * 0.03;
          seamMat.opacity = 0.55 + Math.sin(t * 5.2) * 0.28;
          innerGlowLight.intensity = 2.6 + Math.sin(t * 5.2) * 0.9;
        }

        // Tag gentle sway before ribbons fly off
        if (!ribbonsFlying) {
          tagPivot.rotation.z = Math.sin(t * 2.1) * 0.05;
        }

        // Step 1 ribbon pop-off animation
        if (ribbonsFlying) {
          ribbonT += dt;
          const p = clamp(ribbonT / 0.95, 0, 1);
          const e = easeOutCubic(p);
          ribbonGroup.position.y = e * 4.4;
          ribbonGroup.rotation.y = e * 3.8;
          ribbonGroup.rotation.z = e * 0.55;
          const s = Math.max(0.01, 1 - p * 0.82);
          ribbonGroup.scale.setScalar(s);
          if (p >= 1) ribbonGroup.visible = false;
        }

        // Step 3 lid launch + inner cube reveal
        if (lidOpening) {
          lidT += dt;
          const p = clamp(lidT / 0.92, 0, 1);
          const e = easeOutCubic(p);
          lidGroup.position.y = boxH / 2 - 0.03 + e * 3.9;
          lidGroup.position.z = -e * 1.2;
          lidGroup.rotation.x = -e * 1.15;
          lidGroup.rotation.z = e * 0.45;
          seamMat.opacity = Math.max(0, 1 - p * 2.0);

          // Inner celestial cube rises up gleaming
          const ce = easeOutBack(clamp((lidT - 0.08) / 0.72, 0, 1));
          innerCubeGroup.position.y = lerp(-0.22, 0.78, ce);
          innerCubeGroup.rotation.y = t * 1.1;
          innerCubeGroup.rotation.x = Math.sin(t * 1.4) * 0.22;
          innerGlowLight.color.setHex(0x88d8ff);
          innerGlowLight.intensity = lerp(3.0, 5.2, ce);
          innerGlowLight.position.set(0, 1.0, 0.4);
          if (p >= 0.98) lidGroup.visible = false;
        } else {
          innerCubeGroup.rotation.y = t * 0.6;
        }

        giftPivot.position.set(shakeX, bobY, shakeZ);
      },
    };

    onProgress?.(0, 3, 'Toca el lazo dorado para desatarlo');
  }

  // =========================================================================
  // SCENE 2 — Chapter 3: La Caja Espejada 3D (Mirrored Obsidian + 3 Seals)
  // =========================================================================

  function showBox2(profile, callbacks = {}) {
    clearActiveScene();
    const { onProgress, onSfx, onComplete } = callbacks;

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const setCameraHome = () => {
      const dist = getResponsiveDistance(8.2, 5.6);
      camGoalPos.set(0, 0.72, dist);
      camGoalLook.set(0, 0.16, 0);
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

    // Materials
    const mirrorTex = createMirroredObsidianTexture();
    trackTex(mirrorTex);
    const goldTex = createGoldRibbonTexture();
    trackTex(goldTex);
    const ivoryTex = createIvoryPaperTextures();
    trackTex(ivoryTex.map);
    trackTex(ivoryTex.bumpMap);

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

    const cubePivot = new THREE.Group();
    rootGroup.add(cubePivot);

    const SIZE = 1.62;
    const HALF = SIZE / 2;
    const panelGeo = trackGeo(new THREE.BoxGeometry(SIZE - 0.04, SIZE - 0.04, 0.065));
    const trimGeo = trackGeo(new THREE.BoxGeometry(SIZE, 0.055, 0.095));

    // Build 6 articulated panels pivoted on bottom edges so cube blossoms open!
    const facePivots = {};

    function makePanelWithTrim(addEdges = true) {
      const g = new THREE.Group();
      const m = new THREE.Mesh(panelGeo, obsidianMat);
      g.add(m);
      if (addEdges) {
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
      }
      return g;
    }

    // Bottom fixed panel
    const bottomPanel = makePanelWithTrim(true);
    bottomPanel.rotation.x = Math.PI / 2;
    bottomPanel.position.y = -HALF;
    cubePivot.add(bottomPanel);

    // Front (+Z) pivoted along bottom edge
    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, -HALF, HALF);
    const frontPanel = makePanelWithTrim(true);
    frontPanel.position.set(0, HALF, 0);
    frontPivot.add(frontPanel);
    cubePivot.add(frontPivot);
    facePivots.front = frontPivot;

    // Back (-Z) pivoted along bottom edge
    const backPivot = new THREE.Group();
    backPivot.position.set(0, -HALF, -HALF);
    const backPanel = makePanelWithTrim(true);
    backPanel.position.set(0, HALF, 0);
    backPanel.rotation.y = Math.PI;
    backPivot.add(backPanel);
    cubePivot.add(backPivot);
    facePivots.back = backPivot;

    // Right (+X) pivoted along bottom edge
    const rightPivot = new THREE.Group();
    rightPivot.position.set(HALF, -HALF, 0);
    const rightPanel = makePanelWithTrim(true);
    rightPanel.position.set(0, HALF, 0);
    rightPanel.rotation.y = Math.PI / 2;
    rightPivot.add(rightPanel);
    cubePivot.add(rightPivot);
    facePivots.right = rightPivot;

    // Left (-X) pivoted along bottom edge
    const leftPivot = new THREE.Group();
    leftPivot.position.set(-HALF, -HALF, 0);
    const leftPanel = makePanelWithTrim(true);
    leftPanel.position.set(0, HALF, 0);
    leftPanel.rotation.y = -Math.PI / 2;
    leftPivot.add(leftPanel);
    cubePivot.add(leftPivot);
    facePivots.left = leftPivot;

    // Top (+Y) lid pivoted along back-top edge
    const topPivot = new THREE.Group();
    topPivot.position.set(0, HALF, -HALF);
    const topPanel = makePanelWithTrim(true);
    topPanel.rotation.x = -Math.PI / 2;
    topPanel.position.set(0, 0, HALF);
    topPivot.add(topPanel);
    cubePivot.add(topPivot);
    facePivots.top = topPivot;

    // 8 Gold Corner Caps
    const cornerGeo = trackGeo(new THREE.SphereGeometry(0.088, 12, 12));
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cap = new THREE.Mesh(cornerGeo, goldMat);
          cap.position.set(sx * (HALF - 0.01), sy * (HALF - 0.01), sz * (HALF - 0.01));
          cubePivot.add(cap);
        }
      }
    }

    // Inner surprise preview: miniature glowing ivory royal envelope!
    const miniEnvGroup = new THREE.Group();
    const miniEnvMat = trackMat(new THREE.MeshStandardMaterial({
      map: ivoryTex.map,
      roughness: 0.42,
      metalness: 0.12,
      emissive: new THREE.Color(0xffd272),
      emissiveIntensity: 0.35,
    }));
    const miniEnvGeo = trackGeo(new THREE.BoxGeometry(0.96, 0.64, 0.06));
    miniEnvGroup.add(new THREE.Mesh(miniEnvGeo, miniEnvMat));
    const miniWaxGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.15, 0.05, 18));
    miniWaxGeo.rotateX(Math.PI / 2);
    const miniWaxMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xb91c34,
      roughness: 0.25,
      metalness: 0.18,
      emissive: new THREE.Color(0x5a0714),
      emissiveIntensity: 0.3,
    }));
    const miniWax = new THREE.Mesh(miniWaxGeo, miniWaxMat);
    miniWax.position.z = 0.04;
    miniEnvGroup.add(miniWax);
    cubePivot.add(miniEnvGroup);

    // 3 Glowing Interactive Seals on 3 Distinct Faces:
    //   1) Front (+Z)   2) Right (+X)   3) Back-Left (-Z left side)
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
    const sealHitGeo = trackGeo(new THREE.SphereGeometry(0.62, 12, 12));
    const sealHitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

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
        emissiveIntensity: 0.42,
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

      // Upright CircleGeometry decals so seal numbers 1, 2, 3 always read upright!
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

      const hit = new THREE.Mesh(sealHitGeo, sealHitMat);
      hit.position.z = 0.14;
      hit.userData.sealIndex = cfg.id;
      grp.add(hit);
      hitTargets.push(hit);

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
      sealObj.hit.visible = false;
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
        // Gentle hint spin toward next unbroken seal
        nudgeTowardNextUnbroken();
      } else {
        completing = true;
        unfolding = true;
        unfoldT = 0;
        orbit.autoSpin = 0.18;
        orbit.targetX = 0.48;
        const zoomDist = getResponsiveDistance(8.0, 5.2);
        camGoalPos.set(0, 1.5, zoomDist);
        camGoalLook.set(0, 0.32, 0);

        spawnBurst(new THREE.Vector3(0, 0.35, 0), {
          count: 100,
          colors: [0xffe58c, 0x74d1ff, 0xffffff, 0xffc64b],
          speed: 4.3,
          upBias: 1.9,
          life: 1.4,
        });
        onSfx?.('openBox');
        onProgress?.(3, 3, '¡Abierta! Mira lo que escondía dentro...');
        scheduleTimer(() => onComplete?.(), 1000);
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

        // Pulse unbroken seals; pop away broken seals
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

        // Blossom unfold when all 3 seals broken
        if (unfolding) {
          unfoldT += dt;
          const p = clamp(unfoldT / 0.85, 0, 1);
          const e = easeOutBack(p);
          const openAngle = e * (Math.PI * 0.54);
          frontPivot.rotation.x = openAngle;
          backPivot.rotation.x = -openAngle;
          rightPivot.rotation.z = -openAngle;
          leftPivot.rotation.z = openAngle;
          topPivot.rotation.x = -e * (Math.PI * 0.82);

          innerGlowLight.color.setHex(0xffd676);
          innerGlowLight.intensity = lerp(1.2, 5.4, clamp(p, 0, 1));
          miniEnvGroup.position.y = lerp(0, 0.78, easeOutCubic(p));
          miniEnvGroup.rotation.y = t * 1.4;
          miniEnvGroup.rotation.x = -0.18 + Math.sin(t * 2) * 0.08;
        } else {
          miniEnvGroup.rotation.y = t * 0.8;
          innerGlowLight.color.setHex(0x69cbff);
          innerGlowLight.intensity = 1.1 + Math.sin(t * 3.0) * 0.35;
        }
      },
    };

    onProgress?.(0, 3, 'Gira la caja 3D con el dedo y rompe los 3 precintos (0/3)');
  }

  // =========================================================================
  // SCENE 3 — Chapter 4: El Sobre Real Lacrado 3D (Ivory + Wax Seal + Card)
  // =========================================================================

  function showEnvelope(profile, callbacks = {}) {
    clearActiveScene();
    const { onProgress, onSfx, onComplete } = callbacks;

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const setCameraHome = () => {
      const dist = getResponsiveDistance(10.0, 5.9);
      camGoalPos.set(0, 0.32, dist);
      camGoalLook.set(0, 0.34, 0);
      baseCamPos.copy(camGoalPos);
    };
    setCameraHome();
    camera.position.copy(camGoalPos);
    camTarget.copy(camGoalLook);

    orbit.rotX = 0.08;
    orbit.targetX = 0.08;
    orbit.rotY = -0.14;
    orbit.targetY = -0.14;
    orbit.velX = orbit.velY = 0;
    orbit.minX = -0.45;
    orbit.maxX = 0.55;
    orbit.autoSpin = 0.0;

    shadowMesh.position.set(0, -1.42, 0);
    shadowMesh.scale.set(1.0, 0.62, 1);
    shadowMat.opacity = 0.56;

    // Materials
    const ivoryTex = createIvoryPaperTextures();
    trackTex(ivoryTex.map);
    trackTex(ivoryTex.bumpMap);
    const goldLiningTex = createGoldLiningTexture();
    trackTex(goldLiningTex);
    const waxTex = createWaxSealTexture(profile?.initial || 'G');
    trackTex(waxTex);
    const cardTex = createScratchCardTexture(profile);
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
    }));

    const goldEdgeMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xd9a63c,
      roughness: 0.24,
      metalness: 0.92,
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

    const envPivot = new THREE.Group();
    rootGroup.add(envPivot);

    const W = 2.52;
    const H = 1.66;
    const HW = W / 2;
    const HH = H / 2;

    // Envelope back panel + gold inner lining
    const backShape = makeRoundedRectShape(W, H, 0.05);
    const backGeo = trackGeo(new THREE.ExtrudeGeometry(backShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }));
    backGeo.translate(0, 0, -0.06);
    envPivot.add(new THREE.Mesh(backGeo, ivoryMat));

    const innerGeo = trackGeo(new THREE.PlaneGeometry(W - 0.06, H - 0.06));
    const innerLining = new THREE.Mesh(innerGeo, liningMat);
    innerLining.position.z = -0.014;
    envPivot.add(innerLining);

    // Metallic Gold Scratch Card tucked inside pocket!
    const cardGroup = new THREE.Group();
    cardGroup.position.set(0, -0.06, 0.015);
    const cardShape = makeRoundedRectShape(2.14, 1.34, 0.09);
    const cardGeo = trackGeo(new THREE.ExtrudeGeometry(cardShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    }));
    cardGeo.translate(0, 0, -0.011);
    const cardEdgeMesh = new THREE.Mesh(cardGeo, goldEdgeMat);
    cardGroup.add(cardEdgeMesh);

    const cardFaceGeo = trackGeo(new THREE.PlaneGeometry(2.08, 1.28));
    const cardFaceMat = trackMat(new THREE.MeshStandardMaterial({
      map: cardTex,
      roughness: 0.22,
      metalness: 0.86,
      emissive: new THREE.Color(0x523400),
      emissiveIntensity: 0.24,
      envMapIntensity: 1.55,
    }));
    const cardFront = new THREE.Mesh(cardFaceGeo, cardFaceMat);
    cardFront.position.z = 0.018;
    cardGroup.add(cardFront);

    const cardBack = new THREE.Mesh(cardFaceGeo, cardFaceMat);
    cardBack.rotation.y = Math.PI;
    cardBack.position.z = -0.018;
    cardGroup.add(cardBack);

    envPivot.add(cardGroup);

    // Front pocket flaps (distinct slight Z offsets so ZERO Z-fighting)
    const makeTriangleGeo = (pts, depth = 0.014) => {
      const sh = new THREE.Shape();
      sh.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
      sh.closePath();
      const g = trackGeo(new THREE.ExtrudeGeometry(sh, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 1,
      }));
      return g;
    };

    // Left pocket triangle
    const leftFlap = new THREE.Mesh(
      makeTriangleGeo([[-HW, -HH], [-HW, HH], [0.12, 0.0]]),
      ivoryMat,
    );
    leftFlap.position.z = 0.042;
    envPivot.add(leftFlap);

    // Right pocket triangle
    const rightFlap = new THREE.Mesh(
      makeTriangleGeo([[HW, -HH], [HW, HH], [-0.12, 0.0]]),
      ivoryMat,
    );
    rightFlap.position.z = 0.052;
    envPivot.add(rightFlap);

    // Bottom pocket triangle
    const botFlap = new THREE.Mesh(
      makeTriangleGeo([[-HW, -HH], [HW, -HH], [0, 0.16]]),
      ivoryMat,
    );
    botFlap.position.z = 0.064;
    envPivot.add(botFlap);

    // Gold hairline trim along the bottom pocket V edges
    const vPoints = [
      new THREE.Vector3(-HW, -HH, 0.085),
      new THREE.Vector3(0, 0.16, 0.085),
      new THREE.Vector3(HW, -HH, 0.085),
    ];
    const vLineGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(vPoints));
    envPivot.add(new THREE.Line(vLineGeo, trackMat(new THREE.LineBasicMaterial({ color: 0xc99632 }))));

    // Articulated Top Triangular Flap pivoted cleanly along top hinge (y = +HH)
    const flapPivot = new THREE.Group();
    flapPivot.position.set(0, HH, 0.072);
    envPivot.add(flapPivot);

    // Outer ivory side of top flap (in flapPivot local space: tip points down to -1.04)
    const topOuterGeo = makeTriangleGeo([[-HW, 0], [HW, 0], [0, -1.04]], 0.016);
    const topOuter = new THREE.Mesh(topOuterGeo, ivoryMat);
    topOuter.position.z = 0;
    flapPivot.add(topOuter);

    // Inner champagne-gold lining of top flap
    const topInnerGeo = makeTriangleGeo([[-HW + 0.06, -0.02], [HW - 0.06, -0.02], [0, -0.96]], 0.008);
    const topInner = new THREE.Mesh(topInnerGeo, liningMat);
    topInner.position.z = -0.012;
    flapPivot.add(topInner);

    // Sculpted Wavy 3D Crimson Wax Seal (intact on flap + real split halves on envPivot)
    const sealGroup = new THREE.Group();
    sealGroup.position.set(0, -1.02, 0.038);
    flapPivot.add(sealGroup);

    // Outer organic wax rim disc
    const waxRingShape = new THREE.Shape();
    const waxPts = 36;
    for (let i = 0; i < waxPts; i++) {
      const a = (i / waxPts) * TWO_PI;
      const r = 0.275 + Math.sin(a * 7) * 0.016 + Math.cos(a * 5) * 0.012;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) waxRingShape.moveTo(x, y);
      else waxRingShape.lineTo(x, y);
    }
    waxRingShape.closePath();
    const waxBaseGeo = trackGeo(new THREE.ExtrudeGeometry(waxRingShape, {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 2,
    }));

    // Real jagged split left/right semicircle shapes mounted on envPivot so they pop forward!
    const buildWaxHalfGeo = (side) => {
      const sh = new THREE.Shape();
      const startA = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      const endA = side < 0 ? (3 * Math.PI) / 2 : Math.PI / 2;
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const a = startA + (i / steps) * (endA - startA);
        const r = 0.27 + Math.sin(a * 7) * 0.015 + Math.cos(a * 5) * 0.01;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) sh.moveTo(x, y);
        else sh.lineTo(x, y);
      }
      // Jagged crack line down the center
      const crackPts = [
        [0.015 * side, side < 0 ? -0.18 : 0.18],
        [-0.025 * side, side < 0 ? -0.06 : 0.06],
        [0.028 * side, side < 0 ? 0.05 : -0.05],
        [-0.012 * side, side < 0 ? 0.16 : -0.16],
      ];
      for (const [cx, cy] of crackPts) sh.lineTo(cx, cy);
      sh.closePath();
      return trackGeo(new THREE.ExtrudeGeometry(sh, {
        depth: 0.048,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.01,
        bevelSegments: 2,
      }));
    };

    const waxBreakGroup = new THREE.Group();
    waxBreakGroup.position.set(0, HH - 1.02, 0.11);
    envPivot.add(waxBreakGroup);

    const waxLeftHalf = new THREE.Mesh(buildWaxHalfGeo(-1), waxMatSide);
    waxLeftHalf.visible = false;
    waxBreakGroup.add(waxLeftHalf);

    const waxRightHalf = new THREE.Mesh(buildWaxHalfGeo(1), waxMatSide);
    waxRightHalf.visible = false;
    waxBreakGroup.add(waxRightHalf);

    // Intact full embossed seal with initial
    const intactWaxGroup = new THREE.Group();
    intactWaxGroup.add(new THREE.Mesh(waxBaseGeo, waxMatSide));
    const waxFaceGeo = trackGeo(new THREE.CircleGeometry(0.245, 32));
    const waxFace = new THREE.Mesh(waxFaceGeo, waxMatFront);
    waxFace.position.z = 0.066;
    intactWaxGroup.add(waxFace);
    sealGroup.add(intactWaxGroup);

    // Subtle pulsing gold halo behind seal in Stage 0
    const haloGeo = trackGeo(new THREE.RingGeometry(0.29, 0.36, 32));
    const haloMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffd770,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    }));
    const waxHalo = new THREE.Mesh(haloGeo, haloMat);
    waxHalo.position.z = 0.015;
    sealGroup.add(waxHalo);

    // Generous invisible raycast hit plane
    const envHitGeo = trackGeo(new THREE.BoxGeometry(W + 0.5, H + 0.7, 0.65));
    const envHitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const envHit = new THREE.Mesh(envHitGeo, envHitMat);
    envPivot.add(envHit);

    let stage = 0; // 0: sealed, 1: opened + card peeking, 2: card sliding out
    let openT = 0;
    let pullT = 0;
    let sealBreakT = 0;
    let completing = false;

    function triggerStage() {
      if (completing) return;

      if (stage === 0) {
        stage = 1;
        openT = 0;
        sealBreakT = 0;
        intactWaxGroup.visible = false;
        waxHalo.visible = false;
        waxLeftHalf.visible = true;
        waxRightHalf.visible = true;

        orbit.targetX = 0.04;
        orbit.targetY = 0.0;
        innerGlowLight.color.setHex(0xffe084);
        innerGlowLight.intensity = 2.6;

        spawnBurst(new THREE.Vector3(0, -0.1, 0.25), {
          count: 50,
          colors: [0xe0324c, 0xffe48e, 0xffffff, 0xff8a7a],
          speed: 2.9,
          upBias: 1.3,
        });
        onSfx?.('wax');
        onProgress?.(1, '¡Sello roto! Desliza hacia arriba o toca la tarjeta');
      } else if (stage === 1) {
        stage = 2;
        completing = true;
        pullT = 0;
        spawnBurst(new THREE.Vector3(0, 0.55, 0.4), {
          count: 72,
          colors: [0xffe796, 0xffffff, 0xffc64b, 0x86dbff],
          speed: 3.4,
          upBias: 1.8,
          life: 1.15,
        });
        onSfx?.('cardSlide');
        onProgress?.(2, '¡Tarjeta extraída!');
        scheduleTimer(() => onComplete?.(), 800);
      }
    }

    currentController = {
      orbitSensitivity: 0.0052,
      onResize: () => setCameraHome(),
      getInteractiveObjects: () => [envHit, cardFront, cardEdgeMesh, waxFace],
      onTap: () => triggerStage(),
      onSwipeUp: () => {
        if (stage === 1) triggerStage();
      },
      advance: triggerStage,
      update: (dt, t) => {
        envPivot.rotation.x = orbit.rotX;
        envPivot.rotation.y = orbit.rotY;
        envPivot.position.y = Math.sin(t * 1.7) * 0.06;

        if (stage === 0) {
          const p = (Math.sin(t * 3.8) + 1) * 0.5;
          waxHalo.scale.setScalar(1 + p * 0.28);
          haloMat.opacity = 0.78 - p * 0.55;
        }

        if (stage >= 1) {
          // Wax halves fly outward cracking apart
          sealBreakT += dt;
          const sp = clamp(sealBreakT / 0.72, 0, 1);
          const se = easeOutCubic(sp);
          waxLeftHalf.position.set(-0.08 - se * 1.4, -se * 1.2 + Math.sin(sp * Math.PI) * 0.55, se * 1.8);
          waxLeftHalf.rotation.set(se * 3.2, -se * 2.5, se * 3.8);
          waxRightHalf.position.set(0.08 + se * 1.45, -se * 1.15 + Math.sin(sp * Math.PI) * 0.62, se * 1.9);
          waxRightHalf.rotation.set(-se * 2.8, se * 2.9, -se * 3.5);
          if (sp >= 1) {
            waxLeftHalf.visible = false;
            waxRightHalf.visible = false;
          }

          // Top flap rotates smoothly open ~166 deg around hinge
          openT += dt;
          const fp = clamp(openT / 0.68, 0, 1);
          const fe = easeOutBack(fp);
          flapPivot.rotation.x = -fe * (Math.PI * 0.92);

          // Card stays tucked inside pocket behind front flaps while rising in Stage 1
          if (stage === 1) {
            const cp = easeOutBack(clamp((openT - 0.22) / 0.55, 0, 1));
            cardGroup.position.y = lerp(-0.06, 0.72, cp) + Math.sin(t * 3.2) * 0.032;
            cardGroup.position.z = 0.012;
            innerGlowLight.intensity = 2.0 + Math.sin(t * 3.2) * 0.6;
          }
        }

        if (stage === 2) {
          // Two-phase physical extraction: slide cleanly UP out of pocket, then glide forward!
          pullT += dt;
          const p = clamp(pullT / 0.76, 0, 1);
          const upPhase = easeOutCubic(clamp(p / 0.45, 0, 1));
          const fwdPhase = easeInOutCubic(clamp((p - 0.35) / 0.65, 0, 1));

          cardGroup.position.y = lerp(0.72, 1.92, upPhase) - fwdPhase * 1.58;
          cardGroup.position.z = lerp(0.012, 1.65, fwdPhase);
          cardGroup.rotation.x = lerp(0, -0.05, fwdPhase);
          cardGroup.scale.setScalar(lerp(1.0, 1.12, fwdPhase));

          // Gently tilt envelope back and down out of focus
          envPivot.position.y = lerp(0, -0.92, fwdPhase);
          envPivot.rotation.x = lerp(orbit.rotX, 0.38, fwdPhase);
          innerGlowLight.intensity = lerp(2.5, 4.8, fwdPhase);
        }
      },
    };

    onProgress?.(0, 'Toca el sello de lacre para abrir el sobre');
  }

  function advanceAction() {
    if (!currentController || disposed) return;
    currentController.advance?.();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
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

  // Initial sizing
  resize();

  return {
    showBox1,
    showBox2,
    showEnvelope,
    advanceAction,
    setActive,
    resize,
    dispose,
  };
}
