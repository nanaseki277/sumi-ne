// 墨音 · SUMI-NE — Sub-stepped 2D Musical Physics Engine
// Zero external dependencies; pure ES module.

export const WORLD_WIDTH = 1200;
export const WORLD_HEIGHT = 750;

export const TOOL_INK_COST = {
  bamboo: 1.0,
  koto: 1.15,
  wind: 0.85,
  bell: 90,
  taiko: 95,
  biwa: 1.05,
  chime: 0.65,
};

const PHYS_SUBSTEPS = 4;
const PHYS_MAX_DT = 0.033;
const PHYS_BASE_GRAVITY = 340;
const PHYS_PEARL_RADIUS = 8.5;
const PHYS_MAX_PEARLS = 36;
const PHYS_MAX_TRAIL = 18;
const PHYS_MAX_SPEED = 880;

const PHYS_BAMBOO_THICKNESS = 7;
const PHYS_BAMBOO_RESTITUTION = 0.82;
const PHYS_BAMBOO_MIN_BOUNCE = 190;

const PHYS_KOTO_THICKNESS = 4.5;
const PHYS_KOTO_MIN_LEN = 36;
const PHYS_KOTO_RESTITUTION = 0.95;
const PHYS_KOTO_MIN_BOUNCE = 240;
const PHYS_KOTO_NODES = 24;
const PHYS_KOTO_WAVE_SCALE = 10.0;

const PHYS_WIND_RADIUS = 38;
const PHYS_WIND_FLOW_FORCE = 520;
const PHYS_WIND_TARGET_SPEED = 335;
const PHYS_WIND_SUSTAIN_INTERVAL = 0.28;

const PHYS_BELL_MIN_RADIUS = 24;
const PHYS_BELL_MAX_RADIUS = 56;
const PHYS_BELL_MIN_BOUNCE = 330;

const PHYS_LANTERN_DEFAULT_RADIUS = 36;
const PHYS_LANTERN_COOLDOWN = 0.18;
const PHYS_PORTAL_DEFAULT_RADIUS = 28;
const PHYS_PORTAL_COOLDOWN = 0.35;
const PHYS_STROKE_BOUNCE_COOLDOWN = 0.065;

function physClamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function physPan(x) {
  return physClamp((x / WORLD_WIDTH) * 2 - 1, -1, 1);
}

function physLengthToPitchNorm(lengthPx, minLen = 40, maxLen = 420) {
  if (!Number.isFinite(lengthPx)) return 0.5;
  return physClamp(1 - (lengthPx - minLen) / (maxLen - minLen), 0, 1);
}

function physBellRadiusToPitchNorm(radius) {
  const r = physClamp(radius, PHYS_BELL_MIN_RADIUS, PHYS_BELL_MAX_RADIUS);
  const t = (PHYS_BELL_MAX_RADIUS - r) / (PHYS_BELL_MAX_RADIUS - PHYS_BELL_MIN_RADIUS);
  return 0.15 + t * (0.85 - 0.15);
}

function physSanitizePoints(points) {
  if (!Array.isArray(points)) return [];
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    if (out.length > 0) {
      const prev = out[out.length - 1];
      if (Math.hypot(p.x - prev.x, p.y - prev.y) < 0.5) continue;
    }
    out.push({ x: p.x, y: p.y });
  }
  return out;
}

function physPolylineLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return len;
}

function physSmoothAndResample(rawPoints, stepPx = 12) {
  const clean = physSanitizePoints(rawPoints);
  if (clean.length < 2) return clean;

  // One gentle Chaikin smoothing pass while preserving exact start and end points
  let smoothed = clean;
  if (clean.length >= 3) {
    const next = [clean[0]];
    for (let i = 0; i < clean.length - 1; i++) {
      const a = clean[i];
      const b = clean[i + 1];
      if (i > 0) {
        next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      }
      if (i < clean.length - 2) {
        next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
      }
    }
    next.push(clean[clean.length - 1]);
    smoothed = next;
  }

  const totalLen = physPolylineLength(smoothed);
  if (totalLen <= stepPx) {
    return [
      { x: smoothed[0].x, y: smoothed[0].y },
      { x: smoothed[smoothed.length - 1].x, y: smoothed[smoothed.length - 1].y },
    ];
  }

  const count = Math.max(2, Math.round(totalLen / stepPx));
  const spacing = totalLen / count;
  const resampled = [{ x: smoothed[0].x, y: smoothed[0].y }];

  let segIdx = 0;
  let segStartDist = 0;
  let segLen = Math.hypot(
    smoothed[1].x - smoothed[0].x,
    smoothed[1].y - smoothed[0].y
  );

  for (let k = 1; k < count; k++) {
    const target = k * spacing;
    while (segIdx < smoothed.length - 2 && segStartDist + segLen < target) {
      segStartDist += segLen;
      segIdx++;
      segLen = Math.hypot(
        smoothed[segIdx + 1].x - smoothed[segIdx].x,
        smoothed[segIdx + 1].y - smoothed[segIdx].y
      );
    }
    const t = segLen > 1e-6 ? physClamp((target - segStartDist) / segLen, 0, 1) : 0;
    const a = smoothed[segIdx];
    const b = smoothed[segIdx + 1];
    resampled.push({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    });
  }

  const endPt = smoothed[smoothed.length - 1];
  resampled.push({ x: endPt.x, y: endPt.y });
  return resampled;
}

function physBuildSegments(pts) {
  const segs = [];
  let cum = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-5) continue;
    segs.push({
      ax: a.x,
      ay: a.y,
      bx: b.x,
      by: b.y,
      tx: dx / len,
      ty: dy / len,
      len,
      startLen: cum,
    });
    cum += len;
  }
  return { segs, totalLen: cum };
}

function physClosestOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-8) {
    return { x: ax, y: ay, t: 0, distSq: (px - ax) * (px - ax) + (py - ay) * (py - ay) };
  }
  const t = physClamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = px - cx;
  const dy = py - cy;
  return { x: cx, y: cy, t, distSq: dx * dx + dy * dy };
}

function physSegmentIntersection(p0x, p0y, p1x, p1y, q0x, q0y, q1x, q1y) {
  const rx = p1x - p0x;
  const ry = p1y - p0y;
  const sx = q1x - q0x;
  const sy = q1y - q0y;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-8) return null;
  const qpx = q0x - p0x;
  const qpy = q0y - p0y;
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * ry - qpy * rx) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return {
      x: p0x + t * rx,
      y: p0y + t * ry,
      t,
      u,
    };
  }
  return null;
}

