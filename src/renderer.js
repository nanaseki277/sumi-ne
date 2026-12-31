/**
 * 墨音 · SUMI-NE — Tactile Sumi-e & Kintsugi Canvas Renderer
 * Museum-grade procedural Washi & Urushi materials, variable-pressure calligraphy,
 * standing-wave 24k Kintsugi filaments, malachite wind ribbons, carved vermilion Hanko seals,
 * Fūrin spirit lanterns, and kinetic musical particle systems.
 */

const _SR = (() => {
  const WORLD_W = 1200;
  const WORLD_H = 750;
  const TAU = Math.PI * 2;
  const PITCH_KANJI = ['宮', '商', '角', '徵', '羽'];
  const SERIF_STACK = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Songti SC", "Iowan Old Style", Georgia, serif';
  const SANS_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  const PALETTES = {
    washi: {
      id: 'washi',
      bgCenter: '#F7F2E9',
      bgMid: '#F3EDE2',
      bgEdge: '#E6DCCB',
      fiberLight: 'rgba(255, 252, 245, 0.34)',
      fiberDark: 'rgba(168, 148, 118, 0.13)',
      speck: 'rgba(142, 122, 94, 0.15)',
      cloudA: 'rgba(42, 48, 54, 0.026)',
      cloudB: 'rgba(184, 142, 74, 0.032)',
      cloudC: 'rgba(54, 122, 107, 0.022)',
      frameLine: 'rgba(156, 126, 78, 0.24)',
      frameInner: 'rgba(45, 48, 52, 0.08)',
      frameCorner: 'rgba(186, 136, 54, 0.52)',
      ambientMote: 'rgba(176, 134, 62, 0.22)',

      inkCore: '#1D2024',
      inkMid: '#2D3238',
      inkBleed: 'rgba(29, 32, 36, 0.13)',
      inkBleedInner: 'rgba(29, 32, 36, 0.24)',
      inkDryHighlight: 'rgba(244, 239, 230, 0.28)',
      inkGhost: 'rgba(29, 32, 36, 0.18)',

      goldDeep: '#9E6E20',
      goldPrimary: '#C6923A',
      goldBright: '#ECC46A',
      goldSpecular: '#FFF4D2',
      goldGlow: 'rgba(198, 146, 58, 0.26)',
      goldPinBase: '#23201D',

      windWashOuter: 'rgba(54, 122, 107, 0.075)',
      windWashInner: 'rgba(54, 122, 107, 0.11)',
      windStreamA: 'rgba(54, 122, 107, 0.46)',
      windStreamB: 'rgba(82, 152, 136, 0.34)',
      windLeaf: '#367A6B',

      cinnabarDeep: '#96301B',
      cinnabar: '#C84B31',
      cinnabarBright: '#E06348',
      cinnabarRelief: '#F4EFE6',
      cinnabarGlow: 'rgba(200, 75, 49, 0.22)',

      stoneShadow: 'rgba(28, 30, 34, 0.13)',
      stoneLight: '#5C6064',
      stoneMid: '#3F4347',
      stoneDark: '#272A2E',
      stoneContour: '#1B1E21',
      stoneTexture: 'rgba(244, 239, 230, 0.14)',

      portalPool: 'rgba(46, 68, 84, 0.13)',
      portalPoolCore: 'rgba(198, 146, 58, 0.16)',
      portalRipple: 'rgba(74, 104, 122, 0.30)',
      portalMoonA: '#C6923A',
      portalMoonB: '#6E8799',
      portalArc: 'rgba(186, 138, 56, 0.36)',

      vortexWash: 'rgba(44, 72, 74, 0.085)',
      vortexStroke: 'rgba(34, 48, 52, 0.34)',
      vortexAccent: 'rgba(54, 122, 107, 0.40)',

      emitterBody: '#46423B',
      emitterBamboo: '#7A6E52',
      emitterBrass: '#B88938',
      emitterTrack: 'rgba(29, 32, 36, 0.14)',
      emitterShadow: 'rgba(29, 32, 36, 0.14)',

      lanternCap: '#3A352F',
      lanternTrack: 'rgba(29, 32, 36, 0.13)',
      lanternUnlitCore: '#EFE5D4',
      lanternUnlitEdge: '#D8CBB6',
      lanternRib: 'rgba(84, 68, 48, 0.22)',
      lanternCord: '#B6442C',
      lanternSlip: '#FAF5EC',

      badgeBg: 'rgba(249, 245, 237, 0.94)',
      badgeBorder: 'rgba(180, 138, 66, 0.55)',
      badgeText: '#1D2024',
      badgeSub: '#6E6558',
      badgeInvalidBg: 'rgba(252, 240, 236, 0.95)',
      badgeInvalidBorder: 'rgba(200, 75, 49, 0.78)',
      badgeInvalidText: '#B33920',

      kanjiShadow: 'rgba(244, 239, 230, 0.85)',
      oscLine: '#1D2024',
      oscGlow: 'rgba(198, 146, 58, 0.32)',
      oscIdle: 'rgba(29, 32, 36, 0.28)'
    },

    urushi: {
      id: 'urushi',
      bgCenter: '#181E25',
      bgMid: '#13171C',
      bgEdge: '#0B0E12',
      fiberLight: 'rgba(234, 185, 92, 0.08)',
      fiberDark: 'rgba(255, 255, 255, 0.03)',
      speck: 'rgba(234, 185, 92, 0.22)',
      cloudA: 'rgba(234, 185, 92, 0.025)',
      cloudB: 'rgba(79, 163, 143, 0.026)',
      cloudC: 'rgba(234, 226, 211, 0.018)',
      frameLine: 'rgba(234, 185, 92, 0.20)',
      frameInner: 'rgba(234, 226, 211, 0.06)',
      frameCorner: 'rgba(234, 185, 92, 0.56)',
      ambientMote: 'rgba(234, 185, 92, 0.26)',

      inkCore: '#EAE2D3',
      inkMid: '#CFC4B0',
      inkBleed: 'rgba(234, 226, 211, 0.11)',
      inkBleedInner: 'rgba(234, 226, 211, 0.20)',
      inkDryHighlight: 'rgba(19, 23, 28, 0.34)',
      inkGhost: 'rgba(234, 226, 211, 0.20)',

      goldDeep: '#A87522',
      goldPrimary: '#EAB95C',
      goldBright: '#F9DA8B',
      goldSpecular: '#FFF9E2',
      goldGlow: 'rgba(234, 185, 92, 0.30)',
      goldPinBase: '#0D1014',

      windWashOuter: 'rgba(79, 163, 143, 0.085)',
      windWashInner: 'rgba(79, 163, 143, 0.13)',
      windStreamA: 'rgba(104, 196, 174, 0.52)',
      windStreamB: 'rgba(79, 163, 143, 0.36)',
      windLeaf: '#68C4AE',

      cinnabarDeep: '#96321D',
      cinnabar: '#DC5A3C',
      cinnabarBright: '#F27D61',
      cinnabarRelief: '#F5EDE0',
      cinnabarGlow: 'rgba(220, 90, 60, 0.28)',

      stoneShadow: 'rgba(0, 0, 0, 0.42)',
      stoneLight: '#363F4A',
      stoneMid: '#262D36',
      stoneDark: '#1A1F26',
      stoneContour: '#68727E',
      stoneTexture: 'rgba(234, 226, 211, 0.10)',

      portalPool: 'rgba(79, 163, 143, 0.11)',
      portalPoolCore: 'rgba(234, 185, 92, 0.18)',
      portalRipple: 'rgba(214, 226, 232, 0.28)',
      portalMoonA: '#EAB95C',
      portalMoonB: '#C7D6DF',
      portalArc: 'rgba(234, 185, 92, 0.36)',

      vortexWash: 'rgba(79, 163, 143, 0.09)',
      vortexStroke: 'rgba(224, 218, 204, 0.28)',
      vortexAccent: 'rgba(79, 163, 143, 0.44)',

      emitterBody: '#282E36',
      emitterBamboo: '#8C7D5B',
      emitterBrass: '#E0AE52',
      emitterTrack: 'rgba(234, 226, 211, 0.14)',
      emitterShadow: 'rgba(0, 0, 0, 0.40)',

      lanternCap: '#2B2620',
      lanternTrack: 'rgba(234, 226, 211, 0.14)',
      lanternUnlitCore: '#2A2723',
      lanternUnlitEdge: '#1E1C1A',
      lanternRib: 'rgba(234, 185, 92, 0.22)',
      lanternCord: '#DC5A3C',
      lanternSlip: '#EAE0CF',

      badgeBg: 'rgba(24, 29, 36, 0.94)',
      badgeBorder: 'rgba(234, 185, 92, 0.55)',
      badgeText: '#F0E8DA',
      badgeSub: '#B0A696',
      badgeInvalidBg: 'rgba(44, 22, 20, 0.95)',
      badgeInvalidBorder: 'rgba(220, 90, 60, 0.82)',
      badgeInvalidText: '#F5846A',

      kanjiShadow: 'rgba(14, 17, 22, 0.85)',
      oscLine: '#EAE2D3',
      oscGlow: 'rgba(234, 185, 92, 0.36)',
      oscIdle: 'rgba(234, 226, 211, 0.28)'
    }
  };

  const PEARL_THEMES = {
    gold: {
      core: '#FFFDF5',
      mid: '#ECC064',
      rim: '#9E6918',
      halo: 'rgba(234, 185, 92, 0.34)',
      trailR: 224,
      trailG: 172,
      trailB: 76
    },
    jade: {
      core: '#F2FCF9',
      mid: '#52AD97',
      rim: '#20574A',
      halo: 'rgba(79, 163, 143, 0.34)',
      trailR: 74,
      trailG: 162,
      trailB: 142
    },
    cinnabar: {
      core: '#FFF4EE',
      mid: '#E26649',
      rim: '#8F2B16',
      halo: 'rgba(216, 84, 56, 0.34)',
      trailR: 214,
      trailG: 86,
      trailB: 58
    }
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hash01(seed) {
    const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  function pitchToKanji(pitchNorm, fallbackGlyph) {
    if (fallbackGlyph && typeof fallbackGlyph === 'string') return fallbackGlyph;
    const p = clamp(Number.isFinite(pitchNorm) ? pitchNorm : 0.5, 0, 1);
    const idx = Math.round(p * 14) % 5;
    return PITCH_KANJI[idx] || '宮';
  }

  function normalizeAngle(a) {
    if (!Number.isFinite(a)) return Math.PI * 0.5;
    if (Math.abs(a) > TAU + 0.25) {
      return (a * Math.PI) / 180;
    }
    return a;
  }

  function createOffscreen(w, h) {
    if (typeof document !== 'undefined' && document.createElement) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w));
      c.height = Math.max(1, Math.round(h));
      return c;
    }
    if (typeof OffscreenCanvas !== 'undefined') {
      return new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    }
    return null;
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function polylineArcLength(pts) {
    if (!Array.isArray(pts) || pts.length < 2) return 0;
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return total;
  }

  function samplePolyline(pts, targetSpacing = 7) {
    if (!Array.isArray(pts) || pts.length === 0) return [];
    if (pts.length === 1) return [{ x: pts[0].x, y: pts[0].y, u: 0, nx: 0, ny: -1, tx: 1, ty: 0 }];

    const cum = [0];
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      cum.push(cum[i - 1] + d);
    }
    const total = cum[cum.length - 1];
    if (total < 0.5) {
      return [{ x: pts[0].x, y: pts[0].y, u: 0, nx: 0, ny: -1, tx: 1, ty: 0 }];
    }

    const steps = clamp(Math.ceil(total / targetSpacing), 4, 96);
    const out = [];
    let seg = 0;
    for (let s = 0; s <= steps; s++) {
      const dist = (s / steps) * total;
      while (seg < cum.length - 2 && cum[seg + 1] < dist) {
        seg++;
      }
      const segLen = Math.max(1e-5, cum[seg + 1] - cum[seg]);
      const localT = clamp((dist - cum[seg]) / segLen, 0, 1);
      const p0 = pts[seg];
      const p1 = pts[seg + 1];
      out.push({
        x: lerp(p0.x, p1.x, localT),
        y: lerp(p0.y, p1.y, localT),
        u: s / steps,
        tx: 1,
        ty: 0,
        nx: 0,
        ny: -1
      });
    }

    for (let i = 0; i < out.length; i++) {
      const prev = out[Math.max(0, i - 1)];
      const next = out[Math.min(out.length - 1, i + 1)];
      let dx = next.x - prev.x;
      let dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      out[i].tx = dx;
      out[i].ty = dy;
      out[i].nx = -dy;
      out[i].ny = dx;
    }

    return out;
  }

  return {
    WORLD_W,
    WORLD_H,
    TAU,
    SERIF_STACK,
    SANS_STACK,
    PALETTES,
    PEARL_THEMES,
    clamp,
    lerp,
    hash01,
    pitchToKanji,
    normalizeAngle,
    createOffscreen,
    roundedRectPath,
    polylineArcLength,
    samplePolyline
  };
})();

export class SumiRenderer {
  constructor(canvas) {
    this.canvas = canvas || null;
    this.ctx = this.canvas && this.canvas.getContext
      ? (this.canvas.getContext('2d', { alpha: false }) || this.canvas.getContext('2d'))
      : null;

    this.theme = 'washi';
    this.dpr = 1;
    this.cssWidth = _SR.WORLD_W;
    this.cssHeight = _SR.WORLD_H;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    this.particles = [];
    this.ripples = [];
    this.glyphs = [];

    this._ambientMotes = [];
    for (let i = 0; i < 18; i++) {
      this._ambientMotes.push({
        x: _SR.hash01(i * 3.1 + 1) * _SR.WORLD_W,
        y: _SR.hash01(i * 7.7 + 2) * _SR.WORLD_H,
        r: 0.9 + _SR.hash01(i * 5.3 + 3) * 1.9,
        vx: (_SR.hash01(i * 11.1 + 4) - 0.5) * 9,
        vy: -3 - _SR.hash01(i * 13.7 + 5) * 7,
        phase: _SR.hash01(i * 17.9 + 6) * _SR.TAU
      });
    }

    this._grainTiles = { washi: null, urushi: null };
    this._backdropCache = null;
    this._backdropDirty = true;

    this._lastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this._ambientClock = 0;

    this._initGrainTiles();
    this.resize();
  }

  setTheme(theme) {
    const next = theme === 'urushi' ? 'urushi' : 'washi';
    if (this.theme !== next) {
      this.theme = next;
      this._backdropDirty = true;
    }
  }

  getTheme() {
    return this.theme;
  }

  resize() {
    let cssW = _SR.WORLD_W;
    let cssH = _SR.WORLD_H;

    if (this.canvas) {
      const rect = this.canvas.getBoundingClientRect ? this.canvas.getBoundingClientRect() : null;
      if (rect && rect.width > 0 && rect.height > 0) {
        cssW = rect.width;
        cssH = rect.height;
      } else if (
        this.canvas.parentElement &&
        this.canvas.parentElement.clientWidth > 0 &&
        this.canvas.parentElement.clientHeight > 0
      ) {
        cssW = this.canvas.parentElement.clientWidth;
        cssH = this.canvas.parentElement.clientHeight;
      } else if (typeof window !== 'undefined' && window.innerWidth > 0 && window.innerHeight > 0) {
        cssW = window.innerWidth;
        cssH = window.innerHeight;
      } else if (this.canvas.width > 0 && this.canvas.height > 0) {
        cssW = this.canvas.width;
        cssH = this.canvas.height;
      }
    }

    const rawDpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    this.dpr = _SR.clamp(rawDpr, 1, 2);
    this.cssWidth = Math.max(1, cssW);
    this.cssHeight = Math.max(1, cssH);

    if (this.canvas) {
      const targetW = Math.max(1, Math.round(this.cssWidth * this.dpr));
      const targetH = Math.max(1, Math.round(this.cssHeight * this.dpr));
      if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
        this.canvas.width = targetW;
        this.canvas.height = targetH;
      }
    }

    // Harmonious margin so the 1200x750 world sits cleanly inside floating HUD bars
    // while maintaining full-bleed handmade paper/lacquer texture edge-to-edge.
    const padX = Math.min(20, this.cssWidth * 0.018);
    const padTop = Math.min(52, this.cssHeight * 0.065);
    const padBottom = Math.min(60, this.cssHeight * 0.075);

    const availW = Math.max(32, this.cssWidth - padX * 2);
    const availH = Math.max(32, this.cssHeight - padTop - padBottom);

    this.scale = Math.min(availW / _SR.WORLD_W, availH / _SR.WORLD_H);
    const fittedW = _SR.WORLD_W * this.scale;
    const fittedH = _SR.WORLD_H * this.scale;