export class PhysicsWorld {
  constructor() {
    this.mode = 'journey';
    this.gravityScale = 1.0;
    this.sandboxBpm = 72;

    this.emitters = [];
    this.pearls = [];
    this.strokes = [];
    this.lanterns = [];
    this.stones = [];
    this.vortices = [];
    this.portals = [];

    this.allowedTools = ['bamboo', 'koto', 'wind', 'bell'];
    this.inkUsed = 0;
    this.inkBudget = 600;
    this.starThresholds = [600, 450, 320];

    this.levelWon = false;
    this.winTimer = 0;
    this.time = 0;
    this.currentLevel = null;

    this._nextStrokeId = 1;
    this._nextPearlId = 1;
    this._pendingEvents = [];
  }

  loadLevel(levelDef) {
    if (!levelDef) return;
    this.mode = 'journey';
    this.currentLevel = levelDef;
    this.gravityScale = Number.isFinite(levelDef.gravityScale) ? levelDef.gravityScale : 1.0;
    this.inkBudget = Number.isFinite(levelDef.inkBudget) ? levelDef.inkBudget : 600;
    this.starThresholds = Array.isArray(levelDef.starThresholds) && levelDef.starThresholds.length >= 3
      ? [...levelDef.starThresholds]
      : [this.inkBudget, Math.round(this.inkBudget * 0.78), Math.round(this.inkBudget * 0.58)];
    this.allowedTools = Array.isArray(levelDef.allowedTools) && levelDef.allowedTools.length > 0
      ? [...levelDef.allowedTools]
      : ['bamboo', 'koto', 'wind', 'bell'];

    this.strokes = [];
    this.pearls = [];
    this.inkUsed = 0;
    this.levelWon = false;
    this.winTimer = 0;
    this.time = 0;
    this._pendingEvents = [];

    this._loadEnvironment(levelDef, false);
  }

  loadSandboxPreset(presetDef) {
    this.mode = 'sandbox';
    this.currentLevel = presetDef || null;
    this.inkBudget = Infinity;
    this.inkUsed = 0;
    this.starThresholds = [Infinity, Infinity, Infinity];
    this.allowedTools = ['bamboo', 'koto', 'wind', 'bell'];

    this.sandboxBpm = Number.isFinite(presetDef?.bpm) ? physClamp(presetDef.bpm, 20, 240) : 72;
    const rawGrav = presetDef?.gravityScale;
    this.gravityScale = Number.isFinite(rawGrav)
      ? (rawGrav > 5 ? rawGrav / 100 : rawGrav)
      : 1.0;

    this.strokes = [];
    this.pearls = [];
    this.levelWon = false;
    this.winTimer = 0;
    this.time = 0;
    this._pendingEvents = [];

    this._loadEnvironment(presetDef || {}, true);

    if (Array.isArray(presetDef?.strokes)) {
      for (let i = 0; i < presetDef.strokes.length; i++) {
        this.addStroke(presetDef.strokes[i]);
      }
    }
  }

  _loadEnvironment(def, isSandbox) {
    const rawEmitters = Array.isArray(def.emitters) ? def.emitters : [];
    const baseBeat = 60 / this.sandboxBpm;

    this.emitters = rawEmitters.map((em, idx) => {
      const rhythmRatio = Number.isFinite(em.rhythmRatio)
        ? em.rhythmRatio
        : (isSandbox && rawEmitters.length > 1 ? 1 + idx * 0.12 : 1.0);
      const interval = isSandbox
        ? baseBeat * rhythmRatio
        : (Number.isFinite(em.interval) && em.interval > 0.15 ? em.interval : 1.35);
      // Stagger initial spawn timers so drops start smoothly almost right away
      // and weave polyrhythmic offsets across multiple emitters
      const phaseLead = isSandbox
        ? Math.min(interval * 0.92, 0.06 + idx * (baseBeat / Math.max(1, rawEmitters.length) + 0.09))
        : Math.min(interval * 0.88, 0.18 + idx * 0.34);
      const timer = Math.max(0, interval - phaseLead);

      return {
        id: em.id ?? `em_${idx + 1}`,
        x: em.x,
        y: em.y,
        angle: Number.isFinite(em.angle) ? em.angle : Math.PI * 0.5,
        speed: Number.isFinite(em.speed) ? em.speed : 210,
        interval,
        timer,
        progress: interval > 0 ? timer / interval : 0,
        color: em.color || 'gold',
        rhythmRatio,
      };
    });

    const rawLanterns = Array.isArray(def.lanterns) ? def.lanterns : [];
    this.lanterns = rawLanterns.map((ln, idx) => ({
      id: ln.id ?? `ln_${idx + 1}`,
      x: ln.x,
      y: ln.y,
      radius: Number.isFinite(ln.radius) ? ln.radius : PHYS_LANTERN_DEFAULT_RADIUS,
      requiredHits: Math.max(1, Number.isFinite(ln.requiredHits) ? ln.requiredHits : 3),
      currentHits: 0,
      decayRate: Number.isFinite(ln.decayRate) && ln.decayRate > 0 ? ln.decayRate : 0,
      harmonicIndex: Number.isFinite(ln.harmonicIndex) ? ln.harmonicIndex : idx,
      lit: false,
      pulse: 0,
    }));

    const rawStones = Array.isArray(def.stones) ? def.stones : [];
    this.stones = rawStones.map((st, idx) => {
      if (Number.isFinite(st.w) && Number.isFinite(st.h)) {
        return {
          id: st.id ?? `stone_${idx + 1}`,
          x: st.x,
          y: st.y,
          w: st.w,
          h: st.h,
          r: Number.isFinite(st.r) ? st.r : Math.min(16, Math.min(st.w, st.h) * 0.35),
        };
      }
      return {
        id: st.id ?? `stone_${idx + 1}`,
        x: st.x,
        y: st.y,
        radius: Number.isFinite(st.radius) ? st.radius : 30,
      };
    });

    const rawVortices = Array.isArray(def.vortices) ? def.vortices : [];
    this.vortices = rawVortices.map((vx, idx) => ({
      id: vx.id ?? `vortex_${idx + 1}`,
      x: vx.x,
      y: vx.y,
      radius: Number.isFinite(vx.radius) ? vx.radius : 110,
      strength: Number.isFinite(vx.strength) ? vx.strength : 540,
      clockwise: vx.clockwise !== false,
    }));

    const rawPortals = Array.isArray(def.portals) ? def.portals : [];
    this.portals = rawPortals.map((pt, idx) => ({
      id: pt.id ?? `portal_${idx + 1}`,
      ax: pt.ax,
      ay: pt.ay,
      bx: pt.bx,
      by: pt.by,
      radius: Number.isFinite(pt.radius) ? pt.radius : PHYS_PORTAL_DEFAULT_RADIUS,
    }));
  }