    this.offsetX = (this.cssWidth - fittedW) * 0.5;
    this.offsetY = padTop + (availH - fittedH) * 0.5;
    this._backdropDirty = true;
  }

  screenToWorld(clientX, clientY) {
    let rectLeft = 0;
    let rectTop = 0;
    if (this.canvas && this.canvas.getBoundingClientRect) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        if (
          Math.abs(rect.width - this.cssWidth) > 1.5 ||
          Math.abs(rect.height - this.cssHeight) > 1.5
        ) {
          this.resize();
        }
        rectLeft = rect.left;
        rectTop = rect.top;
      }
    }

    const s = this.scale || 1;
    const lx = (Number(clientX) || 0) - rectLeft;
    const ly = (Number(clientY) || 0) - rectTop;
    const wx = (lx - this.offsetX) / s;
    const wy = (ly - this.offsetY) / s;
    const eps = 1e-5;
    const inside =
      wx >= -eps &&
      wx <= _SR.WORLD_W + eps &&
      wy >= -eps &&
      wy <= _SR.WORLD_H + eps;

    return { x: wx, y: wy, inside };
  }

  worldToScreen(wx, wy) {
    let rectLeft = 0;
    let rectTop = 0;
    if (this.canvas && this.canvas.getBoundingClientRect) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect) {
        rectLeft = rect.left;
        rectTop = rect.top;
      }
    }
    return {
      x: rectLeft + this.offsetX + (Number(wx) || 0) * this.scale,
      y: rectTop + this.offsetY + (Number(wy) || 0) * this.scale
    };
  }

  _initGrainTiles() {
    this._grainTiles.washi = this._buildGrainTile('washi');
    this._grainTiles.urushi = this._buildGrainTile('urushi');
  }

  _buildGrainTile(themeKey) {
    const size = 320;
    const tile = _SR.createOffscreen(size, size);
    if (!tile) return null;
    const g = tile.getContext('2d');
    if (!g) return null;

    const pal = _SR.PALETTES[themeKey];
    g.clearRect(0, 0, size, size);

    if (themeKey === 'washi') {
      // Subtle laid-screen sugeta bamboo mould lines (organic handmade paper tooth)
      g.fillStyle = 'rgba(155, 136, 106, 0.022)';
      for (let y = 0; y < size; y += 4) {
        g.fillRect(0, y, size, 1);
      }

      // Curved Kōzo mulberry fibers wrapped seamlessly across tile boundaries
      const drawFiber = (x, y, len, ang, curve, strokeStyle, lw) => {
        const ex = x + Math.cos(ang) * len;
        const ey = y + Math.sin(ang) * len;
        const cx = (x + ex) * 0.5 + Math.cos(ang + 1.57) * curve;
        const cy = (y + ey) * 0.5 + Math.sin(ang + 1.57) * curve;
        for (let ox = -size; ox <= size; ox += size) {
          for (let oy = -size; oy <= size; oy += size) {
            if (
              x + ox < -40 || x + ox > size + 40 ||
              y + oy < -40 || y + oy > size + 40
            ) continue;
            g.beginPath();
            g.moveTo(x + ox, y + oy);
            g.quadraticCurveTo(cx + ox, cy + oy, ex + ox, ey + oy);
            g.strokeStyle = strokeStyle;
            g.lineWidth = lw;
            g.lineCap = 'round';
            g.stroke();
          }
        }
      };

      for (let i = 0; i < 185; i++) {
        const x = _SR.hash01(i * 4.17 + 1.1) * size;
        const y = _SR.hash01(i * 7.31 + 2.3) * size;
        const len = 8 + _SR.hash01(i * 9.53 + 3.7) * 22;
        const ang = _SR.hash01(i * 11.9 + 4.9) * _SR.TAU;
        const curve = (_SR.hash01(i * 14.3 + 6.1) - 0.5) * 9;
        const isLight = i % 2 === 0;
        const lw = 0.45 + _SR.hash01(i * 17.7 + 8.2) * 0.65;
        drawFiber(x, y, len, ang, curve, isLight ? pal.fiberLight : pal.fiberDark, lw);
      }

      // Natural organic bark flecks
      for (let i = 0; i < 110; i++) {
        const x = _SR.hash01(i * 19.3 + 10.4) * size;
        const y = _SR.hash01(i * 23.7 + 12.8) * size;
        const r = 0.45 + _SR.hash01(i * 29.1 + 14.2) * 0.95;
        g.beginPath();
        g.arc(x, y, r, 0, _SR.TAU);
        g.fillStyle = pal.speck;
        g.fill();
      }
    } else {
      // Kuro-Urushi lacquer with authentic Maki-e / Nashiji dusted 24k gold & silver-ivory powder
      for (let i = 0; i < 210; i++) {
        const x = _SR.hash01(i * 5.71 + 1.9) * size;
        const y = _SR.hash01(i * 8.93 + 3.4) * size;
        const r = 0.35 + _SR.hash01(i * 12.3 + 5.1) * 1.15;
        const alpha = 0.05 + _SR.hash01(i * 15.7 + 7.6) * 0.21;
        const isSilver = i % 5 === 0;
        g.fillStyle = isSilver
          ? `rgba(234, 226, 211, ${(alpha * 0.65).toFixed(3)})`
          : `rgba(234, 185, 92, ${alpha.toFixed(3)})`;
        g.beginPath();
        if (r > 1.0) {
          // Tiny faceted gold-leaf flake polygon
          const a = _SR.hash01(i * 21.1 + 9.2) * _SR.TAU;
          g.moveTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3);
          g.lineTo(x + Math.cos(a + 1.7) * r * 0.85, y + Math.sin(a + 1.7) * r * 0.85);
          g.lineTo(x + Math.cos(a + 3.3) * r * 1.2, y + Math.sin(a + 3.3) * r * 1.2);
          g.lineTo(x + Math.cos(a + 4.9) * r * 0.8, y + Math.sin(a + 4.9) * r * 0.8);
          g.closePath();
        } else {
          g.arc(x, y, r, 0, _SR.TAU);
        }
        g.fill();
      }

      // Subtle lacquer brush polish grain
      g.strokeStyle = 'rgba(255, 248, 230, 0.014)';
      g.lineWidth = 0.7;
      for (let i = 0; i < 40; i++) {
        const y = _SR.hash01(i * 9.1 + 4.4) * size;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(size, y + (_SR.hash01(i * 3.7) - 0.5) * 4);
        g.stroke();
      }
    }

    return tile;
  }

  _ensureBackdrop() {
    if (!this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w <= 0 || h <= 0) return;

    if (
      !this._backdropDirty &&
      this._backdropCache &&
      this._backdropCache.width === w &&
      this._backdropCache.height === h
    ) {
      return;
    }

    if (!this._backdropCache) {
      this._backdropCache = _SR.createOffscreen(w, h);
    } else if (this._backdropCache.width !== w || this._backdropCache.height !== h) {
      this._backdropCache.width = w;
      this._backdropCache.height = h;
    }

    if (!this._backdropCache) return;
    const bctx = this._backdropCache.getContext('2d');
    if (!bctx) return;

    const pal = _SR.PALETTES[this.theme];
    bctx.save();
    bctx.setTransform(1, 0, 0, 1, 0, 0);

    // 1. Full-bleed radial mineral wash / lacquer depth vignette
    const cx = w * 0.5;
    const cy = h * 0.48;
    const maxR = Math.hypot(w, h) * 0.62;
    const bgGrad = bctx.createRadialGradient(cx, cy, maxR * 0.08, cx, cy, maxR);
    bgGrad.addColorStop(0, pal.bgCenter);
    bgGrad.addColorStop(0.62, pal.bgMid);
    bgGrad.addColorStop(1, pal.bgEdge);
    bctx.fillStyle = bgGrad;
    bctx.fillRect(0, 0, w, h);

    // 2. Soft Bokashi ambient ink-wash clouds
    const clouds = [
      { x: w * 0.22, y: h * 0.28, r: Math.max(w, h) * 0.36, color: pal.cloudA },
      { x: w * 0.78, y: h * 0.72, r: Math.max(w, h) * 0.40, color: pal.cloudB },
      { x: w * 0.65, y: h * 0.22, r: Math.max(w, h) * 0.30, color: pal.cloudC }
    ];
    for (const cl of clouds) {
      const cg = bctx.createRadialGradient(cl.x, cl.y, 0, cl.x, cl.y, cl.r);
      cg.addColorStop(0, cl.color);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      bctx.fillStyle = cg;
      bctx.fillRect(0, 0, w, h);
    }

    // 3. Tileable handmade paper fiber / maki-e gold-dust overlay
    const tile = this._grainTiles[this.theme];
    if (tile) {
      bctx.save();
      bctx.scale(this.dpr, this.dpr);
      const pat = bctx.createPattern(tile, 'repeat');
      if (pat) {
        bctx.fillStyle = pat;
        bctx.fillRect(0, 0, this.cssWidth, this.cssHeight);
      }
      bctx.restore();
    }

    // 4. Mounted Shikishi / Kakejiku scroll hairline border around logical 1200x750 stage
    bctx.save();
    bctx.scale(this.dpr, this.dpr);
    bctx.translate(this.offsetX, this.offsetY);
    bctx.scale(this.scale, this.scale);

    bctx.strokeStyle = pal.frameLine;
    bctx.lineWidth = 1.1;
    bctx.strokeRect(0, 0, _SR.WORLD_W, _SR.WORLD_H);

    bctx.strokeStyle = pal.frameInner;
    bctx.lineWidth = 0.8;
    bctx.strokeRect(6, 6, _SR.WORLD_W - 12, _SR.WORLD_H - 12);

    // Traditional Kintsugi gold mounting corner brackets
    const cLen = 18;
    bctx.strokeStyle = pal.frameCorner;
    bctx.lineWidth = 1.8;
    bctx.lineCap = 'square';
    const corners = [
      [0, cLen, 0, 0, cLen, 0],
      [_SR.WORLD_W - cLen, 0, _SR.WORLD_W, 0, _SR.WORLD_W, cLen],
      [0, _SR.WORLD_H - cLen, 0, _SR.WORLD_H, cLen, _SR.WORLD_H],
      [_SR.WORLD_W - cLen, _SR.WORLD_H, _SR.WORLD_W, _SR.WORLD_H, _SR.WORLD_W, _SR.WORLD_H - cLen]
    ];
    for (const c of corners) {
      bctx.beginPath();
      bctx.moveTo(c[0], c[1]);
      bctx.lineTo(c[2], c[3]);
      bctx.lineTo(c[4], c[5]);
      bctx.stroke();
    }

    bctx.restore();
    bctx.restore();
    this._backdropDirty = false;
  }

  ingestEvents(events) {
    if (!Array.isArray(events) || events.length === 0) return;
    const pal = _SR.PALETTES[this.theme];

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (!ev || !ev.type) continue;

      const x = Number.isFinite(ev.x) ? ev.x : _SR.WORLD_W * 0.5;
      const y = Number.isFinite(ev.y) ? ev.y : _SR.WORLD_H * 0.5;
      const vx = Number.isFinite(ev.vx) ? ev.vx : 0;
      const vy = Number.isFinite(ev.vy) ? ev.vy : -60;
      const vel = _SR.clamp(Number.isFinite(ev.velocity) ? ev.velocity : 0.75, 0.15, 1.25);

      switch (ev.type) {
        case 'hit_bamboo': {
          const count = Math.round(6 + vel * 6);
          const baseAng = Math.atan2(vy, vx);
          for (let k = 0; k < count; k++) {
            const spread = (Math.random() - 0.5) * 2.0;
            const spd = (55 + Math.random() * 135) * vel;
            this._pushParticle({
              kind: 'ink_drop',
              x,
              y,
              vx: Math.cos(baseAng + spread) * spd * 0.55 + (Math.random() - 0.5) * 50,
              vy: Math.sin(baseAng + spread) * spd * 0.55 - 25 - Math.random() * 45,
              gravity: 230,
              drag: 0.96,
              size: 2.0 + Math.random() * 3.0,
              color: pal.inkCore,
              life: 0,
              maxLife: 0.42 + Math.random() * 0.30
            });
          }
          this._pushRipple({
            x,
            y,
            r0: 5,
            r1: 28 + vel * 18,
            lw: 1.8,
            color: pal.inkCore,
            alpha: 0.38,
            life: 0,
            maxLife: 0.46
          });
          this._pushGlyph({
            text: _SR.pitchToKanji(ev.pitchNorm, ev.pitchGlyph),
            x,
            y: y - 10,
            color: pal.inkCore,
            life: 0,
            maxLife: 1.05
          });
          break;
        }

        case 'hit_koto': {
          const count = Math.round(9 + vel * 8);
          for (let k = 0; k < count; k++) {
            const ang = Math.random() * _SR.TAU;
            const spd = (45 + Math.random() * 145) * vel;
            this._pushParticle({
              kind: 'gold_leaf',
              x,
              y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 35,
              gravity: 95,
              drag: 0.95,
              size: 2.6 + Math.random() * 2.8,
              spin: Math.random() * _SR.TAU,
              spinVel: (Math.random() - 0.5) * 14,
              rot: Math.random() * _SR.TAU,
              color: k % 3 === 0 ? pal.goldSpecular : pal.goldBright,
              life: 0,
              maxLife: 0.58 + Math.random() * 0.42
            });
          }
          this._pushRipple({
            x,
            y,
            r0: 4,
            r1: 36 + vel * 22,
            lw: 2.0,
            color: pal.goldPrimary,
            alpha: 0.55,
            life: 0,
            maxLife: 0.55
          });
          this._pushGlyph({
            text: _SR.pitchToKanji(ev.pitchNorm, ev.pitchGlyph),
            x,
            y: y - 12,
            color: pal.goldPrimary,
            life: 0,
            maxLife: 1.15
          });
          break;
        }

        case 'enter_wind':
        case 'sustain_wind': {
          const isEnter = ev.type === 'enter_wind';
          const count = isEnter ? 5 : 2;
          const flowAng = Math.hypot(vx, vy) > 5 ? Math.atan2(vy, vx) : 0;
          for (let k = 0; k < count; k++) {
            const spd = 45 + Math.random() * 80;
            this._pushParticle({
              kind: 'bamboo_leaf',
              x: x + (Math.random() - 0.5) * 18,
              y: y + (Math.random() - 0.5) * 18,
              vx: Math.cos(flowAng + (Math.random() - 0.5) * 0.6) * spd,
              vy: Math.sin(flowAng + (Math.random() - 0.5) * 0.6) * spd - 10,
              gravity: -12,
              drag: 0.97,
              size: 4.2 + Math.random() * 2.6,
              rot: flowAng + (Math.random() - 0.5) * 0.5,
              spinVel: (Math.random() - 0.5) * 3.5,
              color: pal.windLeaf,
              life: 0,
              maxLife: 0.62 + Math.random() * 0.36
            });
          }
          if (isEnter) {
            this._pushRipple({
              x,
              y,
              r0: 6,
              r1: 28,
              lw: 1.5,
              color: pal.windLeaf,
              alpha: 0.34,
              life: 0,
              maxLife: 0.45
            });
          }
          break;
        }

        case 'hit_bell': {
          // Double expanding vermilion seal shockwave rings
          this._pushRipple({
            x,
            y,
            r0: 18,
            r1: 76 + vel * 22,
            lw: 2.6,
            color: pal.cinnabar,
            alpha: 0.64,
            life: 0,
            maxLife: 0.62
          });
          this._pushRipple({
            x,
            y,
            r0: 12,
            r1: 52 + vel * 16,
            lw: 1.5,
            color: pal.goldPrimary,
            alpha: 0.48,
            life: -0.06,
            maxLife: 0.58
          });

          const count = Math.round(11 + vel * 7);
          for (let k = 0; k < count; k++) {
            const ang = (k / count) * _SR.TAU + (Math.random() - 0.5) * 0.35;
            const spd = 75 + Math.random() * 140;
            this._pushParticle({
              kind: 'cinnabar_spark',
              x: x + Math.cos(ang) * 14,
              y: y + Math.sin(ang) * 14,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              gravity: 65,
              drag: 0.94,
              size: 2.4 + Math.random() * 2.2,
              color: k % 4 === 0 ? pal.goldBright : pal.cinnabarBright,
              life: 0,
              maxLife: 0.46 + Math.random() * 0.28
            });
          }
          this._pushGlyph({
            text: _SR.pitchToKanji(ev.pitchNorm, ev.pitchGlyph),
            x,
            y: y - 18,
            color: pal.cinnabar,
            life: 0,
            maxLife: 1.15
          });
          break;
        }

        case 'hit_taiko': {
          // Deep sumi-ink & warm ember shockwave rings
          this._pushRipple({
            x,
            y,
            r0: 22,
            r1: 98 + vel * 30,
            lw: 3.4,
            color: pal.inkCore,
            alpha: 0.56,
            life: 0,
            maxLife: 0.68
          });
          this._pushRipple({
            x,
            y,
            r0: 14,
            r1: 68 + vel * 20,
            lw: 1.8,
            color: '#C96D2E',
            alpha: 0.52,
            life: -0.04,
            maxLife: 0.56
          });
          const count = Math.round(12 + vel * 8);
          for (let k = 0; k < count; k++) {
            const ang = (k / count) * _SR.TAU + (Math.random() - 0.5) * 0.3;
            const spd = 85 + Math.random() * 155;
            this._pushParticle({
              kind: 'ink_drop',
              x: x + Math.cos(ang) * 16,
              y: y + Math.sin(ang) * 16,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              gravity: 90,
              drag: 0.93,
              size: 2.8 + Math.random() * 2.6,
              color: k % 3 === 0 ? '#D97B3A' : pal.inkCore,
              life: 0,
              maxLife: 0.48 + Math.random() * 0.25
            });
          }
          this._pushGlyph({
            text: _SR.pitchToKanji(ev.pitchNorm, ev.pitchGlyph),
            x,
            y: y - 20,
            color: '#C96D2E',
            life: 0,
            maxLife: 1.15
          });
          break;
        }

        case 'hit_biwa': {
          // Warm sandalwood/amber silk sparks & standing-wave ripple
          const amber = this.theme === 'urushi' ? '#E49B5E' : '#A65628';
          for (let k = 0; k < Math.round(8 + vel * 6); k++) {
            const ang = Math.random() * _SR.TAU;
            const spd = (40 + Math.random() * 125) * vel;
            this._pushParticle({
              kind: 'gold_leaf',
              x,
              y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 24,
              gravity: 85,
              drag: 0.95,
              size: 2.3 + Math.random() * 2.2,
              spin: Math.random() * _SR.TAU,
              spinVel: (Math.random() - 0.5) * 11,
              rot: Math.random() * _SR.TAU,
              color: k % 3 === 0 ? pal.goldBright : amber,
              life: 0,
              maxLife: 0.54 + Math.random() * 0.36
            });
          }
          this._pushRipple({
            x,
            y,
            r0: 5,
            r1: 38 + vel * 20,
            lw: 2.0,
            color: amber,
            alpha: 0.54,
            life: 0,
            maxLife: 0.54
          });
          this._pushGlyph({
            text: _SR.pitchToKanji(ev.pitchNorm, ev.pitchGlyph),
            x,
            y: y - 14,
            color: amber,
            life: 0,
            maxLife: 1.15
          });
          break;
        }

        case 'hit_chime': {
          // Sparkling celadon-ice crystal motes & delicate expanding chime ring
          const ice = this.theme === 'urushi' ? '#8BD2EC' : '#4C89A6';
          this._pushRipple({
            x,
            y,
            r0: 4,
            r1: 44 + vel * 18,
            lw: 1.6,
            color: ice,
            alpha: 0.58,
            life: 0,
            maxLife: 0.62
          });
          for (let k = 0; k < Math.round(7 + vel * 5); k++) {
            const ang = Math.random() * _SR.TAU;
            const spd = 35 + Math.random() * 95;
            this._pushParticle({
              kind: 'gold_leaf',
              x,
              y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 30,
              gravity: -18,
              drag: 0.96,
              size: 2.0 + Math.random() * 2.0,
              spin: Math.random() * _SR.TAU,
              spinVel: (Math.random() - 0.5) * 16,
              rot: Math.random() * _SR.TAU,
              color: k % 2 === 0 ? '#E6F7FF' : ice,
              life: 0,
              maxLife: 0.6 + Math.random() * 0.35
            });
          }
          this._pushGlyph({
            text: _SR.pitchToKanji(ev.pitchNorm, ev.pitchGlyph),
            x,
            y: y - 14,
            color: ice,
            life: 0,
            maxLife: 1.15
          });
          break;
        }

        case 'hit_lantern':
        case 'lantern_lit': {
          const isLit = ev.type === 'lantern_lit';
          const count = isLit ? 22 : 8;
          for (let k = 0; k < count; k++) {
            const ang = (k / count) * _SR.TAU + (Math.random() - 0.5) * 0.4;
            const spd = isLit ? 55 + Math.random() * 130 : 35 + Math.random() * 75;
            this._pushParticle({
              kind: k % 3 === 0 && isLit ? 'gold_leaf' : 'petal',
              x,
              y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - (isLit ? 28 : 14),
              gravity: -18,
              drag: 0.96,
              size: isLit ? 4.2 + Math.random() * 3.0 : 3.2 + Math.random() * 2.2,
              rot: ang,
              spin: Math.random() * _SR.TAU,
              spinVel: (Math.random() - 0.5) * 5,
              color: k % 2 === 0 ? pal.goldBright : pal.goldSpecular,
              life: 0,
              maxLife: isLit ? 0.95 + Math.random() * 0.55 : 0.58 + Math.random() * 0.28
            });
          }
          this._pushRipple({
            x,
            y,
            r0: 24,
            r1: isLit ? 105 : 64,
            lw: isLit ? 2.8 : 1.8,
            color: pal.goldBright,
            alpha: isLit ? 0.72 : 0.46,
            life: 0,
            maxLife: isLit ? 0.85 : 0.52
          });
          if (isLit) {
            this._pushRipple({
              x,
              y,
              r0: 18,
              r1: 74,
              lw: 1.6,
              color: pal.cinnabarBright,
              alpha: 0.44,
              life: -0.09,
              maxLife: 0.78
            });
          }
          break;
        }

        case 'hit_stone': {
          for (let k = 0; k < 9; k++) {
            const ang = Math.random() * _SR.TAU;
            const spd = 18 + Math.random() * 52;
            this._pushParticle({
              kind: 'dust',
              x,
              y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 12,
              gravity: -14,
              drag: 0.93,
              size: 4.5 + Math.random() * 5.5,
              color: pal.stoneMid,
              life: 0,
              maxLife: 0.48 + Math.random() * 0.30
            });
          }
          break;
        }

        case 'portal_warp': {
          const emitMoonRipples = (px, py) => {
            for (let ring = 0; ring < 3; ring++) {
              this._pushRipple({
                x: px,
                y: py,
                r0: 6 + ring * 4,
                r1: 42 + ring * 13,
                lw: 1.8 - ring * 0.35,
                color: ring === 1 ? pal.goldBright : pal.portalMoonB,
                alpha: 0.56 - ring * 0.11,
                life: -ring * 0.07,
                maxLife: 0.65
              });
            }
          };
          emitMoonRipples(x, y);
          if (
            Number.isFinite(ev.entryX) &&
            Number.isFinite(ev.entryY) &&
            Math.hypot(ev.entryX - x, ev.entryY - y) > 1
          ) {
            emitMoonRipples(ev.entryX, ev.entryY);
          }
          if (
            Number.isFinite(ev.exitX) &&
            Number.isFinite(ev.exitY) &&
            Math.hypot(ev.exitX - x, ev.exitY - y) > 1
          ) {
            emitMoonRipples(ev.exitX, ev.exitY);
          } else if (
            Number.isFinite(ev.toX) &&
            Number.isFinite(ev.toY) &&
            Math.hypot(ev.toX - x, ev.toY - y) > 1
          ) {
            emitMoonRipples(ev.toX, ev.toY);
          }
          break;
        }

        case 'spawn': {
          if (Number.isFinite(ev.x) && Number.isFinite(ev.y)) {
            this._pushRipple({
              x: ev.x,
              y: ev.y,
              r0: 3,
              r1: 18,
              lw: 1.1,
              color: pal.goldPrimary,
              alpha: 0.26,
              life: 0,
              maxLife: 0.36
            });
          }
          break;
        }

        case 'level_win': {
          // Celebratory shower of 24k gold-leaf flakes & floating lantern embers across the scroll
          for (let k = 0; k < 64; k++) {
            const px = 90 + Math.random() * (_SR.WORLD_W - 180);
            const py = 80 + Math.random() * (_SR.WORLD_H - 180);
            const isEmber = k % 3 === 0;
            this._pushParticle({
              kind: isEmber ? 'petal' : 'gold_leaf',
              x: px,
              y: py,
              vx: (Math.random() - 0.5) * 90,
              vy: -35 - Math.random() * 95,
              gravity: isEmber ? -24 : 38,
              drag: 0.975,
              size: isEmber ? 4.2 + Math.random() * 3.2 : 3.4 + Math.random() * 3.8,
              rot: Math.random() * _SR.TAU,
              spin: Math.random() * _SR.TAU,
              spinVel: (Math.random() - 0.5) * 10,
              color: isEmber
                ? pal.cinnabarBright
                : (k % 2 === 0 ? pal.goldBright : pal.goldSpecular),
              life: -Math.random() * 0.35,
              maxLife: 1.45 + Math.random() * 0.95
            });
          }
          this._pushRipple({
            x: _SR.WORLD_W * 0.5,
            y: _SR.WORLD_H * 0.5,
            r0: 30,
            r1: 360,
            lw: 2.2,
            color: pal.goldPrimary,
            alpha: 0.45,
            life: 0,
            maxLife: 1.25
          });
          break;
        }

        default:
          break;
      }
    }
  }

  _pushParticle(p) {
    if (this.particles.length >= 340) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  _pushRipple(r) {
    if (this.ripples.length >= 96) {
      this.ripples.shift();
    }
    this.ripples.push(r);
  }

  _pushGlyph(g) {
    if (this.glyphs.length >= 42) {
      this.glyphs.shift();
    }
    this.glyphs.push(g);
  }

  render(worldState, interactionState) {
    if (!this.ctx || !this.canvas) return;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const rawDt = (nowMs - this._lastFrameMs) * 0.001;
    this._lastFrameMs = nowMs;
    const dt = _SR.clamp(Number.isFinite(rawDt) ? rawDt : 0.016, 0.001, 0.05);
    this._ambientClock += dt;

    const ws = worldState || {};
    const ui = interactionState || {};
    const t = Number.isFinite(ws.time) ? ws.time : this._ambientClock;
    const effectDt = ui.paused ? dt * 0.35 : dt;

    this._ensureBackdrop();

    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    if (this._backdropCache) {
      ctx.drawImage(this._backdropCache, 0, 0);
    } else {
      ctx.fillStyle = _SR.PALETTES[this.theme].bgMid;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    // Enter uniform 1200 x 750 logical world coordinate space
    ctx.scale(this.dpr, this.dpr);
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    const pal = _SR.PALETTES[this.theme];

    this._drawAmbientMotes(ctx, pal, effectDt);

    if (Array.isArray(ws.portals) && ws.portals.length > 0) {
      this._drawPortals(ctx, pal, ws.portals, t);
    }

    if (Array.isArray(ws.vortices) && ws.vortices.length > 0) {
      this._drawVortices(ctx, pal, ws.vortices, t);
    }

    if (Array.isArray(ws.stones) && ws.stones.length > 0) {
      this._drawStones(ctx, pal, ws.stones);
    }

    if (Array.isArray(ws.strokes) && ws.strokes.length > 0) {
      this._drawStrokes(ctx, pal, ws.strokes, t);
    }

    if (Array.isArray(ws.lanterns) && ws.lanterns.length > 0) {
      this._drawLanterns(ctx, pal, ws.lanterns, t);
    }

    if (Array.isArray(ws.emitters) && ws.emitters.length > 0) {
      this._drawEmitters(ctx, pal, ws.emitters, t);
    }

    if (Array.isArray(ws.pearls) && ws.pearls.length > 0) {
      this._drawPearls(ctx, pal, ws.pearls);
    }

    this._updateAndDrawEffects(ctx, pal, effectDt);
    this._drawInteractionOverlay(ctx, pal, ui, this._ambientClock);

    ctx.restore();
  }

  _drawAmbientMotes(ctx, pal, dt) {
    ctx.save();
    ctx.fillStyle = pal.ambientMote;
    for (let i = 0; i < this._ambientMotes.length; i++) {
      const m = this._ambientMotes[i];
      m.x += m.vx * dt + Math.sin(this._ambientClock * 0.7 + m.phase) * 4 * dt;
      m.y += m.vy * dt;
      if (m.x < 10) m.x += _SR.WORLD_W - 20;
      if (m.x > _SR.WORLD_W - 10) m.x -= _SR.WORLD_W - 20;
      if (m.y < 10) m.y += _SR.WORLD_H - 20;
      if (m.y > _SR.WORLD_H - 10) m.y -= _SR.WORLD_H - 20;

      const pulse = 0.55 + 0.45 * Math.sin(this._ambientClock * 1.4 + m.phase);
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, _SR.TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawPortals(ctx, pal, portals, t) {
    for (let i = 0; i < portals.length; i++) {
      const p = portals[i];
      if (!p) continue;
      const ax = Number.isFinite(p.ax) ? p.ax : (p.a && Number.isFinite(p.a.x) ? p.a.x : 0);
      const ay = Number.isFinite(p.ay) ? p.ay : (p.a && Number.isFinite(p.a.y) ? p.a.y : 0);
      const bx = Number.isFinite(p.bx) ? p.bx : (p.b && Number.isFinite(p.b.x) ? p.b.x : 0);
      const by = Number.isFinite(p.by) ? p.by : (p.b && Number.isFinite(p.b.y) ? p.b.y : 0);
      const r = Number.isFinite(p.radius) && p.radius > 0 ? p.radius : 28;

      // 1. Delicate golden constellation arc linking twin moon-mirrors
      const dx = bx - ax;
      const dy = by - ay;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;
      const arch = Math.min(72, dist * 0.16);
      const cx = (ax + bx) * 0.5 + nx * arch;
      const cy = (ay + by) * 0.5 + ny * arch;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(cx, cy, bx, by);
      ctx.strokeStyle = pal.portalArc;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3, 7]);
      ctx.lineDashOffset = -t * 14;
      ctx.stroke();
      ctx.setLineDash([]);

      // Constellation star nodes + traveling harmonic firefly along curve
      const evalQuad = (u) => {
        const omt = 1 - u;
        return {
          x: omt * omt * ax + 2 * omt * u * cx + u * u * bx,
          y: omt * omt * ay + 2 * omt * u * cy + u * u * by
        };
      };

      const starStops = [0.22, 0.5, 0.78];
      ctx.fillStyle = pal.goldPrimary;
      for (let s = 0; s < starStops.length; s++) {
        const pt = evalQuad(starStops[s]);
        this._drawStarDiamond(ctx, pt.x, pt.y, s === 1 ? 3.4 : 2.3);
      }

      const travelU = (t * 0.28 + i * 0.37) % 1;
      const beadA = evalQuad(travelU);
      const beadB = evalQuad(1 - travelU);
      ctx.fillStyle = pal.goldBright;
      ctx.globalAlpha = Math.sin(travelU * Math.PI) * 0.85;
      ctx.beginPath();
      ctx.arc(beadA.x, beadA.y, 2.2, 0, _SR.TAU);
      ctx.arc(beadB.x, beadB.y, 1.8, 0, _SR.TAU);
      ctx.fill();
      ctx.restore();

      // 2. Render both Crescent Moon Water-Mirrors
      this._drawMoonMirror(ctx, pal, ax, ay, r, t * 0.55 + i, false);
      this._drawMoonMirror(ctx, pal, bx, by, r, -t * 0.55 + i + Math.PI, true);
    }
  }

  _drawMoonMirror(ctx, pal, x, y, r, angle, isTwin) {
    ctx.save();
    ctx.translate(x, y);

    // Tranquil water-mirror pool gradient
    const poolG = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.45);
    poolG.addColorStop(0, pal.portalPoolCore);
    poolG.addColorStop(0.65, pal.portalPool);
    poolG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = poolG;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, _SR.TAU);
    ctx.fill();

    // Breathing concentric water ripples
    for (let k = 0; k < 2; k++) {
      const ph = ((Math.abs(angle) * 0.8 + k * 0.5) % 1);
      const rr = r * (0.55 + ph * 0.72);
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, _SR.TAU);
      ctx.strokeStyle = pal.portalRipple;
      ctx.globalAlpha = (1 - ph) * 0.75;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Crescent Moon silhouette
    ctx.rotate(angle);
    const outerR = r * 0.96;
    const innerR = r * 0.78;
    const shift = r * 0.30;

    const moonGrad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
    moonGrad.addColorStop(0, isTwin ? pal.portalMoonB : pal.goldBright);
    moonGrad.addColorStop(0.55, pal.portalMoonA);
    moonGrad.addColorStop(1, isTwin ? pal.goldBright : pal.portalMoonB);

    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0.42, _SR.TAU - 0.42, false);
    ctx.arc(shift, 0, innerR, _SR.TAU - 0.58, 0.58, true);
    ctx.closePath();
    ctx.fillStyle = moonGrad;
    ctx.fill();

    // Glowing moon-pearl reflection point in the cradle
    ctx.fillStyle = pal.goldSpecular;
    ctx.beginPath();
    ctx.arc(r * 0.22, 0, 2.5, 0, _SR.TAU);
    ctx.fill();

    ctx.restore();
  }

  _drawStarDiamond(ctx, x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.quadraticCurveTo(x, y, x + size, y);
    ctx.quadraticCurveTo(x, y, x, y + size);
    ctx.quadraticCurveTo(x, y, x - size, y);
    ctx.quadraticCurveTo(x, y, x, y - size);
    ctx.closePath();
    ctx.fill();
  }

  _drawVortices(ctx, pal, vortices, t) {
    for (let i = 0; i < vortices.length; i++) {
      const v = vortices[i];
      if (!v) continue;
      const x = Number(v.x) || 0;
      const y = Number(v.y) || 0;
      const r = Number.isFinite(v.radius) && v.radius > 0 ? v.radius : 95;
      const cw = v.clockwise !== undefined ? Boolean(v.clockwise) : (v.dir !== undefined ? v.dir >= 0 : true);
      const dir = cw ? 1 : -1;
      const speed = 1.15 + Math.min(1.2, Math.abs(Number(v.strength) || 180) / 280);
      const baseRot = t * speed * dir;

      ctx.save();
      ctx.translate(x, y);

      // Sunken tidal inkwell radial wash
      const vg = ctx.createRadialGradient(0, 0, r * 0.06, 0, 0, r);
      vg.addColorStop(0, pal.vortexAccent);
      vg.addColorStop(0.55, pal.vortexWash);
      vg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, _SR.TAU);
      ctx.fill();

      // 3 Rotating tapered calligraphic brush-stroke spiral arms
      const arms = 3;
      const segs = 22;
      for (let a = 0; a < arms; a++) {
        const armAngle0 = baseRot + (a / arms) * _SR.TAU;
        const leftPts = [];
        const rightPts = [];

        for (let s = 0; s <= segs; s++) {
          const u = s / segs; // 0 = outer rim, 1 = inner eye
          const rad = _SR.lerp(r * 0.92, r * 0.14, u);
          const theta = armAngle0 + dir * u * 3.6;
          const px = Math.cos(theta) * rad;
          const py = Math.sin(theta) * rad;

          // Tapered calligraphy thickness: fuller brush belly near outer third, fine tip inward
          const halfW = Math.sin(Math.pow(1 - u, 0.75) * Math.PI) * 2.9 + 0.35;
          const nx = Math.cos(theta);
          const ny = Math.sin(theta);
          leftPts.push({ x: px + nx * halfW, y: py + ny * halfW });
          rightPts.push({ x: px - nx * halfW, y: py - ny * halfW });
        }

        ctx.beginPath();
        ctx.moveTo(leftPts[0].x, leftPts[0].y);
        for (let s = 1; s < leftPts.length; s++) {
          ctx.lineTo(leftPts[s].x, leftPts[s].y);
        }
        for (let s = rightPts.length - 1; s >= 0; s--) {
          ctx.lineTo(rightPts[s].x, rightPts[s].y);
        }
        ctx.closePath();
        ctx.fillStyle = a === 0 ? pal.vortexAccent : pal.vortexStroke;
        ctx.fill();
      }

      // Orbiting ink & gold motes indicating spin direction
      for (let m = 0; m < 7; m++) {
        const orbitFrac = 0.24 + (m / 7) * 0.64;
        const orbitR = r * orbitFrac;
        const mAng = t * speed * (1.5 - orbitFrac * 0.55) * dir + m * 2.1;
        const mx = Math.cos(mAng) * orbitR;
        const my = Math.sin(mAng) * orbitR;
        const tailAng = mAng - dir * 0.28;

        ctx.beginPath();
        ctx.moveTo(Math.cos(tailAng) * orbitR, Math.sin(tailAng) * orbitR);
        ctx.lineTo(mx, my);
        ctx.strokeStyle = m % 2 === 0 ? pal.goldPrimary : pal.windLeaf;
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.55;
        ctx.stroke();

        ctx.globalAlpha = 0.85;
        ctx.fillStyle = m % 2 === 0 ? pal.goldBright : pal.inkCore;
        ctx.beginPath();
        ctx.arc(mx, my, m % 2 === 0 ? 2.0 : 1.7, 0, _SR.TAU);
        ctx.fill();
      }

      // Tranquil inner inkwell eye
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = pal.goldPrimary;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.13, 0, _SR.TAU);
      ctx.stroke();

      ctx.restore();
    }
  }

  _drawStones(ctx, pal, stones) {
    for (let i = 0; i < stones.length; i++) {
      const st = stones[i];
      if (!st) continue;

      const w = Number.isFinite(st.w) ? st.w : (Number.isFinite(st.width) ? st.width : 0);
      const h = Number.isFinite(st.h) ? st.h : (Number.isFinite(st.height) ? st.height : 0);

      if (w > 0 && h > 0) {
        this._drawRectStone(ctx, pal, st, w, h, i);
      } else {
        this._drawCircleStone(ctx, pal, st, i);
      }
    }
  }

  _drawCircleStone(ctx, pal, st, idx) {
    const x = Number(st.x) || 0;
    const y = Number(st.y) || 0;
    const r = Number.isFinite(st.radius) && st.radius > 0 ? st.radius : 28;
    const seed = x * 0.17 + y * 0.31 + idx * 7.3;

    const verts = 20;
    const poly = [];
    for (let k = 0; k < verts; k++) {
      const a = (k / verts) * _SR.TAU;
      const wobble =
        1 +
        0.035 * Math.sin(a * 3 + seed) +
        0.025 * Math.cos(a * 5 - seed * 1.7);
      const rr = r * wobble;
      poly.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
    }

    const traceStone = (ox, oy) => {
      ctx.beginPath();
      const firstMidX = (poly[verts - 1].x + poly[0].x) * 0.5 + ox;
      const firstMidY = (poly[verts - 1].y + poly[0].y) * 0.5 + oy;
      ctx.moveTo(firstMidX, firstMidY);
      for (let k = 0; k < verts; k++) {
        const curr = poly[k];
        const next = poly[(k + 1) % verts];
        ctx.quadraticCurveTo(
          curr.x + ox,
          curr.y + oy,
          (curr.x + next.x) * 0.5 + ox,
          (curr.y + next.y) * 0.5 + oy
        );
      }
      ctx.closePath();
    };

    ctx.save();
    // Soft ink-wash shadow
    traceStone(4, 6);
    ctx.fillStyle = pal.stoneShadow;
    ctx.fill();

    // Mineral suibokuga rock gradient
    traceStone(0, 0);
    const sg = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.1, x, y, r * 1.15);
    sg.addColorStop(0, pal.stoneLight);
    sg.addColorStop(0.55, pal.stoneMid);
    sg.addColorStop(1, pal.stoneDark);
    ctx.fillStyle = sg;
    ctx.fill();

    // Internal tsun (皴法) dry-brush facet creases
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = pal.stoneTexture;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (let f = -1; f <= 1; f++) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.65, y + f * r * 0.28 + Math.sin(seed + f) * 4);
      ctx.quadraticCurveTo(
        x + Math.cos(seed) * r * 0.15,
        y + f * r * 0.28 - r * 0.18,
        x + r * 0.68,
        y + f * r * 0.24
      );
      ctx.stroke();
    }
    ctx.restore();

    // Dry-brush calligraphic rock contour
    traceStone(0, 0);
    ctx.strokeStyle = pal.stoneContour;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  _drawRectStone(ctx, pal, st, w, h, idx) {
    // Support top-left {x, y, w, h, r} (matching physics.js) and explicit centered {cx, cy} / {centered: true}
    const rx = st.centered
      ? (Number(st.x) || 0) - w * 0.5
      : (Number.isFinite(st.cx) ? st.cx - w * 0.5 : (Number(st.x) || 0));
    const ry = st.centered
      ? (Number(st.y) || 0) - h * 0.5
      : (Number.isFinite(st.cy) ? st.cy - h * 0.5 : (Number(st.y) || 0));
    const cr = Number.isFinite(st.r)
      ? st.r
      : (Number.isFinite(st.radius)
        ? st.radius
        : (Number.isFinite(st.cornerRadius) ? st.cornerRadius : Math.min(14, Math.min(w, h) * 0.35)));
    const seed = rx * 0.13 + ry * 0.29 + idx * 5.1;

    ctx.save();
    // Drop wash shadow
    _SR.roundedRectPath(ctx, rx + 4, ry + 6, w, h, cr);
    ctx.fillStyle = pal.stoneShadow;
    ctx.fill();

    // Layered mineral slab gradient
    _SR.roundedRectPath(ctx, rx, ry, w, h, cr);
    const sg = ctx.createLinearGradient(rx, ry, rx + w * 0.6, ry + h);
    sg.addColorStop(0, pal.stoneLight);
    sg.addColorStop(0.5, pal.stoneMid);
    sg.addColorStop(1, pal.stoneDark);
    ctx.fillStyle = sg;
    ctx.fill();

    // Dry-brush striation lines along major stone axis
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = pal.stoneTexture;
    ctx.lineWidth = 1.3;
    const horizontal = w >= h;
    const lines = 3;
    for (let k = 1; k <= lines; k++) {
      const frac = k / (lines + 1);
      ctx.beginPath();
      if (horizontal) {
        const ly = ry + h * frac;
        ctx.moveTo(rx + 8, ly);
        ctx.quadraticCurveTo(rx + w * 0.5, ly + Math.sin(seed + k * 2.1) * 5, rx + w - 8, ly);
      } else {
        const lx = rx + w * frac;
        ctx.moveTo(lx, ry + 8);
        ctx.quadraticCurveTo(lx + Math.cos(seed + k * 2.1) * 5, ry + h * 0.5, lx, ry + h - 8);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Weighted dry-brush contour
    _SR.roundedRectPath(ctx, rx, ry, w, h, cr);
    ctx.strokeStyle = pal.stoneContour;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Subtle kasure dashed dry highlight on top-left edge
    ctx.save();
    ctx.setLineDash([9, 6, 3, 7]);
    _SR.roundedRectPath(ctx, rx + 1.5, ry + 1.5, Math.max(2, w - 3), Math.max(2, h - 3), Math.max(1, cr - 1.5));
    ctx.strokeStyle = pal.stoneTexture;
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  _drawStrokes(ctx, pal, strokes, t) {
    // Draw wind washes and ethereal pass-through chime arcs underneath solid instruments
    for (let i = 0; i < strokes.length; i++) {
      const s = strokes[i];
      if (!s) continue;
      if (s.type === 'wind') {
        this._drawWindStroke(ctx, pal, s, t, false);
      } else if (s.type === 'chime') {
        this._drawChimeStroke(ctx, pal, s, t, false);
      }
    }
    for (let i = 0; i < strokes.length; i++) {
      const s = strokes[i];
      if (!s) continue;
      if (s.type === 'bamboo') {
        this._drawBambooStroke(ctx, pal, s, t, false);
      } else if (s.type === 'koto') {
        this._drawKotoStroke(ctx, pal, s, t, false);
      } else if (s.type === 'biwa') {
        this._drawBiwaStroke(ctx, pal, s, t, false);
      } else if (s.type === 'bell') {
        this._drawBellStroke(ctx, pal, s, t, false);
      } else if (s.type === 'taiko') {
        this._drawTaikoStroke(ctx, pal, s, t, false);
      }
    }
  }

  _drawTaikoStroke(ctx, pal, stroke, t, isGhost, ghostTintColor = null) {
    const pt = Array.isArray(stroke.points) && stroke.points[0] ? stroke.points[0] : stroke;
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
    const x = pt.x;
    const y = pt.y;
    const baseR = Number.isFinite(stroke.radius) ? stroke.radius : 38;
    const pulse = isGhost ? 0 : _SR.clamp(Number(stroke.pulse) || 0, 0, 1.2);
    const r = baseR * (1 + pulse * 0.08);
    const isUrushi = this.theme === 'urushi';
    const rimColor = ghostTintColor || (isUrushi ? '#8A4B26' : '#3B2316');
    const skinLight = isUrushi ? '#3D342B' : '#F3E7D0';
    const skinEdge = isUrushi ? '#26201B' : '#D9C3A0';
    const accent = ghostTintColor || '#C96D2E';

    ctx.save();
    ctx.translate(x, y);
    if (isGhost) ctx.globalAlpha = 0.62;

    // Expanding drum resonance aura on strike
    if (pulse > 0.02) {
      ctx.save();
      ctx.globalAlpha = pulse * 0.45;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r + (1 - pulse) * 28, 0, _SR.TAU);
      ctx.stroke();
      ctx.restore();
    }

    // Soft drop shadow
    ctx.fillStyle = isUrushi ? 'rgba(0,0,0,0.42)' : 'rgba(30,22,14,0.16)';
    ctx.beginPath();
    ctx.arc(2, 4, r + 4, 0, _SR.TAU);
    ctx.fill();

    // Keyaki wooden barrel rim
    ctx.fillStyle = rimColor;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3.5, 0, _SR.TAU);
    ctx.fill();

    // Stretched drumhead skin radial gradient
    const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.22, r * 0.1, 0, 0, r);
    grad.addColorStop(0, skinLight);
    grad.addColorStop(1, skinEdge);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.5, 0, _SR.TAU);
    ctx.fill();

    // Brass drum-head tacks (byou) around perimeter
    const tackCount = 12;
    ctx.fillStyle = pal.goldPrimary;
    for (let i = 0; i < tackCount; i++) {
      const a = (i / tackCount) * _SR.TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (r + 0.5), Math.sin(a) * (r + 0.5), 1.6, 0, _SR.TAU);
      ctx.fill();
    }

    // Inner painted concentric ring & subtle Mitsudomoe-inspired triple swirl
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = isGhost ? 0.55 : 0.72;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, _SR.TAU);
    ctx.stroke();

    ctx.fillStyle = isUrushi ? pal.goldBright : '#2A1D16';
    ctx.globalAlpha = isGhost ? 0.5 : 0.78;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * _SR.TAU + t * 0.18;
      const cx = Math.cos(a) * (r * 0.24);
      const cy = Math.sin(a) * (r * 0.24);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.14, 0, _SR.TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBiwaStroke(ctx, pal, stroke, t, isGhost, ghostTintColor = null) {
    const pts = stroke.points;
    if (!Array.isArray(pts) || pts.length < 2) return;
    const p0 = pts[0];
    const p1 = pts[pts.length - 1];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy);
    if (len < 4) return;
    const nx = -dy / len;
    const ny = dx / len;

    const isUrushi = this.theme === 'urushi';
    const woodMain = ghostTintColor || (isUrushi ? '#DF9254' : '#9C4D22');
    const woodGlow = ghostTintColor || (isUrushi ? '#F2BE8A' : '#C9783E');
    const wave = stroke.wave;
    const nodeCount = wave && wave.length >= 4 ? wave.length : 20;

    ctx.save();
    if (isGhost) ctx.globalAlpha = 0.6;

    // Warm resonant glow when plucked
    const vib = isGhost ? 0 : _SR.clamp(Number(stroke.vibration) || 0, 0, 1.5);
    if (vib > 0.02) {
      ctx.save();
      ctx.strokeStyle = woodGlow;
      ctx.lineWidth = 7 + vib * 6;
      ctx.globalAlpha = vib * 0.26;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < nodeCount; i++) {
        const u = i / (nodeCount - 1);
        const disp = wave ? wave[i] * 1.15 : 0;
        const px = p0.x + dx * u + nx * disp;
        const py = p0.y + dy * u + ny * disp;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Subtle ivory fret (ji) notches along the resting axis
    const fretCount = Math.max(2, Math.min(5, Math.floor(len / 58)));
    ctx.strokeStyle = isUrushi ? 'rgba(244, 232, 210, 0.45)' : 'rgba(120, 74, 42, 0.35)';
    ctx.lineWidth = 1.3;
    for (let f = 1; f <= fretCount; f++) {
      const u = f / (fretCount + 1);
      const fx = p0.x + dx * u;
      const fy = p0.y + dy * u;
      ctx.beginPath();
      ctx.moveTo(fx - nx * 4.5, fy - ny * 4.5);
      ctx.lineTo(fx + nx * 4.5, fy + ny * 4.5);
      ctx.stroke();
    }

    // Main double-braided silk biwa string
    ctx.strokeStyle = woodMain;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < nodeCount; i++) {
      const u = i / (nodeCount - 1);
      const disp = wave && !isGhost ? wave[i] : 0;
      const px = p0.x + dx * u + nx * disp;
      const py = p0.y + dy * u + ny * disp;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Inner specular highlight filament
    ctx.strokeStyle = woodGlow;
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = isGhost ? 0.45 : 0.72;
    ctx.stroke();

    // Carved sandalwood & ivory end bridge pins
    ctx.globalAlpha = isGhost ? 0.65 : 1;
    for (const end of [p0, p1]) {
      ctx.fillStyle = isUrushi ? '#3A2418' : '#4A2816';
      ctx.strokeStyle = woodGlow;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(end.x, end.y, 5.2, 0, _SR.TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawChimeStroke(ctx, pal, stroke, t, isGhost, ghostTintColor = null) {
    const pts = stroke.points;
    if (!Array.isArray(pts) || pts.length < 2) return;
    const isUrushi = this.theme === 'urushi';
    const iceMain = ghostTintColor || (isUrushi ? '#8BD2EC' : '#4A89A8');
    const iceBright = ghostTintColor || (isUrushi ? '#E6F8FF' : '#B5DFEE');
    const vib = isGhost ? 0 : _SR.clamp(Number(stroke.vibration) || 0, 0, 1.5);

    ctx.save();
    if (isGhost) ctx.globalAlpha = 0.58;

    // Translucent porcelain mist halo
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = iceMain;
    ctx.lineWidth = 10 + vib * 8;
    ctx.globalAlpha = (isGhost ? 0.14 : 0.18) + vib * 0.22;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    // Delicate silver-celadon dotted chime thread
    ctx.strokeStyle = iceMain;
    ctx.lineWidth = 2.0;
    ctx.globalAlpha = isGhost ? 0.62 : 0.78 + vib * 0.22;
    ctx.setLineDash([4, 6]);
    ctx.lineDashOffset = -t * 14;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small glowing glass/jade chime beads spaced along the curve
    const samples = _SR.samplePolyline(pts, 34);
    for (let i = 0; i < samples.length; i++) {
      const sp = samples[i];
      const shimmer = 0.65 + 0.35 * Math.sin(t * 3.4 + i * 1.15);
      const beadR = 3.2 + vib * 2.4 * shimmer;
      ctx.fillStyle = i % 2 === 0 ? iceBright : iceMain;
      ctx.globalAlpha = (isGhost ? 0.55 : 0.85) * shimmer;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, beadR, 0, _SR.TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBambooStroke(ctx, pal, stroke, t, isGhost, ghostTintColor = null) {
    const pts = stroke.points;
    if (!Array.isArray(pts) || pts.length < 2) return;

    const samples = _SR.samplePolyline(pts, 6.5);
    if (samples.length < 2) return;

    const baseHalf = Number.isFinite(stroke.thickness) ? stroke.thickness : 7;
    const vib = isGhost ? 0 : _SR.clamp(Number(stroke.vibration) || 0, 0, 1.5);
    const seed = (Number(stroke.id) || (pts[0].x * 0.13 + pts[0].y * 0.27));
    const phase = Number.isFinite(stroke.vibrationPhase) ? stroke.vibrationPhase : (t * 48 + seed);

    // Apply elastic standing-wave displacement when vibrating
    const displaced = samples.map((sp) => {
      let disp = 0;
      if (vib > 0.005) {
        let localBoost = 1;
        if (stroke.hitPoint && Number.isFinite(stroke.hitPoint.x)) {
          const hd = Math.hypot(sp.x - stroke.hitPoint.x, sp.y - stroke.hitPoint.y);
          localBoost = 0.65 + 0.65 * Math.exp(-(hd * hd) / 7200);
        }
        disp =
          Math.sin(sp.u * Math.PI) *
          Math.sin(phase) *
          vib *
          5.8 *
          localBoost;
      }

      // Variable calligraphic pressure profile: angled brush landing -> full belly -> tapered flick
      let pressure;
      if (sp.u < 0.11) {
        pressure = 0.36 + (sp.u / 0.11) * 0.72;
      } else if (sp.u > 0.78) {
        const tailU = (sp.u - 0.78) / 0.22;
        pressure = 0.96 * (1 - tailU * 0.80);
      } else {
        pressure = 0.94 + 0.14 * Math.sin(sp.u * Math.PI) + 0.06 * Math.sin(sp.u * 10.5 + seed);
      }

      return {
        x: sp.x + sp.nx * disp,
        y: sp.y + sp.ny * disp,
        nx: sp.nx,
        ny: sp.ny,
        tx: sp.tx,
        ty: sp.ty,
        u: sp.u,
        w: baseHalf * pressure,
        disp
      };
    });

    const buildBrushPath = (extraWidth = 0, dispScale = 1) => {
      ctx.beginPath();
      const first = displaced[0];
      const fx = first.x + first.nx * first.disp * (dispScale - 1);
      const fy = first.y + first.ny * first.disp * (dispScale - 1);
      const fw = Math.max(0.6, first.w + extraWidth);

      // Angled nyūhitsu brush landing cap
      ctx.moveTo(fx - first.tx * fw * 0.75, fy - first.ty * fw * 0.75);

      for (let i = 0; i < displaced.length; i++) {
        const p = displaced[i];
        const px = p.x + p.nx * p.disp * (dispScale - 1);
        const py = p.y + p.ny * p.disp * (dispScale - 1);
        const w = Math.max(0.5, p.w + extraWidth);
        ctx.lineTo(px + p.nx * w, py + p.ny * w);
      }

      const last = displaced[displaced.length - 1];
      const lx = last.x + last.nx * last.disp * (dispScale - 1);
      const ly = last.y + last.ny * last.disp * (dispScale - 1);
      const lw = Math.max(0.4, last.w + extraWidth);
      ctx.lineTo(lx + last.tx * lw * 1.15, ly + last.ty * lw * 1.15);

      for (let i = displaced.length - 1; i >= 0; i--) {
        const p = displaced[i];
        const px = p.x + p.nx * p.disp * (dispScale - 1);
        const py = p.y + p.ny * p.disp * (dispScale - 1);
        const w = Math.max(0.5, p.w + extraWidth);
        ctx.lineTo(px - p.nx * w, py - p.ny * w);
      }
      ctx.closePath();
    };

    ctx.save();
    if (isGhost) {
      ctx.globalAlpha = 0.56;
      buildBrushPath(1.6, 1);
      ctx.fillStyle = ghostTintColor || pal.inkBleedInner;
      ctx.fill();
      buildBrushPath(0, 1);
      ctx.fillStyle = ghostTintColor || pal.inkCore;
      ctx.fill();
      ctx.restore();
      return;
    }

    // Sympathetic vibration ghost echo while resonating
    if (vib > 0.04) {
      buildBrushPath(0.6, -0.65);
      ctx.fillStyle = pal.goldGlow;
      ctx.fill();
    }

    // 1. Soft wet-ink nijimi outer bleed into paper fibers
    buildBrushPath(3.2, 1);
    ctx.fillStyle = pal.inkBleed;
    ctx.fill();

    buildBrushPath(1.3, 1);
    ctx.fillStyle = pal.inkBleedInner;
    ctx.fill();

    // 2. Deep Sumi ink core stroke
    buildBrushPath(0, 1);
    ctx.fillStyle = pal.inkCore;
    ctx.fill();

    // 3. Dry-brush kasure bristle separation threads near exit sweep
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < displaced.length; i++) {
      const p = displaced[i];
      if (p.u < 0.52 || p.u > 0.96) continue;
      const hx = p.x + p.nx * p.w * 0.28;
      const hy = p.y + p.ny * p.w * 0.28;
      if (!started) {
        ctx.moveTo(hx, hy);
        started = true;
      } else {
        ctx.lineTo(hx, hy);
      }
    }
    if (started) {
      ctx.strokeStyle = pal.inkDryHighlight;
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawKotoStroke(ctx, pal, stroke, t, isGhost, ghostTintColor = null) {
    const pts = stroke.points;
    if (!Array.isArray(pts) || pts.length < 2) return;
    const p0 = pts[0];
    const p1 = pts[pts.length - 1];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;

    const tx = dx / len;
    const ty = dy / len;
    const nx = -ty;
    const ny = tx;

    const wave = stroke.wave;
    const hasWave = wave && typeof wave.length === 'number' && wave.length >= 2;
    const nodeCount = hasWave ? wave.length : 24;

    // Sample live 1D PDE transverse wave displacements (in world pixels, clamped smoothly)
    let peakEnergy = 0;
    const nodes = [];
    for (let i = 0; i < nodeCount; i++) {
      const u = i / (nodeCount - 1);
      const raw = hasWave && !isGhost ? (Number(wave[i]) || 0) : 0;
      const absRaw = Math.abs(raw);
      if (absRaw > peakEnergy) peakEnergy = absRaw;

      const dispPx = !isGhost && absRaw > 1e-4
        ? _SR.clamp(raw * 1.18, -22, 22) * Math.sin(u * Math.PI)
        : 0;

      nodes.push({
        bx: p0.x + dx * u,
        by: p0.y + dy * u,
        disp: dispPx,
        u
      });
    }

    const traceStringCurve = (dispMult = 1) => {
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      for (let i = 0; i < nodes.length - 1; i++) {
        const curr = nodes[i];
        const next = nodes[i + 1];
        const cx = curr.bx + nx * curr.disp * dispMult;
        const cy = curr.by + ny * curr.disp * dispMult;
        const nxPt = next.bx + nx * next.disp * dispMult;
        const nyPt = next.by + ny * next.disp * dispMult;
        ctx.quadraticCurveTo(cx, cy, (cx + nxPt) * 0.5, (cy + nyPt) * 0.5);
      }
      ctx.lineTo(p1.x, p1.y);
    };

    ctx.save();

    if (isGhost) {
      const col = ghostTintColor || pal.goldPrimary;
      ctx.globalAlpha = 0.68;
      ctx.setLineDash([7, 5]);
      traceStringCurve(0);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.setLineDash([]);
      this._drawKotoPin(ctx, pal, p0.x, p0.y, tx, ty, ghostTintColor);
      this._drawKotoPin(ctx, pal, p1.x, p1.y, -tx, -ty, ghostTintColor);
      ctx.restore();
      return;
    }

    // 1. Sympathetic harmonic ghost glow while string vibrates
    const vibEnergy = Math.max(peakEnergy / 10, Number(stroke.vibration) || 0);
    if (vibEnergy > 0.02) {
      const glowAlpha = _SR.clamp(vibEnergy * 0.42, 0.08, 0.46);
      ctx.save();
      traceStringCurve(1);
      ctx.strokeStyle = pal.goldGlow;
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Opposite-phase standing wave harmonic afterimage
      ctx.globalAlpha = glowAlpha;
      traceStringCurve(-0.68);
      ctx.strokeStyle = pal.goldBright;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    } else {
      // Subtle ambient kintsugi gold aura
      traceStringCurve(1);
      ctx.strokeStyle = pal.goldGlow;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // 2. Burnished 24k gold primary thread
    traceStringCurve(1);
    ctx.strokeStyle = pal.goldPrimary;
    ctx.lineWidth = 2.7;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 3. Spun-gold specular core filament
    traceStringCurve(1);
    ctx.strokeStyle = pal.goldSpecular;
    ctx.lineWidth = 1.05;
    ctx.stroke();

    // 4. Ornate gold-lacquer Koto bridge pins at both endpoints
    this._drawKotoPin(ctx, pal, p0.x, p0.y, tx, ty, null);
    this._drawKotoPin(ctx, pal, p1.x, p1.y, -tx, -ty, null);

    ctx.restore();
  }

  _drawKotoPin(ctx, pal, x, y, tx, ty, overrideColor) {
    const ang = Math.atan2(ty, tx);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);

    // Silk vermilion thread wrap collar toward the string
    ctx.fillStyle = overrideColor || pal.cinnabar;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(2, -2.3, 5.5, 4.6, 1.5) : ctx.rect(2, -2.3, 5.5, 4.6);
    ctx.fill();

    // Dark Urushi lacquer pin disc
    ctx.beginPath();
    ctx.arc(0, 0, 5.8, 0, _SR.TAU);
    ctx.fillStyle = pal.goldPinBase;
    ctx.fill();
    ctx.strokeStyle = overrideColor || pal.goldPrimary;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Inner 24k gold diamond rivet
    ctx.fillStyle = overrideColor || pal.goldSpecular;
    this._drawStarDiamond(ctx, 0, 0, 3.0);

    ctx.restore();
  }

  _drawWindStroke(ctx, pal, stroke, t, isGhost, ghostTintColor = null) {
    const pts = stroke.points;
    if (!Array.isArray(pts) || pts.length < 2) return;
    const samples = _SR.samplePolyline(pts, 9);
    if (samples.length < 2) return;

    const corridorR = Number.isFinite(stroke.radius)
      ? stroke.radius
      : (Number.isFinite(stroke.corridorRadius) ? stroke.corridorRadius : 38);

    const traceOffsetRibbon = (normalOffset, waveAmp, waveFreq, phase) => {
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const sp = samples[i];
        const env = Math.sin(sp.u * Math.PI);
        const off =
          normalOffset * (0.45 + 0.55 * env) +
          Math.sin(sp.u * waveFreq - phase) * waveAmp * env;
        const px = sp.x + sp.nx * off;
        const py = sp.y + sp.ny * off;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isGhost && ghostTintColor) {
      traceOffsetRibbon(0, 0, 0, 0);
      ctx.strokeStyle = 'rgba(200, 75, 49, 0.14)';
      ctx.lineWidth = corridorR * 1.4;
      ctx.stroke();

      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = -t * 75;
      traceOffsetRibbon(0, 3, 10, t * 3);
      ctx.strokeStyle = ghostTintColor;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (isGhost) {
      ctx.globalAlpha = 0.65;
    }

    // 1. Layered translucent malachite verdigris watercolor wash corridor
    traceOffsetRibbon(0, 0, 0, 0);
    ctx.strokeStyle = pal.windWashOuter;
    ctx.lineWidth = corridorR * 1.65;
    ctx.stroke();

    traceOffsetRibbon(0, 2.5, 6, t * 1.6);
    ctx.strokeStyle = pal.windWashInner;
    ctx.lineWidth = corridorR * 0.85;
    ctx.stroke();

    // 2. Three animated flowing calligraphic streamlines moving along stroke direction
    const lanes = [
      { offset: -11, amp: 3.5, freq: 11, dash: [24, 18], lw: 1.5, speed: 112, color: pal.windStreamB },
      { offset: 0, amp: 4.2, freq: 9, dash: [32, 16], lw: 2.1, speed: 138, color: pal.windStreamA },
      { offset: 11, amp: 3.5, freq: 12, dash: [20, 20], lw: 1.5, speed: 98, color: pal.windStreamB }
    ];

    for (let l = 0; l < lanes.length; l++) {
      const ln = lanes[l];
      ctx.save();
      ctx.setLineDash(ln.dash);
      ctx.lineDashOffset = -t * ln.speed - l * 13;
      traceOffsetRibbon(ln.offset, ln.amp, ln.freq, t * 3.2 + l);
      ctx.strokeStyle = ln.color;
      ctx.lineWidth = ln.lw;
      ctx.stroke();
      ctx.restore();
    }

    // 3. Gliding bamboo-leaf motes traveling along the wind ribbon
    const arcLen = _SR.polylineArcLength(pts);
    const leafCount = _SR.clamp(Math.floor(arcLen / 95), 2, 6);
    ctx.fillStyle = pal.windLeaf;
    for (let k = 0; k < leafCount; k++) {
      const u = (t * 0.36 + k / leafCount) % 1;
      const idx = Math.min(samples.length - 1, Math.floor(u * (samples.length - 1)));
      const sp = samples[idx];
      const sway = Math.sin(u * 12 + k * 2.3) * 8;
      const lx = sp.x + sp.nx * sway;
      const ly = sp.y + sp.ny * sway;
      const ang = Math.atan2(sp.ty, sp.tx) + Math.cos(u * 10 + k) * 0.25;

      ctx.save();
      ctx.globalAlpha = Math.sin(u * Math.PI) * 0.65;
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(5.2, 0);
      ctx.quadraticCurveTo(0, -2.1, -4.8, 0);
      ctx.quadraticCurveTo(0, 2.1, 5.2, 0);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawBellStroke(ctx, pal, stroke, t, isGhost, ghostTintColor = null) {
    const cx = Number.isFinite(stroke.x)
      ? stroke.x
      : (stroke.points && stroke.points[0] ? stroke.points[0].x : 0);
    const cy = Number.isFinite(stroke.y)
      ? stroke.y
      : (stroke.points && stroke.points[0] ? stroke.points[0].y : 0);
    const baseR = Number.isFinite(stroke.radius) && stroke.radius > 0 ? stroke.radius : 36;
    const pulse = isGhost ? 0 : _SR.clamp(Number(stroke.pulse) || 0, 0, 1.2);
    const scaleBounce = 1 + Math.sin(pulse * Math.PI) * 0.085;
    const r = baseR * scaleBounce;

    ctx.save();
    ctx.translate(cx, cy);

    if (isGhost) {
      ctx.globalAlpha = 0.56;
    }

    // Expanding resonance aura when struck
    if (pulse > 0.01) {
      const expand = 1 - pulse;
      const auraR1 = baseR + expand * 38;
      const auraR2 = baseR + expand * 20;

      const ag = ctx.createRadialGradient(0, 0, baseR * 0.6, 0, 0, auraR1);
      ag.addColorStop(0, pal.cinnabarGlow);
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(0, 0, auraR1, 0, _SR.TAU);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, auraR1, 0, _SR.TAU);
      ctx.strokeStyle = pal.cinnabar;
      ctx.globalAlpha = pulse * 0.65;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, auraR2, 0, _SR.TAU);
      ctx.strokeStyle = pal.goldBright;
      ctx.globalAlpha = pulse * 0.55;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Soft drop shadow
    if (!isGhost) {
      ctx.beginPath();
      ctx.arc(2.5, 4, r, 0, _SR.TAU);
      ctx.fillStyle = pal.stoneShadow;
      ctx.fill();
    }

    // Vermilion Hanko seal medallion body
    const mainColor = ghostTintColor || pal.cinnabar;
    const bgGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
    bgGrad.addColorStop(0, ghostTintColor || pal.cinnabarBright);
    bgGrad.addColorStop(0.65, mainColor);
    bgGrad.addColorStop(1, pal.cinnabarDeep);

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, _SR.TAU);
    ctx.fillStyle = bgGrad;
    ctx.fill();

    // Inner negative-space carved Hanko seal ring
    ctx.strokeStyle = pal.cinnabarRelief;
    ctx.lineWidth = Math.max(1.6, r * 0.065);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, _SR.TAU);
    ctx.stroke();

    // Authentic carved Tenshotai geometric temple-bell seal motif in relief
    const mr = r * 0.52;
    ctx.strokeStyle = pal.cinnabarRelief;
    ctx.lineWidth = Math.max(1.6, r * 0.068);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Square inner seal cartouche with curved corners
    _SR.roundedRectPath(ctx, -mr * 0.78, -mr * 0.78, mr * 1.56, mr * 1.56, mr * 0.22);
    ctx.stroke();

    // Temple bell silhouette & harmonic cross inside cartouche
    ctx.beginPath();
    ctx.moveTo(0, -mr * 0.55);
    ctx.lineTo(0, mr * 0.55);
    ctx.moveTo(-mr * 0.48, -mr * 0.15);
    ctx.lineTo(mr * 0.48, -mr * 0.15);
    ctx.moveTo(-mr * 0.54, mr * 0.28);
    ctx.quadraticCurveTo(0, mr * 0.12, mr * 0.54, mr * 0.28);
    ctx.stroke();

    // Subtle kasure stamped-paper grain flecks so the seal feels hand-pressed
    if (!isGhost) {
      ctx.fillStyle = pal.cinnabarRelief;
      ctx.globalAlpha = 0.24;
      for (let k = 0; k < 7; k++) {
        const ka = _SR.hash01(cx + k * 9.1) * _SR.TAU;
        const kr = _SR.hash01(cy + k * 5.7) * r * 0.75;
        ctx.beginPath();
        ctx.arc(Math.cos(ka) * kr, Math.sin(ka) * kr, 0.9, 0, _SR.TAU);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  _drawEmitters(ctx, pal, emitters, t) {
    for (let i = 0; i < emitters.length; i++) {
      const em = emitters[i];
      if (!em) continue;
      const x = Number(em.x) || 0;
      const y = Number(em.y) || 0;
      const ang = _SR.normalizeAngle(em.angle);
      const colorKey = PEARL_COLOR_SAFE(em.color);
      const pTheme = _SR.PEARL_THEMES[colorKey];

      const interval = Number(em.interval) > 0 ? Number(em.interval) : 1.5;
      const rawTimer = Number.isFinite(em.timer) ? em.timer : 0;
      // Smoothly clamp spawn timer progress 0..1
      const progress = _SR.clamp(rawTimer / interval, 0, 1);

      ctx.save();
      ctx.translate(x, y);

      // Subtle directional trajectory whisper dots ahead of the spout
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      ctx.fillStyle = pTheme.mid;
      for (let d = 1; d <= 3; d++) {
        const dist = 24 + d * 10 + ((t * 18) % 10);
        ctx.globalAlpha = (0.36 - d * 0.09);
        ctx.beginPath();
        ctx.arc(cosA * dist, sinA * dist, 1.8 - d * 0.3, 0, _SR.TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Basin drop shadow
      ctx.beginPath();
      ctx.arc(2, 3, 18, 0, _SR.TAU);
      ctx.fillStyle = pal.emitterShadow;
      ctx.fill();

      // Tsukubai bronze/stone collar disc
      ctx.beginPath();
      ctx.arc(0, 0, 17.5, 0, _SR.TAU);
      ctx.fillStyle = pal.emitterBody;
      ctx.fill();
      ctx.strokeStyle = pal.emitterBrass;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Circular spawn timer progress arc
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, _SR.TAU);
      ctx.strokeStyle = pal.emitterTrack;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      if (progress > 0.01) {
        ctx.beginPath();
        ctx.arc(0, 0, 14, -Math.PI * 0.5, -Math.PI * 0.5 + progress * _SR.TAU);
        ctx.strokeStyle = pTheme.mid;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Oriented bamboo & brass kakei water-spout barrel
      ctx.rotate(ang);

      _SR.roundedRectPath(ctx, -5, -5.5, 25, 11, 3.5);
      const spoutGrad = ctx.createLinearGradient(0, -5.5, 0, 5.5);
      spoutGrad.addColorStop(0, pal.emitterBrass);
      spoutGrad.addColorStop(0.5, pal.emitterBamboo);
      spoutGrad.addColorStop(1, pal.emitterBody);
      ctx.fillStyle = spoutGrad;
      ctx.fill();
      ctx.strokeStyle = pal.emitterBrass;
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // Dark rattan node bindings on bamboo spout
      ctx.strokeStyle = pal.goldPinBase;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(4, -5.2);
      ctx.lineTo(4, 5.2);
      ctx.moveTo(12, -5.2);
      ctx.lineTo(12, 5.2);
      ctx.stroke();

      // Hollow water-spout mouth + swelling nascent dewdrop pearl
      ctx.beginPath();
      ctx.ellipse(19.5, 0, 2.2, 4.0, 0, 0, _SR.TAU);
      ctx.fillStyle = pal.goldPinBase;
      ctx.fill();

      const dropR = 1.6 + Math.pow(progress, 1.4) * 4.4;
      ctx.beginPath();
      ctx.arc(20.5, 0, dropR, 0, _SR.TAU);
      ctx.fillStyle = pTheme.core;
      ctx.fill();

      ctx.restore();
    }
  }

  _drawLanterns(ctx, pal, lanterns, t) {
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      if (!l) continue;

      const x = Number(l.x) || 0;
      const y = Number(l.y) || 0;
      const baseR = Number.isFinite(l.radius) && l.radius > 0 ? l.radius : 36;
      const req = Math.max(1, Number(l.requiredHits) || 1);
      const cur = Math.max(0, Number(l.currentHits) || 0);
      const prog = _SR.clamp(cur / req, 0, 1);
      const isLit = Boolean(l.lit);
      const pulse = _SR.clamp(Number(l.pulse) || 0, 0, 1.2);
      const r = baseR * (1 + Math.sin(pulse * Math.PI) * 0.065);

      ctx.save();
      ctx.translate(x, y);

      // 1. Swaying Fūrin silk cord & Tanzaku paper wind-slip below lantern
      const swayAng = Math.sin(t * 2.15 + x * 0.025 + i) * (isLit ? 0.20 : 0.075);
      ctx.save();
      ctx.translate(0, r * 0.88);
      ctx.rotate(swayAng);

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 12);
      ctx.strokeStyle = pal.lanternCord;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Tiny brass clapper bead
      ctx.beginPath();
      ctx.arc(0, 5.5, 2.2, 0, _SR.TAU);
      ctx.fillStyle = pal.goldPrimary;
      ctx.fill();

      // Rectangular washi Tanzaku wind-slip
      _SR.roundedRectPath(ctx, -4.2, 12, 8.4, 19, 1.4);
      ctx.fillStyle = pal.lanternSlip;
      ctx.fill();
      ctx.strokeStyle = isLit ? pal.goldPrimary : pal.lanternTrack;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Tiny poetic vertical ink stroke on the tanzaku slip
      ctx.beginPath();
      ctx.moveTo(0, 15.5);
      ctx.lineTo(0, 27);
      ctx.strokeStyle = isLit ? pal.cinnabar : pal.inkMid;
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();

      // 2. Radiant golden bloom & rotating celestial ring when lit
      if (isLit || prog > 0.05) {
        const glowRadius = baseR * (1.45 + (isLit ? 1.15 : prog * 0.65));
        const halo = ctx.createRadialGradient(0, 0, baseR * 0.25, 0, 0, glowRadius);
        const coreAlpha = isLit ? 0.36 : prog * 0.18;
        halo.addColorStop(0, `rgba(244, 196, 102, ${coreAlpha.toFixed(3)})`);
        halo.addColorStop(0.55, `rgba(216, 148, 54, ${(coreAlpha * 0.45).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, glowRadius, 0, _SR.TAU);
        ctx.fill();
      }

      if (isLit) {
        ctx.save();
        ctx.rotate(t * 0.42);
        const celR = baseR + 12.5;
        ctx.beginPath();
        ctx.arc(0, 0, celR, 0, _SR.TAU);
        ctx.strokeStyle = pal.goldBright;
        ctx.lineWidth = 1.15;
        ctx.setLineDash([4, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = pal.goldSpecular;
        for (let q = 0; q < 4; q++) {
          const qa = (q / 4) * _SR.TAU;
          this._drawStarDiamond(ctx, Math.cos(qa) * celR, Math.sin(qa) * celR, 3.6);
        }
        ctx.restore();
      }

      // 3. Outer Hit-Progress Ring (currentHits / requiredHits)
      const progR = baseR + 6;
      ctx.beginPath();
      ctx.arc(0, 0, progR, 0, _SR.TAU);
      ctx.strokeStyle = pal.lanternTrack;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      if (prog > 0.005) {
        const startA = -Math.PI * 0.5;
        const endA = startA + prog * _SR.TAU;
        ctx.beginPath();
        ctx.arc(0, 0, progR, startA, endA);
        ctx.strokeStyle = isLit ? pal.goldBright : pal.goldPrimary;
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.stroke();

        if (!isLit) {
          ctx.fillStyle = pal.goldSpecular;
          ctx.beginPath();
          ctx.arc(Math.cos(endA) * progR, Math.sin(endA) * progR, 2.5, 0, _SR.TAU);
          ctx.fill();
        }
      }

      // Discrete hit-notch ticks when requiredHits > 1
      if (req > 1 && req <= 14) {
        for (let hIdx = 0; hIdx < req; hIdx++) {
          const ta = -Math.PI * 0.5 + (hIdx / req) * _SR.TAU;
          const earned = cur >= hIdx + 0.99;
          ctx.beginPath();
          ctx.arc(Math.cos(ta) * progR, Math.sin(ta) * progR, earned ? 2.1 : 1.4, 0, _SR.TAU);
          ctx.fillStyle = earned ? pal.goldSpecular : pal.lanternTrack;
          ctx.fill();
        }
      }

      // 4. Traditional paper-and-bronze Fūrin / Chōchin Spirit Lantern Globe
      const flicker = isLit ? 0.95 + 0.05 * Math.sin(t * 9.5 + i * 3.1) : 1;
      const bodyG = ctx.createRadialGradient(0, r * 0.08, r * 0.06, 0, 0, r);
      if (isLit) {
        bodyG.addColorStop(0, '#FFFDF2');
        bodyG.addColorStop(0.45, `rgba(248, 204, 108, ${flicker.toFixed(3)})`);
        bodyG.addColorStop(1, '#CE822C');
      } else if (prog > 0) {
        bodyG.addColorStop(0, _SR.lerp(0, 1, prog) > 0.5 ? '#FBF0D9' : pal.lanternUnlitCore);
        bodyG.addColorStop(0.55, `rgba(232, 178, 86, ${(0.18 + prog * 0.62).toFixed(3)})`);
        bodyG.addColorStop(1, pal.lanternUnlitEdge);
      } else {
        bodyG.addColorStop(0, pal.lanternUnlitCore);
        bodyG.addColorStop(1, pal.lanternUnlitEdge);
      }

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, _SR.TAU);
      ctx.fillStyle = bodyG;
      ctx.fill();
      ctx.strokeStyle = isLit ? pal.goldBright : pal.goldPrimary;
      ctx.lineWidth = isLit ? 2.0 : 1.3;
      ctx.stroke();

      // Delicate curved horizontal bamboo lantern ribs
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.87, 0, _SR.TAU);
      ctx.clip();
      ctx.strokeStyle = pal.lanternRib;
      ctx.lineWidth = 1.0;
      const ribOffsets = [-0.42, 0, 0.42];
      for (let rb = 0; rb < ribOffsets.length; rb++) {
        const ry = ribOffsets[rb] * r;
        ctx.beginPath();
        ctx.moveTo(-r, ry);
        ctx.quadraticCurveTo(0, ry + r * 0.16, r, ry);
        ctx.stroke();
      }
      ctx.restore();

      // Inner candle flame heart
      const flameScale = (0.42 + prog * 0.58) * (isLit ? (0.94 + 0.08 * Math.sin(t * 12 + i)) : 1);
      ctx.save();
      ctx.translate(0, r * 0.16);
      ctx.scale(flameScale, flameScale);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.46);
      ctx.quadraticCurveTo(r * 0.22, -r * 0.10, 0, r * 0.12);
      ctx.quadraticCurveTo(-r * 0.22, -r * 0.10, 0, -r * 0.46);
      ctx.closePath();
      ctx.fillStyle = isLit ? '#FFFDF6' : (prog > 0 ? pal.goldBright : 'rgba(198, 146, 58, 0.36)');
      ctx.fill();
      ctx.restore();

      // Bronze pagoda top canopy & bottom collar
      ctx.fillStyle = pal.lanternCap;
      ctx.strokeStyle = pal.goldPrimary;
      ctx.lineWidth = 1.1;

      // Top hanging ring
      ctx.beginPath();
      ctx.arc(0, -r * 0.98, 3.2, 0, _SR.TAU);
      ctx.stroke();

      // Top bronze cap
      ctx.beginPath();
      ctx.moveTo(-r * 0.50, -r * 0.74);
      ctx.quadraticCurveTo(0, -r * 0.98, r * 0.50, -r * 0.74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bottom bronze rim
      _SR.roundedRectPath(ctx, -r * 0.36, r * 0.75, r * 0.72, r * 0.15, 2.2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  _drawPearls(ctx, pal, pearls) {
    for (let i = 0; i < pearls.length; i++) {
      const p = pearls[i];
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      const r = Number.isFinite(p.radius) && p.radius > 0 ? p.radius : 8.5;
      const colorKey = PEARL_COLOR_SAFE(p.color);
      const pt = _SR.PEARL_THEMES[colorKey];

      // 1. Smooth tapered calligraphic ribbon trail
      if (Array.isArray(p.trail) && p.trail.length >= 2) {
        const chain = p.trail.concat([{ x: p.x, y: p.y }]);
        const n = chain.length;
        for (let k = 1; k < n; k++) {
          const pA = chain[k - 1];
          const pB = chain[k];
          if (!pA || !pB) continue;
          const segDist = Math.hypot(pB.x - pA.x, pB.y - pA.y);
          // Skip warp discontinuities across portals
          if (segDist > 95) continue;

          const u = k / (n - 1);
          const alpha = u * u * 0.52;
          const width = 0.8 + u * (r * 1.35);

          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.strokeStyle = `rgba(${pt.trailR}, ${pt.trailG}, ${pt.trailB}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = width;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }

      // 2. Luminous outer dewdrop halo
      const haloG = ctx.createRadialGradient(p.x, p.y, r * 0.25, p.x, p.y, r * 2.25);
      haloG.addColorStop(0, pt.halo);
      haloG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = haloG;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 2.25, 0, _SR.TAU);
      ctx.fill();

      // 3. 3D jewel / starlight dewdrop sphere
      const sphereG = ctx.createRadialGradient(
        p.x - r * 0.32,
        p.y - r * 0.32,
        r * 0.08,
        p.x,
        p.y,
        r
      );
      sphereG.addColorStop(0, pt.core);
      sphereG.addColorStop(0.56, pt.mid);
      sphereG.addColorStop(1, pt.rim);

      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, _SR.TAU);
      ctx.fillStyle = sphereG;
      ctx.fill();

      // Crisp specular highlight
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.arc(p.x - r * 0.32, p.y - r * 0.32, r * 0.26, 0, _SR.TAU);
      ctx.fill();

      // Celadon crystal 2x resonance aura when blessed by a Chime curtain
      if (p.chimeBoost) {
        ctx.strokeStyle = this.theme === 'urushi' ? '#9EE6FF' : '#3B82A0';
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 4.5, 0, _SR.TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  _updateAndDrawEffects(ctx, pal, dt) {
    // 1. Expanding ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.life += dt;
      if (rp.life < 0) continue;
      if (rp.life >= rp.maxLife) {
        this.ripples.splice(i, 1);
        continue;
      }
      const u = rp.life / rp.maxLife;
      const ease = 1 - Math.pow(1 - u, 2.4);
      const radius = _SR.lerp(rp.r0, rp.r1, ease);

      ctx.save();
      ctx.globalAlpha = (1 - u) * rp.alpha;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = Math.max(0.5, rp.lw * (1 - u * 0.65));
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, radius, 0, _SR.TAU);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Material particles (ink droplets, 24k gold leaf, bamboo leaves, lantern petals, charcoal dust)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life < 0) continue;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }

      const u = p.life / p.maxLife;
      const damp = Math.pow(p.drag || 0.96, dt * 60);
      p.vx *= damp;
      p.vy = p.vy * damp + (p.gravity || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.spin !== undefined) p.spin += (p.spinVel || 0) * dt;
      if (p.rot !== undefined) p.rot += (p.spinVel || 0) * 0.35 * dt;

      const alpha = Math.sin((1 - u) * Math.PI * 0.5);
      ctx.save();
      ctx.globalAlpha = _SR.clamp(alpha, 0, 1);
      ctx.translate(p.x, p.y);

      if (p.kind === 'gold_leaf') {
        ctx.rotate(p.rot || 0);
        const tumble = Math.max(0.2, Math.abs(Math.cos(p.spin || 0)));
        ctx.scale(tumble, 1);
        const s = p.size;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.78, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.78, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'bamboo_leaf') {
        ctx.rotate(p.rot || Math.atan2(p.vy, p.vx));
        const s = p.size;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(s, 0);
        ctx.quadraticCurveTo(0, -s * 0.42, -s, 0);
        ctx.quadraticCurveTo(0, s * 0.42, s, 0);
        ctx.fill();
      } else if (p.kind === 'petal') {
        ctx.rotate((p.rot || 0) + Math.sin(p.life * 5) * 0.25);
        const s = p.size * (1 - u * 0.25);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(s * 0.75, -s * 0.15, 0, s);
        ctx.quadraticCurveTo(-s * 0.75, -s * 0.15, 0, -s);
        ctx.fill();
      } else if (p.kind === 'dust') {
        const s = p.size * (0.75 + u * 0.95);
        ctx.globalAlpha *= 0.42;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, s, 0, _SR.TAU);
        ctx.fill();
      } else if (p.kind === 'ink_drop') {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.rotate(ang);
        const s = p.size * (1 - u * 0.35);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 1.25, s * 0.82, 0, 0, _SR.TAU);
        ctx.fill();
      } else {
        // cinnabar_spark & fallback
        const s = p.size * (1 - u * 0.5);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0.5, s), 0, _SR.TAU);
        ctx.fill();
      }

      ctx.restore();
    }

    // 3. Floating calligraphic pitch kanji (宮 / 商 / 角 / 徵 / 羽)
    for (let i = this.glyphs.length - 1; i >= 0; i--) {
      const g = this.glyphs[i];
      g.life += dt;
      if (g.life >= g.maxLife) {
        this.glyphs.splice(i, 1);
        continue;
      }
      const u = g.life / g.maxLife;
      const gy = g.y - u * 26;
      const alpha = u < 0.15 ? (u / 0.15) : Math.pow(1 - (u - 0.15) / 0.85, 1.5);
      const scale = 0.88 + Math.min(1, u * 4) * 0.16;

      ctx.save();
      ctx.translate(g.x, gy);
      ctx.scale(scale, scale);
      ctx.globalAlpha = _SR.clamp(alpha, 0, 1);
      ctx.font = `600 17px ${_SR.SERIF_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = pal.kanjiShadow;
      ctx.strokeText(g.text, 0, 0);
      ctx.fillStyle = g.color;
      ctx.fillText(g.text, 0, 0);
      ctx.restore();
    }
  }

  _drawTutorialGuide(ctx, pal, guide, clock) {
    if (!guide) return;
    const strokeList = Array.isArray(guide.strokes)
      ? guide.strokes
      : guide.stroke
        ? [guide.stroke]
        : [];

    const TOOL_NAMES = {
      bamboo: '墨竹',
      koto: '金繕',
      wind: '青嵐',
      bell: '朱印',
      taiko: '雷鼓',
      biwa: '琵琶',
      chime: '冰磬',
    };

    const colorForType = (type) => {
      if (type === 'wind') return pal.windLeaf || '#367A6B';
      if (type === 'bell') return pal.cinnabar || '#C84B31';
      if (type === 'taiko') return '#C96D2E';
      if (type === 'biwa') return this.theme === 'urushi' ? '#DF9254' : '#9C4D22';
      if (type === 'chime') return this.theme === 'urushi' ? '#8BD2EC' : '#4A89A8';
      return pal.goldPrimary || '#C6923A';
    };

    ctx.save();

    // 1. Animated dashed tracing guide path(s) (or bell/taiko target ring)
    for (let sIdx = 0; sIdx < strokeList.length; sIdx++) {
      const stroke = strokeList[sIdx];
      if (!stroke || !Array.isArray(stroke.points) || stroke.points.length === 0) continue;
      const strokeColor = colorForType(stroke.type);
      const toolLabel = TOOL_NAMES[stroke.type] || '墨竹';
      const pts = stroke.points;

      if (stroke.type === 'bell' || stroke.type === 'taiko') {
        const p0 = pts[0];
        const r = Number.isFinite(stroke.radius) ? stroke.radius : stroke.type === 'taiko' ? 44 : 36;
        const pulse = 0.5 + 0.5 * Math.sin(clock * 3.2 + sIdx);

        ctx.save();
        ctx.translate(p0.x, p0.y);
        ctx.globalAlpha = 0.4 + pulse * 0.25;
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = -clock * 22;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r + pulse * 6, 0, _SR.TAU);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = strokeColor;
        ctx.globalAlpha = 0.14 + pulse * 0.12;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.85, 0, _SR.TAU);
        ctx.fill();

        ctx.globalAlpha = 0.9;
        ctx.font = '600 13px "Hiragino Mincho ProN", "Noto Serif CJK JP", "Songti SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = pal.inkCore;
        ctx.fillText(`${toolLabel} · 點此落印`, 0, r + 20);
        ctx.restore();
      } else if (pts.length >= 2) {
        const segLens = [0];
        let totalLen = 0;
        for (let i = 1; i < pts.length; i++) {
          totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
          segLens.push(totalLen);
        }

        const sampleAt = (u) => {
          const target = _SR.clamp(u, 0, 1) * totalLen;
          for (let i = 1; i < segLens.length; i++) {
            if (target <= segLens[i] || i === segLens.length - 1) {
              const span = Math.max(1e-4, segLens[i] - segLens[i - 1]);
              const f = _SR.clamp((target - segLens[i - 1]) / span, 0, 1);
              return {
                x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f,
                y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f,
              };
            }
          }
          return pts[pts.length - 1];
        };

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = 0.16;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();

        ctx.globalAlpha = 0.76;
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -clock * 32;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
        ctx.setLineDash([]);

        const pStart = pts[0];
        const pEnd = pts[pts.length - 1];
        for (const [pt, label] of [
          [pStart, `${toolLabel} · 起筆`],
          [pEnd, '收筆'],
        ]) {
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = pal.bgMid;
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 6, 0, _SR.TAU);
          ctx.fill();
          ctx.stroke();

          ctx.font = '600 12px "Hiragino Mincho ProN", "Noto Serif CJK JP", "Songti SC", serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = pal.inkCore;
          ctx.globalAlpha = 0.85;
          ctx.fillText(label, pt.x, pt.y - 11);
        }

        const cycle = ((clock + sIdx * 0.35) * 0.48) % 1.25;
        const progress = _SR.clamp(cycle / 0.92, 0, 1);
        const orbAlpha = cycle <= 0.92 ? Math.sin(progress * Math.PI) : 0;
        if (orbAlpha > 0.02) {
          const head = sampleAt(progress);
          const orbR = 11 + (1 - orbAlpha) * 5;
          const grad = ctx.createRadialGradient(head.x, head.y, 2, head.x, head.y, orbR * 2.2);
          grad.addColorStop(0, pal.cinnabar || '#C84B31');
          grad.addColorStop(0.45, strokeColor);
          grad.addColorStop(1, 'rgba(0,0,0,0)');

          ctx.globalAlpha = orbAlpha * 0.85;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(head.x, head.y, orbR * 2.2, 0, _SR.TAU);
          ctx.fill();

          ctx.globalAlpha = orbAlpha * 0.95;
          ctx.fillStyle = '#FAF6EE';
          ctx.strokeStyle = pal.cinnabar || '#C84B31';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(head.x, head.y, 5.5, 0, _SR.TAU);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 2. Diegetic world callout labels (e.g., Chapter 1 Spout, Dry Stone, Lantern)
    if (Array.isArray(guide.callouts) && guide.callouts.length > 0) {
      const isUrushi = this.theme === 'urushi';
      const pillBg = isUrushi ? 'rgba(20, 24, 30, 0.82)' : 'rgba(250, 246, 238, 0.88)';
      const pillBorder = isUrushi ? 'rgba(234, 185, 92, 0.38)' : 'rgba(120, 96, 62, 0.32)';

      for (let i = 0; i < guide.callouts.length; i++) {
        const c = guide.callouts[i];
        const lx = c.x + (c.dx || 0);
        const ly = c.y + (c.dy || 0);

        ctx.save();
        // Delicate hairline leader from element to label
        ctx.strokeStyle = pillBorder;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(lx, ly);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = '600 13px "Hiragino Mincho ProN", "Noto Serif CJK JP", "Songti SC", serif';
        const textW = ctx.measureText(c.title).width;
        const padX = 10;
        const boxW = textW + padX * 2;
        const boxH = 26;
        const bx = lx - boxW * 0.5;
        const by = ly - boxH * 0.5;

        ctx.fillStyle = pillBg;
        ctx.strokeStyle = pillBorder;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx, by, boxW, boxH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = pal.inkCore;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.title, lx, ly + 0.5);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  _drawInteractionOverlay(ctx, pal, ui, clock) {
    if (!ui) return;

    // 0. Diegetic onboarding ghost stroke & Chapter 1 world callouts
    if (ui.tutorialGuide && !ui.draftStroke) {
      this._drawTutorialGuide(ctx, pal, ui.tutorialGuide, clock);
    }

    // 1. Draft stroke artistic preview + floating pitch & ink-cost badge
    const draft = ui.draftStroke;
    if (draft && Array.isArray(draft.points) && draft.points.length > 0) {
      const isValid = draft.valid !== false;
      const tint = isValid ? null : pal.cinnabar;

      if (draft.type === 'bell') {
        this._drawBellStroke(
          ctx,
          pal,
          { points: draft.points, radius: draft.radius || 34, pulse: 0 },
          clock,
          true,
          tint
        );
      } else if (draft.type === 'taiko') {
        this._drawTaikoStroke(
          ctx,
          pal,
          { points: draft.points, radius: draft.radius || 38, pulse: 0 },
          clock,
          true,
          tint
        );
      } else if (draft.points.length >= 2) {
        if (draft.type === 'bamboo') {
          this._drawBambooStroke(ctx, pal, draft, clock, true, tint);
        } else if (draft.type === 'koto') {
          this._drawKotoStroke(ctx, pal, draft, clock, true, tint);
        } else if (draft.type === 'biwa') {
          this._drawBiwaStroke(ctx, pal, draft, clock, true, tint);
        } else if (draft.type === 'wind') {
          this._drawWindStroke(ctx, pal, draft, clock, true, tint);
        } else if (draft.type === 'chime') {
          this._drawChimeStroke(ctx, pal, draft, clock, true, tint);
        }
      }

      this._drawDraftBadge(ctx, pal, draft, isValid);
    }

    // 2. Soft circular brush-eraser reticle
    if (
      ui.activeTool === 'erase' &&
      ui.hoverWorld &&
      Number.isFinite(ui.hoverWorld.x) &&
      Number.isFinite(ui.hoverWorld.y) &&
      ui.hoverWorld.inside !== false
    ) {
      const hx = ui.hoverWorld.x;
      const hy = ui.hoverWorld.y;
      const erR = 26;

      ctx.save();
      ctx.translate(hx, hy);

      const eg = ctx.createRadialGradient(0, 0, 4, 0, 0, erR);
      eg.addColorStop(0, 'rgba(200, 75, 49, 0.05)');
      eg.addColorStop(1, 'rgba(200, 75, 49, 0.16)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(0, 0, erR, 0, _SR.TAU);
      ctx.fill();

      ctx.rotate(clock * 0.6);
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = pal.cinnabar;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, erR, 0, _SR.TAU);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = pal.cinnabar;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.moveTo(0, -4);
      ctx.lineTo(0, 4);
      ctx.stroke();

      ctx.restore();
    }
  }

  _drawDraftBadge(ctx, pal, draft, isValid) {
    const pts = draft.points;
    const anchor = pts[pts.length - 1];
    if (!anchor || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) return;

    const pitchParts = [];
    if (draft.pitchGlyph) pitchParts.push(String(draft.pitchGlyph));
    if (draft.pitchNote) pitchParts.push(String(draft.pitchNote));
    const pitchLabel = pitchParts.join(' · ');

    const hasCost = typeof draft.cost === 'number' && Number.isFinite(draft.cost);
    const costLabel = hasCost ? `-${Math.round(draft.cost)} 墨` : '';

    if (!pitchLabel && !costLabel) return;

    ctx.save();
    ctx.font = `600 13px ${_SR.SERIF_STACK}`;
    const pitchW = pitchLabel ? ctx.measureText(pitchLabel).width : 0;
    ctx.font = `500 12px ${_SR.SANS_STACK}`;
    const costW = costLabel ? ctx.measureText(costLabel).width : 0;

    const hasDivider = Boolean(pitchLabel && costLabel);
    const padX = 10;
    const dividerGap = hasDivider ? 16 : 0;
    const boxW = Math.ceil(padX * 2 + pitchW + costW + dividerGap);
    const boxH = 26;

    const offsetY = draft.type === 'bell' ? -((draft.radius || 34) + 24) : -28;
    const bx = _SR.clamp(anchor.x + 14, 12, _SR.WORLD_W - boxW - 12);
    const by = _SR.clamp(anchor.y + offsetY, 12, _SR.WORLD_H - boxH - 12);

    // Subtle paper tag shadow
    _SR.roundedRectPath(ctx, bx + 1.5, by + 2.5, boxW, boxH, 4);
    ctx.fillStyle = pal.stoneShadow;
    ctx.fill();

    // Washi / Urushi calligraphy slip cartouche
    _SR.roundedRectPath(ctx, bx, by, boxW, boxH, 4);
    ctx.fillStyle = isValid ? pal.badgeBg : pal.badgeInvalidBg;
    ctx.fill();
    ctx.strokeStyle = isValid ? pal.badgeBorder : pal.badgeInvalidBorder;
    ctx.lineWidth = 1.15;
    ctx.stroke();

    let cursorX = bx + padX;
    const midY = by + boxH * 0.5 + 0.5;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    if (pitchLabel) {
      ctx.font = `600 13px ${_SR.SERIF_STACK}`;
      ctx.fillStyle = isValid ? pal.badgeText : pal.badgeInvalidText;
      ctx.fillText(pitchLabel, cursorX, midY);
      cursorX += pitchW;
    }

    if (hasDivider) {
      const divX = cursorX + 8;
      ctx.beginPath();
      ctx.moveTo(divX, by + 6);
      ctx.lineTo(divX, by + boxH - 6);
      ctx.strokeStyle = isValid ? pal.badgeBorder : pal.badgeInvalidBorder;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      cursorX += 16;
    }

    if (costLabel) {
      ctx.font = `500 12px ${_SR.SANS_STACK}`;
      ctx.fillStyle = isValid ? pal.badgeSub : pal.badgeInvalidText;
      ctx.fillText(costLabel, cursorX, midY);
    }

    ctx.restore();
  }

  renderOscilloscope(oscCanvas, waveformUint8Array) {
    if (!oscCanvas || !oscCanvas.getContext) return;
    const octx = oscCanvas.getContext('2d');
    if (!octx) return;

    const w = oscCanvas.width || 72;
    const h = oscCanvas.height || 24;
    const midY = h * 0.5;
    const pal = _SR.PALETTES[this.theme];

    octx.clearRect(0, 0, w, h);

    // Subtle horizon baseline
    octx.beginPath();
    octx.moveTo(2, midY);
    octx.lineTo(w - 2, midY);
    octx.strokeStyle = pal.oscIdle;
    octx.lineWidth = 0.85;
    octx.stroke();

    if (!waveformUint8Array || typeof waveformUint8Array.length !== 'number' || waveformUint8Array.length < 2) {
      return;
    }

    const len = waveformUint8Array.length;
    let maxDev = 0;
    for (let i = 0; i < len; i += 2) {
      const dev = Math.abs((waveformUint8Array[i] - 128) / 128);
      if (dev > maxDev) maxDev = dev;
    }

    const amp = h * 0.44;
    const stepCount = Math.min(48, len);
    const pts = [];
    for (let s = 0; s < stepCount; s++) {
      const u = s / (stepCount - 1);
      const bufIdx = Math.min(len - 1, Math.floor(u * (len - 1)));
      const norm = (waveformUint8Array[bufIdx] - 128) / 128;
      // Sine window taper at edges so calligraphic wave meets both borders cleanly
      const env = Math.sin(u * Math.PI);
      const y = midY + norm * amp * env;
      pts.push({ x: 2 + u * (w - 4), y });
    }

    const traceWave = () => {
      octx.beginPath();
      octx.moveTo(pts[0].x, pts[0].y);
      for (let i = 0; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) * 0.5;
        const my = (pts[i].y + pts[i + 1].y) * 0.5;
        octx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      octx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    };

    if (maxDev > 0.015) {
      traceWave();
      octx.strokeStyle = pal.oscGlow;
      octx.lineWidth = 3.2;
      octx.lineCap = 'round';
      octx.stroke();
    }

    traceWave();
    octx.strokeStyle = maxDev > 0.01 ? pal.goldPrimary : pal.oscLine;
    octx.lineWidth = 1.45;
    octx.lineCap = 'round';
    octx.stroke();
  }
}

function PEARL_COLOR_SAFE(c) {
  if (c === 'jade' || c === 'cinnabar' || c === 'gold') return c;
  return 'gold';
}