  setSandboxParams({ bpm, gravityScale } = {}) {
    if (Number.isFinite(bpm) && bpm > 0) {
      this.sandboxBpm = physClamp(bpm, 20, 240);
      if (this.mode === 'sandbox') {
        const baseBeat = 60 / this.sandboxBpm;
        for (let i = 0; i < this.emitters.length; i++) {
          const em = this.emitters[i];
          const ratio = Number.isFinite(em.rhythmRatio)
            ? em.rhythmRatio
            : (this.emitters.length > 1 ? 1 + i * 0.12 : 1.0);
          const prevInterval = em.interval > 0 ? em.interval : baseBeat;
          const phaseFrac = physClamp(em.timer / prevInterval, 0, 0.995);
          em.interval = baseBeat * ratio;
          em.timer = phaseFrac * em.interval;
          em.progress = phaseFrac;
        }
      }
    }

    if (Number.isFinite(gravityScale) && gravityScale > 0) {
      const scaled = gravityScale > 5 ? gravityScale / 100 : gravityScale;
      this.gravityScale = physClamp(scaled, 0.1, 2.5);
    }
  }

  computeStrokeCost(type, points, radius) {
    if (!type || !Object.prototype.hasOwnProperty.call(TOOL_INK_COST, type)) {
      return 0;
    }
    if (type === 'bell' || type === 'taiko') {
      const minR = type === 'taiko' ? 26 : PHYS_BELL_MIN_RADIUS;
      const maxR = type === 'taiko' ? 64 : PHYS_BELL_MAX_RADIUS;
      const r = physClamp(
        Number.isFinite(radius) ? radius : (type === 'taiko' ? 38 : 36),
        minR,
        maxR
      );
      return Math.max(1, Math.round(TOOL_INK_COST[type] * (r / 36)));
    }

    const clean = physSanitizePoints(points);
    if (clean.length < 2) return 0;

    if (type === 'koto' || type === 'biwa') {
      const p0 = clean[0];
      const p1 = clean[clean.length - 1];
      const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      if (len < 1) return 0;
      return Math.max(1, Math.round(len * TOOL_INK_COST[type]));
    }

    const resampled = physSmoothAndResample(clean, 12);
    const len = physPolylineLength(resampled);
    if (len < 1) return 0;
    return Math.max(1, Math.round(len * TOOL_INK_COST[type]));
  }

  addStroke(strokeInput) {
    if (!strokeInput || typeof strokeInput !== 'object') return null;
    const { type } = strokeInput;
    if (!type || !Object.prototype.hasOwnProperty.call(TOOL_INK_COST, type)) return null;

    if (
      this.mode === 'journey' &&
      Array.isArray(this.allowedTools) &&
      this.allowedTools.length > 0 &&
      !this.allowedTools.includes(type)
    ) {
      return null;
    }

    const rawPoints = Array.isArray(strokeInput.points)
      ? strokeInput.points
      : (Number.isFinite(strokeInput.x) && Number.isFinite(strokeInput.y)
        ? [{ x: strokeInput.x, y: strokeInput.y }]
        : []);

    const cost = this.computeStrokeCost(type, rawPoints, strokeInput.radius);
    if (cost <= 0) return null;

    if (this.mode === 'journey' && Number.isFinite(this.inkBudget)) {
      if (this.inkUsed + cost > this.inkBudget) {
        return null;
      }
    }

    let stroke = null;

    if (type === 'bell' || type === 'taiko') {
      const clean = physSanitizePoints(rawPoints);
      if (clean.length < 1) return null;
      const center = { x: clean[0].x, y: clean[0].y };
      const minR = type === 'taiko' ? 26 : PHYS_BELL_MIN_RADIUS;
      const maxR = type === 'taiko' ? 64 : PHYS_BELL_MAX_RADIUS;
      const r = physClamp(
        Number.isFinite(strokeInput.radius) ? strokeInput.radius : (type === 'taiko' ? 38 : 34),
        minR,
        maxR
      );
      stroke = {
        id: `st_${this._nextStrokeId++}`,
        type,
        points: [center],
        x: center.x,
        y: center.y,
        radius: r,
        cost,
        length: 0,
        pitchNorm: physBellRadiusToPitchNorm(r),
        pulse: 0,
        vibration: 0,
        createdAt: this.time,
      };
    } else if (type === 'koto' || type === 'biwa') {
      const clean = physSanitizePoints(rawPoints);
      if (clean.length < 2) return null;
      const p0 = { x: clean[0].x, y: clean[0].y };
      const p1 = { x: clean[clean.length - 1].x, y: clean[clean.length - 1].y };
      const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      if (len < PHYS_KOTO_MIN_LEN) return null;
      const { segs } = physBuildSegments([p0, p1]);
      stroke = {
        id: `st_${this._nextStrokeId++}`,
        type,
        points: [p0, p1],
        ax: p0.x,
        ay: p0.y,
        bx: p1.x,
        by: p1.y,
        thickness: type === 'biwa' ? 6 : PHYS_KOTO_THICKNESS,
        restitution: type === 'biwa' ? 0.74 : PHYS_KOTO_RESTITUTION,
        minBounce: type === 'biwa' ? 175 : PHYS_KOTO_MIN_BOUNCE,
        cost,
        length: len,
        pitchNorm: physLengthToPitchNorm(len),
        wave: new Float32Array(PHYS_KOTO_NODES),
        waveVel: new Float32Array(PHYS_KOTO_NODES),
        vibration: 0,
        hitPoint: null,
        createdAt: this.time,
        _segs: segs,
      };
    } else if (type === 'bamboo' || type === 'chime') {
      const pts = physSmoothAndResample(rawPoints, 12);
      if (pts.length < 2) return null;
      const { segs, totalLen } = physBuildSegments(pts);
      if (totalLen < 20 || segs.length === 0) return null;
      stroke = {
        id: `st_${this._nextStrokeId++}`,
        type,
        points: pts,
        thickness: type === 'chime' ? 9 : PHYS_BAMBOO_THICKNESS,
        restitution: PHYS_BAMBOO_RESTITUTION,
        minBounce: PHYS_BAMBOO_MIN_BOUNCE,
        passThrough: type === 'chime',
        cost,
        length: totalLen,
        pitchNorm: physLengthToPitchNorm(totalLen),
        vibration: 0,
        vibrationPhase: 0,
        hitPoint: null,
        createdAt: this.time,
        _segs: segs,
      };
    } else if (type === 'wind') {
      const pts = physSmoothAndResample(rawPoints, 14);
      if (pts.length < 2) return null;
      const { segs, totalLen } = physBuildSegments(pts);
      if (totalLen < 24 || segs.length === 0) return null;
      stroke = {
        id: `st_${this._nextStrokeId++}`,
        type: 'wind',
        points: pts,
        corridorRadius: PHYS_WIND_RADIUS,
        radius: PHYS_WIND_RADIUS,
        flowForce: PHYS_WIND_FLOW_FORCE,
        cost,
        length: totalLen,
        pitchNorm: physLengthToPitchNorm(totalLen),
        vibration: 0,
        createdAt: this.time,
        _segs: segs,
      };
    }

    if (!stroke) return null;
    this.strokes.push(stroke);
    this._recalcInk();
    return stroke;
  }

  removeStrokeAt(x, y, hitRadius = 26) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || this.strokes.length === 0) {
      return null;
    }

    let bestIdx = -1;
    let bestMargin = Infinity;

    for (let i = this.strokes.length - 1; i >= 0; i--) {
      const st = this.strokes[i];
      if (st.type === 'bell' || st.type === 'taiko') {
        const d = Math.hypot(x - st.x, y - st.y);
        const threshold = st.radius + hitRadius * 0.55;
        if (d <= threshold && d - st.radius < bestMargin) {
          bestMargin = d - st.radius;
          bestIdx = i;
        }
      } else {
        const extra = st.type === 'wind' ? 14 : (st.thickness || 6);
        const thresholdSq = (hitRadius + extra) * (hitRadius + extra);
        let minDistSq = Infinity;
        const segs = st._segs || [];
        for (let k = 0; k < segs.length; k++) {
          const s = segs[k];
          const cp = physClosestOnSegment(x, y, s.ax, s.ay, s.bx, s.by);
          if (cp.distSq < minDistSq) minDistSq = cp.distSq;
        }
        if (minDistSq <= thresholdSq) {
          const d = Math.sqrt(minDistSq);
          if (d < bestMargin) {
            bestMargin = d;
            bestIdx = i;
          }
        }
      }
    }

    if (bestIdx === -1) return null;
    const [removed] = this.strokes.splice(bestIdx, 1);
    this._recalcInk();
    return removed;
  }

  undoStroke() {
    if (this.strokes.length === 0) return null;
    const popped = this.strokes.pop();
    this._recalcInk();
    return popped;
  }

  clearStrokes() {
    this.strokes = [];
    this.inkUsed = 0;
  }

  clearPearls() {
    this.pearls = [];
  }

  spawnBurst() {
    for (let i = 0; i < this.emitters.length; i++) {
      const em = this.emitters[i];
      this._spawnPearlFromEmitter(em, this._pendingEvents);
      em.timer = em.interval * 0.55;
      em.progress = 0.55;
    }
  }

  _recalcInk() {
    let total = 0;
    for (let i = 0; i < this.strokes.length; i++) {
      total += this.strokes[i].cost || 0;
    }
    this.inkUsed = total;
  }

  getInkUsed() {
    return this.inkUsed;
  }

  getInkBudget() {
    return this.inkBudget;
  }

  getStarCount() {
    if (!Number.isFinite(this.inkBudget)) return 3;
    const [, max2Star, max3Star] = this.starThresholds;
    if (Number.isFinite(max3Star) && this.inkUsed <= max3Star) return 3;
    if (Number.isFinite(max2Star) && this.inkUsed <= max2Star) return 2;
    return 1;
  }

  _spawnPearlFromEmitter(em, events) {
    if (this.pearls.length >= PHYS_MAX_PEARLS) {
      this.pearls.shift();
    }
    const vx = Math.cos(em.angle) * em.speed;
    const vy = Math.sin(em.angle) * em.speed;
    const pearl = {
      id: this._nextPearlId++,
      x: em.x,
      y: em.y,
      vx,
      vy,
      radius: PHYS_PEARL_RADIUS,
      color: em.color || 'gold',
      age: 0,
      trail: [{ x: em.x, y: em.y }],
      portalCooldown: 0,
      lanternCooldowns: Object.create(null),
      lanternInside: Object.create(null),
      strokeCooldowns: Object.create(null),
      windTimers: Object.create(null),
    };
    this.pearls.push(pearl);

    if (events) {
      events.push({
        type: 'spawn',
        x: em.x,
        y: em.y,
        vx,
        vy,
        velocity: 0.42,
        pitchNorm: 0.6,
        pan: physPan(em.x),
      });
    }
    return pearl;
  }

  _exciteKotoWave(stroke, frac, impactSpeed, sideSign) {
    const wave = stroke.wave;
    const waveVel = stroke.waveVel;
    if (!wave || !waveVel) return;

    const n = wave.length;
    const center = physClamp(frac, 0.06, 0.94);
    const amp = physClamp(impactSpeed / 300, 0.35, 1.25) * PHYS_KOTO_WAVE_SCALE * sideSign;

    for (let i = 1; i < n - 1; i++) {
      const u = i / (n - 1);
      const d = (u - center) / 0.13;
      const env = Math.exp(-0.5 * d * d);
      wave[i] = physClamp(wave[i] + amp * env * 0.85, -PHYS_KOTO_WAVE_SCALE * 1.6, PHYS_KOTO_WAVE_SCALE * 1.6);
      waveVel[i] = physClamp(waveVel[i] + amp * env * 22, -PHYS_KOTO_WAVE_SCALE * 55, PHYS_KOTO_WAVE_SCALE * 55);
    }
    wave[0] = 0;
    wave[n - 1] = 0;
    waveVel[0] = 0;
    waveVel[n - 1] = 0;
  }

  _stepStrokeAnimations(subDt) {
    for (let i = 0; i < this.strokes.length; i++) {
      const st = this.strokes[i];
      if (st.vibration > 0) {
        st.vibration = Math.max(0, st.vibration - subDt * 2.3);
        if (st.type === 'bamboo' || st.type === 'chime') {
          st.vibrationPhase = (st.vibrationPhase || 0) + subDt * 44;
        }
      }
      if ((st.type === 'bell' || st.type === 'taiko') && st.pulse > 0) {
        st.pulse = Math.max(0, st.pulse - subDt * 2.0);
        st.vibration = st.pulse;
      }
      if ((st.type === 'koto' || st.type === 'biwa') && st.wave && st.waveVel) {
        const w = st.wave;
        const v = st.waveVel;
        const n = w.length;
        // 1D damped wave PDE: CFL stable for subDt <= 0.0085 with tension = 3400
        const tension = 3400;
        const spring = 38;
        const damping = 5.4;
        for (let k = 1; k < n - 1; k++) {
          const lap = w[k - 1] - 2 * w[k] + w[k + 1];
          const acc = tension * lap - spring * w[k] - damping * v[k];
          v[k] += acc * subDt;
        }
        let maxAbs = 0;
        for (let k = 1; k < n - 1; k++) {
          w[k] += v[k] * subDt;
          const a = Math.abs(w[k]);
          if (a > maxAbs) maxAbs = a;
        }
        w[0] = 0;
        w[n - 1] = 0;
        if (maxAbs < 0.015) {
          for (let k = 1; k < n - 1; k++) {
            if (Math.abs(v[k]) < 0.08) {
              w[k] = 0;
              v[k] = 0;
            }
          }
        }
      }
    }
  }

  _applyWindAndVortices(pearl, gravity, subDt, events) {
    // 1. Swirling vortices (orbital + inward capture / inner slingshot)
    for (let i = 0; i < this.vortices.length; i++) {
      const vx = this.vortices[i];
      const dx = vx.x - pearl.x;
      const dy = vx.y - pearl.y;
      const dist = Math.hypot(dx, dy);
      if (dist < vx.radius && dist > 1.5) {
        const rx = dx / dist;
        const ry = dy / dist;
        const dir = vx.clockwise ? 1 : -1;
        // Clockwise tangent in screen space (+x right, +y down)
        const tx = dir * ry;
        const ty = -dir * rx;
        const u = dist / vx.radius; // 0..1
        const falloff = 1 - u * 0.55;

        // Strong orbital swirl
        const swirlAcc = vx.strength * falloff;
        // Outer capture toward orbit ring u ~ 0.40, inner centrifugal push to slingshot cleanly
        const radialAcc = u > 0.40
          ? vx.strength * 0.58 * (u - 0.40)
          : -vx.strength * 0.95 * (0.40 - u);

        pearl.vx += (tx * swirlAcc + rx * radialAcc) * subDt;
        pearl.vy += (ty * swirlAcc + ry * radialAcc - gravity * 0.62 * falloff) * subDt;
      }
    }

    // 2. Player Wind Ribbons (tangential flow + spine centering + anti-gravity lift)
    for (let i = 0; i < this.strokes.length; i++) {
      const st = this.strokes[i];
      if (st.type !== 'wind') continue;
      const segs = st._segs;
      if (!segs || segs.length === 0) continue;

      let bestDistSq = Infinity;
      let bestSegIdx = 0;
      let bestT = 0;
      let bestCx = 0;
      let bestCy = 0;

      for (let k = 0; k < segs.length; k++) {
        const s = segs[k];
        const cp = physClosestOnSegment(pearl.x, pearl.y, s.ax, s.ay, s.bx, s.by);
        if (cp.distSq < bestDistSq) {
          bestDistSq = cp.distSq;
          bestSegIdx = k;
          bestT = cp.t;
          bestCx = cp.x;
          bestCy = cp.y;
        }
      }

      const corridorR = (st.corridorRadius || PHYS_WIND_RADIUS) + pearl.radius * 0.5;
      const dist = Math.sqrt(bestDistSq);

      if (dist <= corridorR) {
        const seg = segs[bestSegIdx];
        // Blend tangent smoothly with next segment for silky turns
        let tx = seg.tx;
        let ty = seg.ty;
        if (bestSegIdx < segs.length - 1 && bestT > 0.5) {
          const nextSeg = segs[bestSegIdx + 1];
          const blend = (bestT - 0.5) * 0.8;
          const bx = tx * (1 - blend) + nextSeg.tx * blend;
          const by = ty * (1 - blend) + nextSeg.ty * blend;
          const bLen = Math.hypot(bx, by) || 1;
          tx = bx / bLen;
          ty = by / bLen;
        }

        // Allow clean launch off the exit tip without pulling backward
        const isPastExit =
          bestSegIdx === segs.length - 1 &&
          bestT >= 0.98 &&
          (pearl.x - bestCx) * tx + (pearl.y - bestCy) * ty > 8;

        if (!isPastExit) {
          const radial = 1 - (dist / corridorR) * 0.32;
          const flowAcc = (st.flowForce || PHYS_WIND_FLOW_FORCE) * radial;

          // Anti-gravity lift so upward wind corridors carry pearls over cliffs
          pearl.vy -= gravity * 1.12 * radial * subDt;

          // Tangential acceleration + smooth cruise speed regulation
          pearl.vx += tx * flowAcc * subDt;
          pearl.vy += ty * flowAcc * subDt;

          const vt = pearl.vx * tx + pearl.vy * ty;
          if (vt > PHYS_WIND_TARGET_SPEED) {
            const drag = (vt - PHYS_WIND_TARGET_SPEED) * 3.6 * subDt;
            pearl.vx -= tx * drag;
            pearl.vy -= ty * drag;
          } else if (vt < 0) {
            // Quickly turn opposing velocity into the wind flow
            const turn = -vt * 4.5 * subDt;
            pearl.vx += tx * turn;
            pearl.vy += ty * turn;
          }

          // Spine-centering spring + perpendicular damping
          const nx = -ty;
          const ny = tx;
          const toSpineDot = (bestCx - pearl.x) * nx + (bestCy - pearl.y) * ny;
          const vn = pearl.vx * nx + pearl.vy * ny;
          const centerAcc = toSpineDot * 16.5 - vn * 5.4;
          pearl.vx += nx * centerAcc * subDt;
          pearl.vy += ny * centerAcc * subDt;

          st.vibration = Math.min(1, (st.vibration || 0) + subDt * 3.5);

          const arcFrac = st.length > 0
            ? physClamp((seg.startLen + bestT * seg.len) / st.length, 0, 1)
            : 0.5;
          const pitchNorm = physClamp(st.pitchNorm * 0.72 + arcFrac * 0.28, 0, 1);
          const speedNorm = physClamp(Math.hypot(pearl.vx, pearl.vy) / 380, 0.28, 0.95);

          if (pearl.windTimers[st.id] === undefined) {
            pearl.windTimers[st.id] = PHYS_WIND_SUSTAIN_INTERVAL;
            events.push({
              type: 'enter_wind',
              tool: 'wind',
              strokeId: st.id,
              x: pearl.x,
              y: pearl.y,
              vx: pearl.vx,
              vy: pearl.vy,
              velocity: speedNorm,
              pitchNorm,
              pan: physPan(pearl.x),
            });
          } else {
            pearl.windTimers[st.id] -= subDt;
            if (pearl.windTimers[st.id] <= 0) {
              pearl.windTimers[st.id] += PHYS_WIND_SUSTAIN_INTERVAL;
              events.push({
                type: 'sustain_wind',
                tool: 'wind',
                strokeId: st.id,
                x: pearl.x,
                y: pearl.y,
                vx: pearl.vx,
                vy: pearl.vy,
                velocity: speedNorm * 0.75,
                pitchNorm,
                pan: physPan(pearl.x),
              });
            }
          }
          continue;
        }
      }

      if (dist > corridorR + 5 && pearl.windTimers[st.id] !== undefined) {
        delete pearl.windTimers[st.id];
      }
    }
  }

  _collidePearlWithStrokes(pearl, prevX, prevY, events) {
    for (let i = 0; i < this.strokes.length; i++) {
      const st = this.strokes[i];
      if (st.type === 'wind') continue;

      if (st.type === 'bell' || st.type === 'taiko') {
        const dx = pearl.x - st.x;
        const dy = pearl.y - st.y;
        const dist = Math.hypot(dx, dy);
        const minDist = st.radius + pearl.radius;
        if (dist < minDist) {
          let nx = 0;
          let ny = -1;
          if (dist > 1e-4) {
            nx = dx / dist;
            ny = dy / dist;
          } else {
            const pdx = prevX - st.x;
            const pdy = prevY - st.y;
            const pLen = Math.hypot(pdx, pdy) || 1;
            nx = pdx / pLen;
            ny = pdy / pLen;
          }

          pearl.x = st.x + nx * (minDist + 0.2);
          pearl.y = st.y + ny * (minDist + 0.2);

          const vn = pearl.vx * nx + pearl.vy * ny;
          const tx = -ny;
          const ty = nx;
          const vt = pearl.vx * tx + pearl.vy * ty;
          const impactSpeed = Math.max(Math.abs(vn), Math.hypot(pearl.vx, pearl.vy));

          const isTaiko = st.type === 'taiko';
          const onCooldown = (pearl.strokeCooldowns[st.id] || 0) > 0;
          const outVn = onCooldown
            ? Math.max(120, -vn * 0.88)
            : Math.max(isTaiko ? 430 : PHYS_BELL_MIN_BOUNCE, -vn * (isTaiko ? 1.04 : 0.92));
          const outVt = vt * (isTaiko ? 0.82 : 0.88);

          pearl.vx = nx * outVn + tx * outVt;
          pearl.vy = ny * outVn + ty * outVt;

          if (!onCooldown) {
            pearl.strokeCooldowns[st.id] = PHYS_STROKE_BOUNCE_COOLDOWN;
            st.pulse = 1.0;
            st.vibration = 1.0;
            events.push({
              type: isTaiko ? 'hit_taiko' : 'hit_bell',
              tool: st.type,
              strokeId: st.id,
              x: st.x + nx * st.radius,
              y: st.y + ny * st.radius,
              vx: pearl.vx,
              vy: pearl.vy,
              velocity: physClamp(impactSpeed / 420, 0.45, 1.0),
              pitchNorm: st.pitchNorm,
              pan: physPan(st.x),
            });
          }
        }
        continue;
      }

      // 'bamboo', 'koto', 'biwa', or pass-through 'chime' capsule / filament detection
      const segs = st._segs;
      if (!segs || segs.length === 0) continue;
      const minDist = (st.thickness || 6) + pearl.radius;

      let hitCx = 0;
      let hitCy = 0;
      let hitNx = 0;
      let hitNy = 0;
      let hitSeg = null;
      let hitSegT = 0;
      let foundSweep = false;

      // 1. Check swept center crossing so fast pearls never tunnel across thin strings
      for (let k = 0; k < segs.length; k++) {
        const s = segs[k];
        const cross = physSegmentIntersection(
          prevX,
          prevY,
          pearl.x,
          pearl.y,
          s.ax,
          s.ay,
          s.bx,
          s.by
        );
        if (cross) {
          let nx = -s.ty;
          let ny = s.tx;
          const prevSide = (prevX - cross.x) * nx + (prevY - cross.y) * ny;
          if (prevSide < 0) {
            nx = -nx;
            ny = -ny;
          }
          hitCx = cross.x;
          hitCy = cross.y;
          hitNx = nx;
          hitNy = ny;
          hitSeg = s;
          hitSegT = cross.u;
          foundSweep = true;
          break;
        }
      }

      // 2. Otherwise check closest capsule distance
      if (!foundSweep) {
        let bestDistSq = Infinity;
        for (let k = 0; k < segs.length; k++) {
          const s = segs[k];
          const cp = physClosestOnSegment(pearl.x, pearl.y, s.ax, s.ay, s.bx, s.by);
          if (cp.distSq < bestDistSq) {
            bestDistSq = cp.distSq;
            hitCx = cp.x;
            hitCy = cp.y;
            hitSeg = s;
            hitSegT = cp.t;
          }
        }

        if (!hitSeg || bestDistSq >= minDist * minDist) {
          continue;
        }

        const dist = Math.sqrt(bestDistSq);
        if (dist > 1.5) {
          hitNx = (pearl.x - hitCx) / dist;
          hitNy = (pearl.y - hitCy) / dist;
          // Ensure normal points toward the side the pearl approached from
          const prevDot = (prevX - hitCx) * hitNx + (prevY - hitCy) * hitNy;
          if (prevDot < -2.0) {
            hitNx = -hitNx;
            hitNy = -hitNy;
          }
        } else {
          hitNx = -hitSeg.ty;
          hitNy = hitSeg.tx;
          if ((prevX - hitCx) * hitNx + (prevY - hitCy) * hitNy < 0) {
            hitNx = -hitNx;
            hitNy = -hitNy;
          }
        }
      }

      // Pass-through crystalline chime curtain: rings without deflecting trajectory & blesses pearl with 2x lantern resonance
      if (st.type === 'chime') {
        pearl.chimeBoost = true;
        if ((pearl.strokeCooldowns[st.id] || 0) <= 0) {
          pearl.strokeCooldowns[st.id] = 0.22;
          const arcFrac = st.length > 0
            ? physClamp((hitSeg.startLen + hitSegT * hitSeg.len) / st.length, 0, 1)
            : 0.5;
          st.vibration = 1.0;
          st.hitPoint = { x: hitCx, y: hitCy, t: arcFrac };
          const chimePitch = physClamp(st.pitchNorm + (arcFrac - 0.5) * 0.28, 0.05, 0.98);
          const spd = Math.hypot(pearl.vx, pearl.vy);
          events.push({
            type: 'hit_chime',
            tool: 'chime',
            strokeId: st.id,
            x: hitCx,
            y: hitCy,
            vx: pearl.vx,
            vy: pearl.vy,
            velocity: physClamp(spd / 380, 0.35, 1.0),
            pitchNorm: chimePitch,
            pan: physPan(hitCx),
          });
        }
        continue;
      }

      // Resolve position outside capsule
      pearl.x = hitCx + hitNx * (minDist + 0.18);
      pearl.y = hitCy + hitNy * (minDist + 0.18);

      const vn = pearl.vx * hitNx + pearl.vy * hitNy;
      if (vn > 25 && !foundSweep) continue;

      const tx = -hitNy;
      const ty = hitNx;
      const vt = pearl.vx * tx + pearl.vy * ty;
      const impactSpeed = Math.max(Math.abs(vn), Math.hypot(pearl.vx, pearl.vy) * 0.65);

      const onCooldown = (pearl.strokeCooldowns[st.id] || 0) > 0;
      const minBounce = onCooldown ? 55 : st.minBounce;
      const outVn = Math.max(minBounce, -vn * st.restitution);
      const tangKeep = st.type === 'koto' || st.type === 'biwa' ? 0.985 : 0.96;
      const outVt = vt * tangKeep;

      pearl.vx = hitNx * outVn + tx * outVt;
      pearl.vy = hitNy * outVn + ty * outVt;

      if (!onCooldown) {
        pearl.strokeCooldowns[st.id] = PHYS_STROKE_BOUNCE_COOLDOWN;
        const arcFrac = st.length > 0
          ? physClamp((hitSeg.startLen + hitSegT * hitSeg.len) / st.length, 0, 1)
          : 0.5;

        st.vibration = 1.0;
        st.hitPoint = { x: hitCx, y: hitCy, t: arcFrac };

        if (st.type === 'koto' || st.type === 'biwa') {
          const segNx = -hitSeg.ty;
          const segNy = hitSeg.tx;
          // Pluck displacement goes opposite the approach normal (string bows inward on impact)
          const sideSign = (hitNx * segNx + hitNy * segNy) >= 0 ? -1 : 1;
          this._exciteKotoWave(st, arcFrac, Math.max(impactSpeed, outVn), sideSign);
          events.push({
            type: st.type === 'biwa' ? 'hit_biwa' : 'hit_koto',
            tool: st.type,
            strokeId: st.id,
            x: hitCx,
            y: hitCy,
            vx: pearl.vx,
            vy: pearl.vy,
            velocity: physClamp(impactSpeed / 440, 0.32, 1.0),
            pitchNorm: st.pitchNorm,
            pan: physPan(hitCx),
          });
        } else {
          events.push({
            type: 'hit_bamboo',
            tool: 'bamboo',
            strokeId: st.id,
            x: hitCx,
            y: hitCy,
            vx: pearl.vx,
            vy: pearl.vy,
            velocity: physClamp(impactSpeed / 420, 0.25, 1.0),
            pitchNorm: st.pitchNorm,
            pan: physPan(hitCx),
          });
        }
      }
    }
  }

  _interactPearlEnvironment(pearl, events) {
    // 1. Portals: twin moon-reflection pools warping A <-> B while preserving exit speed
    if (pearl.portalCooldown <= 0) {
      for (let i = 0; i < this.portals.length; i++) {
        const pt = this.portals[i];
        const r = pt.radius || PHYS_PORTAL_DEFAULT_RADIUS;
        const dA = Math.hypot(pearl.x - pt.ax, pearl.y - pt.ay);
        const dB = Math.hypot(pearl.x - pt.bx, pearl.y - pt.by);

        if (dA <= r || dB <= r) {
          const fromA = dA <= r;
          const entryX = fromA ? pt.ax : pt.bx;
          const entryY = fromA ? pt.ay : pt.by;
          const targetX = fromA ? pt.bx : pt.ax;
          const targetY = fromA ? pt.by : pt.ay;

          let speed = Math.hypot(pearl.vx, pearl.vy);
          let ux = 0;
          let uy = 1;
          if (speed > 1e-3) {
            ux = pearl.vx / speed;
            uy = pearl.vy / speed;
          }
          if (speed < 175) {
            speed = 175;
            pearl.vx = ux * speed;
            pearl.vy = uy * speed;
          }

          pearl.x = targetX + ux * (r * 0.45);
          pearl.y = targetY + uy * (r * 0.45);
          pearl.portalCooldown = PHYS_PORTAL_COOLDOWN;
          // Break trail cleanly across warp so renderer doesn't draw a line across screen
          pearl.trail = [{ x: pearl.x, y: pearl.y }];

          events.push({
            type: 'portal_warp',
            portalId: pt.id,
            x: targetX,
            y: targetY,
            entryX,
            entryY,
            exitX: targetX,
            exitY: targetY,
            ax: pt.ax,
            ay: pt.ay,
            bx: pt.bx,
            by: pt.by,
            vx: pearl.vx,
            vy: pearl.vy,
            velocity: physClamp(speed / 460, 0.3, 1.0),
            pitchNorm: 0.65,
            pan: physPan(targetX),
          });
          break;
        }
      }
    }

    // 2. Dry Sumi Ink Stones: absorb pearls on contact
    for (let i = 0; i < this.stones.length; i++) {
      const st = this.stones[i];
      let hit = false;
      if (Number.isFinite(st.w) && Number.isFinite(st.h)) {
        const cr = Math.min(st.r ?? 14, st.w * 0.5, st.h * 0.5);
        const minX = st.x + cr;
        const maxX = st.x + st.w - cr;
        const minY = st.y + cr;
        const maxY = st.y + st.h - cr;
        const cx = physClamp(pearl.x, minX, maxX);
        const cy = physClamp(pearl.y, minY, maxY);
        const dist = Math.hypot(pearl.x - cx, pearl.y - cy);
        if (dist <= cr + pearl.radius * 0.85) hit = true;
      } else {
        const dist = Math.hypot(pearl.x - st.x, pearl.y - st.y);
        if (dist <= st.radius + pearl.radius * 0.85) hit = true;
      }

      if (hit) {
        const speed = Math.hypot(pearl.vx, pearl.vy);
        events.push({
          type: 'hit_stone',
          x: pearl.x,
          y: pearl.y,
          vx: pearl.vx,
          vy: pearl.vy,
          velocity: physClamp(speed / 420, 0.25, 0.95),
          pitchNorm: 0.28,
          pan: physPan(pearl.x),
        });
        return false; // absorbed
      }
    }

    // 3. Spirit Lanterns: +1 hit with 0.18s per-pearl-per-lantern cooldown & gentle skim deflection
    for (let i = 0; i < this.lanterns.length; i++) {
      const ln = this.lanterns[i];
      const dx = pearl.x - ln.x;
      const dy = pearl.y - ln.y;
      const dist = Math.hypot(dx, dy);
      const outerContact = ln.radius + pearl.radius * 0.35;

      if (dist <= outerContact) {
        if (!pearl.lanternInside[ln.id] && (pearl.lanternCooldowns[ln.id] || 0) <= 0) {
          pearl.lanternInside[ln.id] = true;
          pearl.lanternCooldowns[ln.id] = PHYS_LANTERN_COOLDOWN;
          const wasLit = ln.lit;
          const maxCap = ln.decayRate > 0 ? ln.requiredHits + 1.15 : ln.requiredHits;

          if (this.mode === 'sandbox') {
            ln.currentHits = ln.currentHits >= ln.requiredHits ? 1 : ln.currentHits + 1;
            ln.lit = true;
          } else {
            const hitGain = pearl.chimeBoost ? 2 : 1;
            ln.currentHits = Math.min(maxCap, ln.currentHits + hitGain);
            if (ln.currentHits >= ln.requiredHits) {
              ln.lit = true;
            }
          }

          ln.pulse = 1.0;
          const progress = physClamp(ln.currentHits / ln.requiredHits, 0, 1);
          const pitchNorm = physClamp(0.25 + (ln.harmonicIndex % 5) * 0.16, 0, 1);
          const speed = Math.hypot(pearl.vx, pearl.vy);

          events.push({
            type: 'hit_lantern',
            lanternId: ln.id,
            harmonicIndex: ln.harmonicIndex,
            progress,
            x: pearl.x,
            y: pearl.y,
            vx: pearl.vx,
            vy: pearl.vy,
            velocity: physClamp(speed / 420, 0.35, 1.0),
            pitchNorm,
            pan: physPan(ln.x),
          });

          if (!wasLit && ln.lit) {
            events.push({
              type: 'lantern_lit',
              lanternId: ln.id,
              harmonicIndex: ln.harmonicIndex,
              progress: 1.0,
              x: ln.x,
              y: ln.y,
              vx: pearl.vx,
              vy: pearl.vy,
              velocity: 1.0,
              pitchNorm,
              pan: physPan(ln.x),
            });
          }
        } else {
          pearl.lanternInside[ln.id] = true;
        }

        // Gentle chime-swirl shimmer as the pearl glides across the hanging paper lantern
        // (never blocks forward travel or traps pearls inside wind streams)
        if (dist > 1.0 && dist < ln.radius * 0.75) {
          const nx = dx / dist;
          const ny = dy / dist;
          const spd = Math.hypot(pearl.vx, pearl.vy);
          if (spd > 20) {
            // Subtle outward radial buoyancy so grazing pearls curve gracefully past the chime tassel
            const cross = (pearl.vx * ny - pearl.vy * nx) >= 0 ? 1 : -1;
            const tx = ny * cross;
            const ty = -nx * cross;
            pearl.vx = pearl.vx * 0.996 + (nx * 1.4 + tx * 0.8);
            pearl.vy = pearl.vy * 0.996 + (ny * 1.4 + ty * 0.8);
          }
        }
      } else if (dist > outerContact + 4 && pearl.lanternInside[ln.id]) {
        delete pearl.lanternInside[ln.id];
      }
    }

    return true;
  }

  step(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return [];
    const clampedDt = Math.min(dt, PHYS_MAX_DT);
    const subDt = clampedDt / PHYS_SUBSTEPS;
    const gravity = PHYS_BASE_GRAVITY * this.gravityScale;

    const events = this._pendingEvents.length > 0 ? this._pendingEvents.splice(0) : [];

    this.time += clampedDt;
    if (this.levelWon) {
      this.winTimer += clampedDt;
    }

    // 1. Advance emitter drop timers
    for (let i = 0; i < this.emitters.length; i++) {
      const em = this.emitters[i];
      em.timer += clampedDt;
      if (em.timer >= em.interval) {
        em.timer -= em.interval;
        if (em.timer > em.interval) em.timer = 0;
        this._spawnPearlFromEmitter(em, events);
      }
      em.progress = em.interval > 0 ? physClamp(em.timer / em.interval, 0, 1) : 0;
    }

    // 2. Update lantern pulse & timed harmony decay
    for (let i = 0; i < this.lanterns.length; i++) {
      const ln = this.lanterns[i];
      if (ln.pulse > 0) {
        ln.pulse = Math.max(0, ln.pulse - clampedDt * 2.1);
      }
      if (this.mode === 'journey' && !this.levelWon && ln.decayRate > 0 && ln.currentHits > 0) {
        ln.currentHits = Math.max(0, ln.currentHits - ln.decayRate * clampedDt);
        // Hysteresis reservoir: stays lit while above (requiredHits - 0.85) so sustained rhythms hold cleanly
        if (ln.lit && ln.currentHits < Math.max(0.4, ln.requiredHits - 0.85)) {
          ln.lit = false;
        }
      }
    }

    // 3. Sub-stepped pearl dynamics & collisions
    for (let s = 0; s < PHYS_SUBSTEPS; s++) {
      this._stepStrokeAnimations(subDt);

      for (let p = this.pearls.length - 1; p >= 0; p--) {
        const pearl = this.pearls[p];
        pearl.age += subDt;

        if (pearl.portalCooldown > 0) {
          pearl.portalCooldown = Math.max(0, pearl.portalCooldown - subDt);
        }
        for (const k in pearl.lanternCooldowns) {
          pearl.lanternCooldowns[k] -= subDt;
          if (pearl.lanternCooldowns[k] <= 0) delete pearl.lanternCooldowns[k];
        }
        for (const k in pearl.strokeCooldowns) {
          pearl.strokeCooldowns[k] -= subDt;
          if (pearl.strokeCooldowns[k] <= 0) delete pearl.strokeCooldowns[k];
        }

        const prevX = pearl.x;
        const prevY = pearl.y;

        // Base gravity + very subtle air drag
        pearl.vy += gravity * subDt;
        const airDrag = 1 - 0.045 * subDt;
        pearl.vx *= airDrag;
        pearl.vy *= airDrag;

        // Wind streams & vortices
        this._applyWindAndVortices(pearl, gravity, subDt, events);

        // Speed cap safety
        const spd = Math.hypot(pearl.vx, pearl.vy);
        if (spd > PHYS_MAX_SPEED) {
          const scale = PHYS_MAX_SPEED / spd;
          pearl.vx *= scale;
          pearl.vy *= scale;
        }

        pearl.x += pearl.vx * subDt;
        pearl.y += pearl.vy * subDt;

        // Stroke collisions
        this._collidePearlWithStrokes(pearl, prevX, prevY, events);

        // Environment interactions (portals, stones, lanterns)
        const alive = this._interactPearlEnvironment(pearl, events);
        if (!alive) {
          this.pearls.splice(p, 1);
          continue;
        }

        // Bounds & lifetime cleanup
        if (
          pearl.y > WORLD_HEIGHT + 55 ||
          pearl.x < -70 ||
          pearl.x > WORLD_WIDTH + 70 ||
          pearl.y < -140 ||
          pearl.age > 32
        ) {
          this.pearls.splice(p, 1);
        }
      }
    }

    // 4. Record smooth calligraphic ribbon trail once per frame step
    for (let p = 0; p < this.pearls.length; p++) {
      const pearl = this.pearls[p];
      pearl.trail.push({ x: pearl.x, y: pearl.y });
      if (pearl.trail.length > PHYS_MAX_TRAIL) {
        pearl.trail.shift();
      }
    }

    // 5. Check Journey Victory Condition
    if (
      this.mode === 'journey' &&
      !this.levelWon &&
      this.lanterns.length > 0 &&
      this.lanterns.every((ln) => ln.lit)
    ) {
      this.levelWon = true;
      this.winTimer = 0;
      events.push({
        type: 'level_win',
        x: WORLD_WIDTH * 0.5,
        y: WORLD_HEIGHT * 0.5,
        vx: 0,
        vy: 0,
        velocity: 1.0,
        pitchNorm: 0.75,
        pan: 0,
        progress: 1.0,
      });
    }

    return events;
  }

  getState() {
    return {
      mode: this.mode,
      emitters: this.emitters,
      pearls: this.pearls,
      strokes: this.strokes,
      lanterns: this.lanterns,
      stones: this.stones,
      vortices: this.vortices,
      portals: this.portals,
      levelWon: this.levelWon,
      winTimer: this.winTimer,
      time: this.time,
      inkUsed: this.inkUsed,
      inkBudget: this.inkBudget,
      starThresholds: this.starThresholds,
      gravityScale: this.gravityScale,
      bpm: this.sandboxBpm,
      allowedTools: this.allowedTools,
    };
  }
}
