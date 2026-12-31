import { SumiAudioEngine, SCALES, SCALE_LABELS } from './audio.js';
import { PhysicsWorld, WORLD_WIDTH, WORLD_HEIGHT, TOOL_INK_COST } from './physics.js';
import { LEVELS, SANDBOX_PRESETS } from './levels.js';
import { SumiRenderer } from './renderer.js';

const STORAGE_PROGRESS_KEY = 'sumi_ne_progress_v1';
const STORAGE_THEME_KEY = 'sumi_ne_theme_v1';

const TOOL_ORDER = ['bamboo', 'koto', 'wind', 'bell', 'taiko', 'biwa', 'chime', 'erase'];
const MIN_POINT_SPACING = 8;
const MIN_PATH_LENGTH = 32;
const MIN_KOTO_LENGTH = 36;
const BELL_MIN_RADIUS = 24;
const BELL_MAX_RADIUS = 56;
const BELL_DEFAULT_RADIUS = 34;
const ERASE_HIT_RADIUS = 26;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function computeArcLength(points) {
  if (!points || points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    total += Math.hypot(dx, dy);
  }
  return total;
}

function smoothPathPoints(rawPoints) {
  if (!rawPoints || rawPoints.length <= 2) {
    return rawPoints ? rawPoints.map((p) => ({ x: p.x, y: p.y })) : [];
  }
  const out = rawPoints.map((p) => ({ x: p.x, y: p.y }));
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < out.length - 1; i++) {
      const prev = out[i - 1];
      const curr = out[i];
      const next = out[i + 1];
      out[i] = {
        x: prev.x * 0.22 + curr.x * 0.56 + next.x * 0.22,
        y: prev.y * 0.22 + curr.y * 0.56 + next.y * 0.22,
      };
    }
  }
  return out;
}

function bellRadiusToPitchNorm(radius) {
  const t = clamp((BELL_MAX_RADIUS - radius) / (BELL_MAX_RADIUS - BELL_MIN_RADIUS), 0, 1);
  return 0.15 + t * (0.85 - 0.15);
}

function loadSavedProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_PROGRESS_KEY);
    if (!raw) return { stars: {}, lastLevelIndex: 0 };
    const parsed = JSON.parse(raw);
    return {
      stars: parsed && typeof parsed.stars === 'object' && parsed.stars !== null ? parsed.stars : {},
      lastLevelIndex: Number.isInteger(parsed?.lastLevelIndex) ? parsed.lastLevelIndex : 0,
    };
  } catch (_) {
    return { stars: {}, lastLevelIndex: 0 };
  }
}

function saveProgress(progress) {
  try {
    window.localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(progress));
  } catch (_) {
    // Ignore storage quota or private mode errors
  }
}

function loadSavedTheme() {
  try {
    const saved = window.localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === 'washi' || saved === 'urushi') return saved;
  } catch (_) {
    // Ignore storage errors
  }
  const attr = document.documentElement.dataset.theme;
  return attr === 'urushi' ? 'urushi' : 'washi';
}

function saveTheme(theme) {
  try {
    window.localStorage.setItem(STORAGE_THEME_KEY, theme);
  } catch (_) {
    // Ignore storage errors
  }
}

function formatChapterHeading(level) {
  if (!level) return '';
  const ch = level.chapter || '';
  const title = level.title || '';
  if (!ch) return title;
  if (title.startsWith(ch)) return title;
  return `${ch} · ${title}`;
}

export function initSumiNeApp() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return null;

  const dom = {
    stageContainer: document.getElementById('stage-container'),
    canvas,
    introOverlay: document.getElementById('intro-overlay'),
    btnEnterJourney: document.getElementById('btn-enter-journey'),
    btnEnterSandbox: document.getElementById('btn-enter-sandbox'),
    topHud: document.getElementById('top-hud'),
    btnHome: document.getElementById('btn-home'),
    tabJourney: document.getElementById('tab-journey'),
    tabSandbox: document.getElementById('tab-sandbox'),
    btnChapters: document.getElementById('btn-chapters'),
    currentChapterLabel: document.getElementById('current-chapter-label'),
    inkMeterWrap: document.getElementById('ink-meter-wrap'),
    inkBarFill: document.getElementById('ink-bar-fill'),
    inkText: document.getElementById('ink-text'),
    star1: document.getElementById('star-1'),
    star2: document.getElementById('star-2'),
    star3: document.getElementById('star-3'),
    oscCanvas: document.getElementById('osc-canvas'),
    btnAmbient: document.getElementById('btn-ambient'),
    btnMute: document.getElementById('btn-mute'),
    btnTheme: document.getElementById('btn-theme'),
    btnHelp: document.getElementById('btn-help'),
    levelBanner: document.getElementById('level-banner'),
    bannerChapter: document.getElementById('banner-chapter'),
    bannerTitle: document.getElementById('banner-title'),
    bannerHint: document.getElementById('banner-hint'),
    toolDock: document.getElementById('tool-dock'),
    toolBamboo: document.getElementById('tool-bamboo'),
    toolKoto: document.getElementById('tool-koto'),
    toolWind: document.getElementById('tool-wind'),
    toolBell: document.getElementById('tool-bell'),
    toolTaiko: document.getElementById('tool-taiko'),
    toolBiwa: document.getElementById('tool-biwa'),
    toolChime: document.getElementById('tool-chime'),
    toolErase: document.getElementById('tool-erase'),
    btnEmit: document.getElementById('btn-emit'),
    btnPause: document.getElementById('btn-pause'),
    btnUndo: document.getElementById('btn-undo'),
    btnClear: document.getElementById('btn-clear'),
    btnDemoHint: document.getElementById('btn-demo-hint'),
    btnRecord: document.getElementById('btn-record'),
    recTimer: document.getElementById('rec-timer'),
    btnSongbook: document.getElementById('btn-songbook'),
    harmonyPill: document.getElementById('harmony-pill'),
    harmonyRank: document.getElementById('harmony-rank'),
    harmonyMeta: document.getElementById('harmony-meta'),
    sandboxPanel: document.getElementById('sandbox-panel'),
    btnToggleSandboxPanel: document.getElementById('btn-toggle-sandbox-panel'),
    selectScale: document.getElementById('select-scale'),
    sliderBpm: document.getElementById('slider-bpm'),
    valBpm: document.getElementById('val-bpm'),
    sliderGravity: document.getElementById('slider-gravity'),
    valGravity: document.getElementById('val-gravity'),
    presetList: document.getElementById('preset-list'),
    chapterDrawer: document.getElementById('chapter-drawer'),
    btnCloseChapters: document.getElementById('btn-close-chapters'),
    chapterList: document.getElementById('chapter-list'),
    victoryModal: document.getElementById('victory-modal'),
    victoryTitle: document.getElementById('victory-title'),
    victoryInkStat: document.getElementById('victory-ink-stat'),
    victoryStars: document.getElementById('victory-stars'),
    btnReplayLevel: document.getElementById('btn-replay-level'),
    btnVictorySaveSong: document.getElementById('btn-victory-save-song'),
    btnNextLevel: document.getElementById('btn-next-level'),
    btnVictorySandbox: document.getElementById('btn-victory-sandbox'),
    recordModal: document.getElementById('record-modal'),
    btnCloseRecord: document.getElementById('btn-close-record'),
    recordRankBadge: document.getElementById('record-rank-badge'),
    recordMetaText: document.getElementById('record-meta-text'),
    recordTitleInput: document.getElementById('record-title-input'),
    recordAudioPreview: document.getElementById('record-audio-preview'),
    btnDownloadWav: document.getElementById('btn-download-wav'),
    btnSaveSongLocal: document.getElementById('btn-save-song-local'),
    btnExportSongJson: document.getElementById('btn-export-song-json'),
    recordStatusMsg: document.getElementById('record-status-msg'),
    songbookModal: document.getElementById('songbook-modal'),
    btnCloseSongbook: document.getElementById('btn-close-songbook'),
    btnSaveCurrentCanvas: document.getElementById('btn-save-current-canvas'),
    btnImportSong: document.getElementById('btn-import-song'),
    inputImportSong: document.getElementById('input-import-song'),
    songbookList: document.getElementById('songbook-list'),
    helpModal: document.getElementById('help-modal'),
    btnCloseHelp: document.getElementById('btn-close-help'),
    tutorialCoach: document.getElementById('tutorial-coach'),
    tutorialBadge: document.getElementById('tutorial-badge'),
    tutorialText: document.getElementById('tutorial-text'),
    tutorialSub: document.getElementById('tutorial-sub'),
    btnTutorialDemo: document.getElementById('btn-tutorial-demo'),
    btnSkipTutorial: document.getElementById('btn-skip-tutorial'),
    hintTalisman: document.getElementById('hint-talisman'),
    hintTalismanLabel: document.getElementById('hint-talisman-label'),
  };

  const toolButtons = Array.from(document.querySelectorAll('.tool-btn'));

  const audio = new SumiAudioEngine();
  const world = new PhysicsWorld();
  const renderer = new SumiRenderer(canvas);

  const progress = loadSavedProgress();
  let currentTheme = loadSavedTheme();
  let currentMode = 'journey';
  let currentLevelIndex = clamp(progress.lastLevelIndex || 0, 0, Math.max(0, LEVELS.length - 1));
  let currentPresetIndex = 0;

  let activeTool = 'bamboo';
  let isPaused = false;
  let isMuted = false;
  let ambientActive = dom.btnAmbient ? dom.btnAmbient.classList.contains('is-active') || true : true;
  let audioUnlocked = false;
  let tutorialDismissed = (() => {
    try {
      return window.localStorage.getItem('sumi_ne_tutorial_v1') === 'dismissed';
    } catch (_) {
      return false;
    }
  })();
  let lastTutorialKey = '';
  let sandboxUserEdited = false;

  // Stuck player detection & 2-stage Golden Hint Talisman Prop state
  const STUCK_TIME_SEC = 15;
  const STUCK_MISS_COUNT = 7;
  let levelStuckSec = 0;
  let levelMissCount = 0;
  let hintTraceActive = false;
  let stuckChimed = false;
  let stuckCoachDismissed = false;

  // Pointer & drawing interaction state
  let activePointerId = null;
  let pointerMode = null; // 'draw_path' | 'draw_koto' | 'draw_bell' | 'erase'
  let rawPathPoints = [];
  let startPt = null;
  let currentPt = null;
  let lastErasePt = null;
  let bellRadius = BELL_DEFAULT_RADIUS;
  let bellDragged = false;
  let draftStroke = null;
  let hoverWorld = null;
  let lastPointerMoveAt = 0;
  let lastEraseSoundAt = 0;
  let lastHoverSoundAt = 0;

  // Victory & demo solution playback state
  let victoryScheduled = false;
  let victoryTimeoutId = null;
  let demoStepTimers = [];
  let demoDrawing = false;

  const waveBuf = new Uint8Array(256);

  function isOverlayOpen(el) {
    return Boolean(el && !el.classList.contains('is-hidden'));
  }

  function isIntroOpen() {
    return isOverlayOpen(dom.introOverlay);
  }

  function setHidden(el, hidden) {
    if (!el) return;
    el.classList.toggle('is-hidden', Boolean(hidden));
  }

  function applyTheme(theme) {
    currentTheme = theme === 'urushi' ? 'urushi' : 'washi';
    document.documentElement.dataset.theme = currentTheme;
    renderer.setTheme(currentTheme);
    if (dom.btnTheme) {
      dom.btnTheme.classList.toggle('is-urushi', currentTheme === 'urushi');
      dom.btnTheme.setAttribute(
        'aria-label',
        currentTheme === 'washi' ? 'Switch to Urushi Night theme' : 'Switch to Dawn Washi theme'
      );
    }
    saveTheme(currentTheme);
  }

  async function unlockAudio(chimeKind = null) {
    try {
      await audio.init();
      await audio.resume();
      if (!audioUnlocked) {
        audioUnlocked = true;
        audio.setMuted(isMuted);
        audio.setAmbient(ambientActive);
      }
      if (chimeKind && !isMuted) {
        audio.playUiClick(chimeKind);
      }
    } catch (_) {
      // Browser may block until direct user gesture
    }
  }

  function syncAmbientButton() {
    if (!dom.btnAmbient) return;
    dom.btnAmbient.classList.toggle('is-active', ambientActive);
    dom.btnAmbient.setAttribute('aria-pressed', String(ambientActive));
  }

  function syncMuteButton() {
    if (!dom.btnMute) return;
    dom.btnMute.classList.toggle('is-muted', isMuted);
    dom.btnMute.setAttribute('aria-pressed', String(isMuted));
  }

  function syncPauseButton() {
    if (!dom.btnPause) return;
    dom.btnPause.classList.toggle('is-paused', isPaused);
    dom.btnPause.classList.toggle('is-active', isPaused);
    dom.btnPause.setAttribute('aria-pressed', String(isPaused));
  }

  function isToolAllowed(tool) {
    if (tool === 'erase') return true;
    if (currentMode === 'sandbox') return true;
    const level = LEVELS[currentLevelIndex];
    if (!level || !Array.isArray(level.allowedTools)) return true;
    return level.allowedTools.includes(tool);
  }

  function selectTool(tool, playSound = false) {
    if (!TOOL_ORDER.includes(tool)) return;
    if (!isToolAllowed(tool)) {
      if (playSound && audioUnlocked && !isMuted) {
        audio.playUiClick('tap');
      }
      return;
    }
    activeTool = tool;
    for (const btn of toolButtons) {
      const btnTool = btn.dataset.tool;
      const isSelected = btnTool === activeTool;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    }
    if (playSound && audioUnlocked && !isMuted) {
      audio.playUiClick('tap');
    }
  }

  function syncToolLocksForLevel(level) {
    const allowed = currentMode === 'sandbox' ? null : level?.allowedTools;
    for (const btn of toolButtons) {
      const btnTool = btn.dataset.tool;
      const unlocked =
        btnTool === 'erase' || !Array.isArray(allowed) || allowed.includes(btnTool);
      btn.classList.toggle('is-locked', !unlocked);
      btn.disabled = !unlocked;
      btn.setAttribute('aria-disabled', String(!unlocked));
    }
    if (!isToolAllowed(activeTool)) {
      const firstAllowed = Array.isArray(allowed) && allowed.length > 0 ? allowed[0] : 'bamboo';
      selectTool(firstAllowed, false);
    } else {
      selectTool(activeTool, false);
    }
  }

  function estimateStrokeCost(type, points, radius = BELL_DEFAULT_RADIUS) {
    if (type !== 'bell' && type !== 'taiko' && (!points || points.length < 2)) return 0;
    if (typeof world.computeStrokeCost === 'function') {
      const computed = world.computeStrokeCost(type, points, radius);
      if (Number.isFinite(computed)) return computed;
    }
    if (type === 'bell' || type === 'taiko') {
      return Math.round((TOOL_INK_COST?.[type] ?? 90) * (radius / 36));
    }
    return Math.round(computeArcLength(points) * (TOOL_INK_COST?.[type] ?? 1));
  }

  function canAffordCost(cost) {
    if (currentMode === 'sandbox') return true;
    const budget = world.getInkBudget();
    if (!Number.isFinite(budget)) return true;
    return world.getInkUsed() + cost <= budget;
  }

  function updateInkHud() {
    if (currentMode === 'sandbox') return;
    const used = Math.round(world.getInkUsed());
    const budget = world.getInkBudget();
    if (!Number.isFinite(budget) || budget <= 0) return;

    const remaining = Math.max(0, budget - used);
    const remainingPct = clamp((remaining / budget) * 100, 0, 100);

    if (dom.inkBarFill) {
      dom.inkBarFill.style.width = `${remainingPct.toFixed(1)}%`;
    }
    if (dom.inkText) {
      dom.inkText.textContent = `${remaining} / ${budget} 墨`;
    }

    const stars = used > budget ? 0 : world.getStarCount();
    if (dom.star1) dom.star1.classList.toggle('is-active', stars >= 1);
    if (dom.star2) dom.star2.classList.toggle('is-active', stars >= 2);
    if (dom.star3) dom.star3.classList.toggle('is-active', stars >= 3);
  }

  function cancelVictoryTimer() {
    victoryScheduled = false;
    if (victoryTimeoutId !== null) {
      clearTimeout(victoryTimeoutId);
      victoryTimeoutId = null;
    }
  }

  function cancelDemoHint() {
    if (demoStepTimers.length > 0) {
      for (const timer of demoStepTimers) {
        clearTimeout(timer);
      }
      demoStepTimers = [];
    }
    demoDrawing = false;
  }

  function cancelActiveDraft() {
    if (activePointerId !== null) {
      try {
        canvas.releasePointerCapture(activePointerId);
      } catch (_) {
        // Ignore if pointer already released
      }
    }
    if (pointerMode && pointerMode !== 'erase') {
      audio.endBrush();
    }
    activePointerId = null;
    pointerMode = null;
    rawPathPoints = [];
    startPt = null;
    currentPt = null;
    lastErasePt = null;
    draftStroke = null;
  }

  function renderChapterList() {
    if (!dom.chapterList) return;
    dom.chapterList.textContent = '';

    LEVELS.forEach((level, index) => {
      const earnedStars = Number(progress.stars[level.id] || 0);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'chapter-card';
      if (currentMode === 'journey' && index === currentLevelIndex) {
        card.classList.add('is-current');
      }
      if (earnedStars > 0) {
        card.classList.add('is-completed');
      }

      const numEl = document.createElement('span');
      numEl.className = 'chapter-numeral';
      numEl.textContent = level.chapter || String(level.id);

      const infoEl = document.createElement('div');
      infoEl.className = 'chapter-info';

      const titleEl = document.createElement('div');
      titleEl.className = 'chapter-title';
      titleEl.textContent = level.title || `Chapter ${level.id}`;
      infoEl.appendChild(titleEl);

      if (level.subtitle) {
        const subEl = document.createElement('div');
        subEl.className = 'chapter-subtitle';
        subEl.textContent = level.subtitle;
        infoEl.appendChild(subEl);
      }

      const starsWrap = document.createElement('div');
      starsWrap.className = 'chapter-stars';
      starsWrap.setAttribute('aria-label', `${earnedStars} of 3 seals earned`);
      for (let s = 1; s <= 3; s++) {
        const starSpan = document.createElement('span');
        starSpan.className = 'chapter-star';
        if (s <= earnedStars) {
          starSpan.classList.add('is-earned', 'is-active');
        }
        starSpan.textContent = s <= earnedStars ? '印' : '·';
        starsWrap.appendChild(starSpan);
      }

      card.appendChild(numEl);
      card.appendChild(infoEl);
      card.appendChild(starsWrap);

      card.addEventListener('click', () => {
        unlockAudio('mode');
        setHidden(dom.chapterDrawer, true);
        setHidden(dom.introOverlay, true);
        loadJourneyLevel(index);
      });

      dom.chapterList.appendChild(card);
    });
  }

  function populateSandboxControls() {
    if (dom.selectScale) {
      dom.selectScale.textContent = '';
      for (const scaleId of SCALES) {
        const opt = document.createElement('option');
        opt.value = scaleId;
        opt.textContent = SCALE_LABELS[scaleId] || scaleId;
        dom.selectScale.appendChild(opt);
      }
    }

    if (dom.presetList) {
      dom.presetList.textContent = '';
      SANDBOX_PRESETS.forEach((preset, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preset-btn';
        btn.dataset.presetIndex = String(idx);
        if (idx === currentPresetIndex) {
          btn.classList.add('is-active');
        }

        const titleSpan = document.createElement('span');
        titleSpan.className = 'preset-title';
        titleSpan.textContent = preset.name || `Kinetic Sculpture ${idx + 1}`;
        btn.appendChild(titleSpan);

        if (preset.subtitle) {
          const subSpan = document.createElement('span');
          subSpan.className = 'preset-subtitle';
          subSpan.textContent = preset.subtitle;
          btn.appendChild(subSpan);
        }

        btn.addEventListener('click', () => {
          unlockAudio('mode');
          enterSandboxMode(idx);
        });

        dom.presetList.appendChild(btn);
      });
    }
  }

  function syncActivePresetButtons() {
    if (!dom.presetList) return;
    const buttons = dom.presetList.querySelectorAll('.preset-btn');
    buttons.forEach((btn, idx) => {
      const active = idx === currentPresetIndex;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function loadJourneyLevel(index) {
    cancelVictoryTimer();
    cancelDemoHint();
    cancelActiveDraft();

    currentMode = 'journey';
    currentLevelIndex = clamp(index, 0, Math.max(0, LEVELS.length - 1));
    progress.lastLevelIndex = currentLevelIndex;
    saveProgress(progress);

    const level = LEVELS[currentLevelIndex];
    if (!level) return;

    isPaused = false;
    syncPauseButton();

    levelStuckSec = 0;
    levelMissCount = 0;
    hintTraceActive = false;
    stuckChimed = false;
    stuckCoachDismissed = false;
    audio.notifyUserInteraction();

    setHidden(dom.victoryModal, true);
    setHidden(dom.chapterDrawer, true);
    setHidden(dom.sandboxPanel, true);
    setHidden(dom.inkMeterWrap, false);
    setHidden(dom.levelBanner, false);
    setHidden(dom.btnDemoHint, false);

    if (dom.tabJourney) dom.tabJourney.classList.add('is-active');
    if (dom.tabSandbox) dom.tabSandbox.classList.remove('is-active');

    world.loadLevel(level);
    audio.setScale(level.scale || 'yo');

    const heading = formatChapterHeading(level);
    if (dom.currentChapterLabel) {
      dom.currentChapterLabel.textContent = heading;
    }
    if (dom.bannerChapter) {
      dom.bannerChapter.textContent = `Chapter ${level.id} · ${level.chapter}`;
    }
    if (dom.bannerTitle) {
      dom.bannerTitle.textContent = heading;
    }
    if (dom.bannerHint) {
      dom.bannerHint.textContent = level.hint || '';
    }

    if (Array.isArray(level.allowedTools) && level.allowedTools.length > 0) {
      const demoTool =
        level.id <= 7 && Array.isArray(level.demoSolution) && level.demoSolution[0]
          ? level.demoSolution[0].type
          : null;
      if (demoTool && level.allowedTools.includes(demoTool)) {
        activeTool = demoTool;
      } else {
        activeTool = level.allowedTools[level.allowedTools.length - 1];
      }
    }
    syncToolLocksForLevel(level);
    updateInkHud();
    renderChapterList();
  }

  function enterSandboxMode(presetIndex = currentPresetIndex) {
    cancelVictoryTimer();
    cancelDemoHint();
    cancelActiveDraft();

    currentMode = 'sandbox';
    currentPresetIndex = clamp(presetIndex, 0, Math.max(0, SANDBOX_PRESETS.length - 1));
    const preset = SANDBOX_PRESETS[currentPresetIndex] || SANDBOX_PRESETS[0];

    isPaused = false;
    syncPauseButton();

    hintTraceActive = false;
    audio.notifyUserInteraction();

    setHidden(dom.victoryModal, true);
    setHidden(dom.chapterDrawer, true);
    setHidden(dom.inkMeterWrap, true);
    setHidden(dom.btnDemoHint, true);
    setHidden(dom.hintTalisman, true);
    setHidden(dom.sandboxPanel, false);
    setHidden(dom.levelBanner, false);

    if (dom.tabJourney) dom.tabJourney.classList.remove('is-active');
    if (dom.tabSandbox) dom.tabSandbox.classList.add('is-active');

    if (preset) {
      world.loadSandboxPreset(preset);
      const scale = preset.scale || 'yo';
      audio.setScale(scale);
      if (dom.selectScale) {
        dom.selectScale.value = scale;
      }

      const bpm = Number(preset.bpm) || 72;
      const gravityScale = Number.isFinite(preset.gravityScale) ? preset.gravityScale : 1.0;
      const gravityPct = Math.round(gravityScale * 100);

      if (dom.sliderBpm) dom.sliderBpm.value = String(bpm);
      if (dom.valBpm) dom.valBpm.textContent = `${bpm}`;
      if (dom.sliderGravity) dom.sliderGravity.value = String(gravityPct);
      if (dom.valGravity) dom.valGravity.textContent = `${gravityPct}%`;

      world.setSandboxParams({ bpm, gravityScale });

      if (dom.currentChapterLabel) {
        dom.currentChapterLabel.textContent = `自在 · ${preset.name || 'Sound Garden'}`;
      }
      if (dom.bannerChapter) {
        dom.bannerChapter.textContent = '自在 · Zen Sound Garden';
      }
      if (dom.bannerTitle) {
        dom.bannerTitle.textContent = preset.name || 'Kinetic Sound Garden';
      }
      if (dom.bannerHint) {
        dom.bannerHint.textContent =
          preset.subtitle || 'Unlimited sumi ink & 24k gold — sculpt your own eternal resonance.';
      }
    }

    syncToolLocksForLevel(null);
    syncActivePresetButtons();
    renderChapterList();
  }

  function playGentlePlacementCue(stroke) {
    if (!stroke || !audioUnlocked || isMuted) return;
    const pts = stroke.points || [];
    const midX =
      pts.length > 0
        ? pts.reduce((acc, p) => acc + p.x, 0) / pts.length
        : WORLD_WIDTH * 0.5;
    const pan = clamp((midX / WORLD_WIDTH) * 2 - 1, -0.85, 0.85);
    const pitchNorm = Number.isFinite(stroke.pitchNorm) ? stroke.pitchNorm : 0.5;

    if (stroke.type === 'bamboo') {
      audio.playBamboo(pitchNorm, 0.42, pan);
    } else if (stroke.type === 'koto') {
      audio.playKoto(pitchNorm, 0.45, pan);
    } else if (stroke.type === 'biwa') {
      audio.playBiwa(pitchNorm, 0.46, pan);
    } else if (stroke.type === 'wind') {
      audio.playWindSwell(pitchNorm, 0.38, pan);
    } else if (stroke.type === 'chime') {
      audio.playChime(pitchNorm, 0.44, pan);
    } else if (stroke.type === 'bell') {
      audio.playBell(pitchNorm, 0.44, pan);
    } else if (stroke.type === 'taiko') {
      audio.playTaiko(pitchNorm, 0.5, pan);
    }
  }

  function playDemoHintSolution() {
    if (currentMode !== 'journey') return;
    const level = LEVELS[currentLevelIndex];
    if (!level || !Array.isArray(level.demoSolution) || level.demoSolution.length === 0) return;

    hintTraceActive = false;
    levelStuckSec = 0;
    levelMissCount = 0;
    audio.notifyUserInteraction();

    unlockAudio('tap');
    cancelVictoryTimer();
    cancelDemoHint();
    cancelActiveDraft();
    setHidden(dom.victoryModal, true);

    isPaused = false;
    syncPauseButton();

    // Reset level to exact t=0 initial state and pause world stepping briefly
    // while each calligraphic solution stroke is brushed onto the parchment one by one.
    world.loadLevel(level);
    updateInkHud();
    demoDrawing = true;

    const solutionStrokes = level.demoSolution;
    const stepDelayMs = 110;

    solutionStrokes.forEach((strokeDef, idx) => {
      const timerId = setTimeout(() => {
        const clonedStroke = {
          type: strokeDef.type,
          points: Array.isArray(strokeDef.points)
            ? strokeDef.points.map((p) => ({ x: p.x, y: p.y }))
            : [],
          radius: strokeDef.radius,
        };
        const created = world.addStroke(clonedStroke);
        if (created) {
          playGentlePlacementCue(created);
        }
        updateInkHud();

        if (idx === solutionStrokes.length - 1) {
          demoStepTimers = [];
          demoDrawing = false;
        }
      }, idx * stepDelayMs);

      demoStepTimers.push(timerId);
    });
  }

  function populateVictoryStars(earnedStars) {
    if (!dom.victoryStars) return;
    const existingChildren = Array.from(dom.victoryStars.children);
    if (existingChildren.length >= 3) {
      existingChildren.forEach((child, idx) => {
        const earned = idx < earnedStars;
        child.classList.toggle('is-earned', earned);
        child.classList.toggle('is-active', earned);
      });
    } else {
      dom.victoryStars.textContent = '';
      for (let i = 0; i < 3; i++) {
        const seal = document.createElement('span');
        seal.className = 'victory-star';
        if (i < earnedStars) {
          seal.classList.add('is-earned', 'is-active');
        }
        seal.textContent = '印';
        dom.victoryStars.appendChild(seal);
      }
    }
  }

  function handleLevelVictory() {
    if (victoryScheduled || currentMode !== 'journey') return;
    victoryScheduled = true;

    const level = LEVELS[currentLevelIndex];
    const earnedStars = clamp(world.getStarCount(), 1, 3);
    const usedInk = Math.round(world.getInkUsed());
    const budgetInk = world.getInkBudget();

    if (level) {
      const prevStars = Number(progress.stars[level.id] || 0);
      if (earnedStars > prevStars) {
        progress.stars[level.id] = earnedStars;
      }
      saveProgress(progress);
    }

    updateInkHud();
    renderChapterList();

    victoryTimeoutId = setTimeout(() => {
      victoryTimeoutId = null;
      if (currentMode !== 'journey') return;

      if (dom.victoryTitle && level) {
        dom.victoryTitle.textContent = formatChapterHeading(level);
      }
      if (dom.victoryInkStat) {
        dom.victoryInkStat.textContent = `Ink Spent: ${usedInk} / ${budgetInk} 墨`;
      }
      populateVictoryStars(earnedStars);

      if (dom.btnNextLevel) {
        const hasNext = currentLevelIndex < LEVELS.length - 1;
        dom.btnNextLevel.dataset.isFinal = String(!hasNext);
        dom.btnNextLevel.textContent = hasNext ? '次章 · Next Chapter' : '初章 · First Chapter';
      }

      setHidden(dom.victoryModal, false);
      if (audioUnlocked && !isMuted) {
        audio.playUiClick('seal');
      }
    }, 1100);
  }

  function eraseAlongSegment(fromPt, toPt) {
    const dx = toPt.x - fromPt.x;
    const dy = toPt.y - fromPt.y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 10));
    let erasedAny = false;

    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 1 : i / steps;
      const sx = fromPt.x + dx * t;
      const sy = fromPt.y + dy * t;
      if (world.removeStrokeAt(sx, sy, ERASE_HIT_RADIUS)) {
        erasedAny = true;
      }
    }

    if (erasedAny) {
      audio.notifyUserInteraction();
      updateInkHud();
      const now = performance.now();
      if (audioUnlocked && !isMuted && now - lastEraseSoundAt > 45) {
        lastEraseSoundAt = now;
        audio.playUiClick('erase');
      }
    }
  }

  function updatePathDraft(cursorX, cursorY) {
    const previewRaw = [...rawPathPoints];
    const last = previewRaw[previewRaw.length - 1];
    if (last && Math.hypot(cursorX - last.x, cursorY - last.y) >= 2) {
      previewRaw.push({ x: cursorX, y: cursorY });
    }
    const smoothed = smoothPathPoints(previewRaw);
    const arcLen = computeArcLength(smoothed);
    const cost = estimateStrokeCost(activeTool, smoothed);
    const valid = arcLen >= MIN_PATH_LENGTH && canAffordCost(cost);
    const pitchNorm = audio.lengthToPitchNorm(Math.max(arcLen, MIN_PATH_LENGTH));
    const pitchInfo = audio.getPitchGlyph(pitchNorm);

    draftStroke = {
      type: activeTool,
      points: smoothed,
      valid,
      cost,
      pitchGlyph: pitchInfo.glyph,
      pitchNote: pitchInfo.noteName,
    };
    return { pitchNorm, arcLen };
  }

  function updateKotoDraft(endX, endY) {
    const stringType = activeTool === 'biwa' ? 'biwa' : 'koto';
    const pts = [startPt, { x: endX, y: endY }];
    const spanLen = Math.hypot(endX - startPt.x, endY - startPt.y);
    const cost = estimateStrokeCost(stringType, pts);
    const valid = spanLen >= MIN_KOTO_LENGTH && canAffordCost(cost);
    const pitchNorm = audio.lengthToPitchNorm(Math.max(spanLen, MIN_KOTO_LENGTH));
    const pitchInfo = audio.getPitchGlyph(pitchNorm);

    draftStroke = {
      type: stringType,
      points: pts,
      valid,
      cost,
      pitchGlyph: pitchInfo.glyph,
      pitchNote: pitchInfo.noteName,
    };
    return { pitchNorm, spanLen };
  }

  function updateBellDraft(radius) {
    const padType = activeTool === 'taiko' ? 'taiko' : 'bell';
    const pts = [startPt];
    const cost = estimateStrokeCost(padType, pts, radius);
    const valid = canAffordCost(cost);
    const pitchNorm = bellRadiusToPitchNorm(radius);
    const pitchInfo = audio.getPitchGlyph(pitchNorm);

    draftStroke = {
      type: padType,
      points: pts,
      radius,
      valid,
      cost,
      pitchGlyph: pitchInfo.glyph,
      pitchNote: pitchInfo.noteName,
    };
    return { pitchNorm };
  }

  // Unified Pointer Drawing & Erasing on #game-canvas
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (
      isIntroOpen() ||
      isOverlayOpen(dom.victoryModal) ||
      isOverlayOpen(dom.chapterDrawer) ||
      isOverlayOpen(dom.helpModal)
    ) {
      return;
    }

    if (activePointerId !== null) return;

    const isRightClick = e.button === 2 || e.buttons === 2;
    if (!isRightClick && e.button !== 0 && e.button !== undefined) return;

    unlockAudio(null);

    if (demoDrawing) {
      cancelDemoHint();
    }

    const worldPt = renderer.screenToWorld(e.clientX, e.clientY);
    hoverWorld = worldPt;
    const wx = clamp(worldPt.x, 10, WORLD_WIDTH - 10);
    const wy = clamp(worldPt.y, 10, WORLD_HEIGHT - 10);

    const shouldErase = isRightClick || activeTool === 'erase';

    if (!shouldErase && !isToolAllowed(activeTool)) {
      if (audioUnlocked && !isMuted) audio.playUiClick('tap');
      return;
    }

    activePointerId = e.pointerId;
    lastPointerMoveAt = performance.now();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {
      // Ignore synthetic pointer capture failures
    }

    if (shouldErase) {
      pointerMode = 'erase';
      lastErasePt = { x: wx, y: wy };
      eraseAlongSegment(lastErasePt, lastErasePt);
      return;
    }

    if (activeTool === 'bamboo' || activeTool === 'wind' || activeTool === 'chime') {
      pointerMode = 'draw_path';
      rawPathPoints = [{ x: wx, y: wy }];
      audio.startBrush(activeTool);
      const { pitchNorm } = updatePathDraft(wx, wy);
      audio.updateBrush(0.28, clamp(wx / WORLD_WIDTH, 0, 1), pitchNorm);
      if (currentMode === 'sandbox') sandboxUserEdited = true;
    } else if (activeTool === 'koto' || activeTool === 'biwa') {
      pointerMode = 'draw_koto';
      startPt = { x: wx, y: wy };
      currentPt = { x: wx, y: wy };
      audio.startBrush(activeTool);
      const { pitchNorm } = updateKotoDraft(wx, wy);
      audio.updateBrush(0.28, clamp(wx / WORLD_WIDTH, 0, 1), pitchNorm);
      if (currentMode === 'sandbox') sandboxUserEdited = true;
    } else if (activeTool === 'bell' || activeTool === 'taiko') {
      pointerMode = 'draw_bell';
      startPt = { x: wx, y: wy };
      bellRadius = activeTool === 'taiko' ? 38 : BELL_DEFAULT_RADIUS;
      bellDragged = false;
      audio.startBrush(activeTool);
      const { pitchNorm } = updateBellDraft(bellRadius);
      audio.updateBrush(0.28, clamp(wx / WORLD_WIDTH, 0, 1), pitchNorm);
      if (currentMode === 'sandbox') sandboxUserEdited = true;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const worldPt = renderer.screenToWorld(e.clientX, e.clientY);
    hoverWorld = worldPt;

    if (e.pointerId !== activePointerId || !pointerMode) return;

    const wx = clamp(worldPt.x, 8, WORLD_WIDTH - 8);
    const wy = clamp(worldPt.y, 8, WORLD_HEIGHT - 8);
    const now = performance.now();
    const dtMs = Math.max(4, now - lastPointerMoveAt);

    if (pointerMode === 'erase') {
      const nextPt = { x: wx, y: wy };
      eraseAlongSegment(lastErasePt || nextPt, nextPt);
      lastErasePt = nextPt;
      lastPointerMoveAt = now;
      return;
    }

    if (pointerMode === 'draw_path') {
      const last = rawPathPoints[rawPathPoints.length - 1];
      const dist = Math.hypot(wx - last.x, wy - last.y);
      if (dist >= MIN_POINT_SPACING && rawPathPoints.length < 180) {
        rawPathPoints.push({ x: wx, y: wy });
      }
      const { pitchNorm } = updatePathDraft(wx, wy);
      const speedNorm = clamp(((dist / dtMs) * 1000) / 950, 0, 1);
      const xNorm = clamp(wx / WORLD_WIDTH, 0, 1);
      audio.updateBrush(speedNorm, xNorm, pitchNorm);
      lastPointerMoveAt = now;
    } else if (pointerMode === 'draw_koto') {
      const prev = currentPt || startPt;
      const moveDist = Math.hypot(wx - prev.x, wy - prev.y);
      currentPt = { x: wx, y: wy };
      const { pitchNorm } = updateKotoDraft(wx, wy);
      const speedNorm = clamp(((moveDist / dtMs) * 1000) / 800, 0, 1);
      const xNorm = clamp(wx / WORLD_WIDTH, 0, 1);
      audio.updateBrush(speedNorm, xNorm, pitchNorm);
      lastPointerMoveAt = now;
    } else if (pointerMode === 'draw_bell') {
      const dragDist = Math.hypot(wx - startPt.x, wy - startPt.y);
      const maxPadR = activeTool === 'taiko' ? 64 : BELL_MAX_RADIUS;
      const minPadR = activeTool === 'taiko' ? 26 : BELL_MIN_RADIUS;
      const defPadR = activeTool === 'taiko' ? 38 : BELL_DEFAULT_RADIUS;
      if (dragDist > 8) {
        bellDragged = true;
        bellRadius = Math.round(clamp(dragDist, minPadR, maxPadR));
      } else if (!bellDragged) {
        bellRadius = defPadR;
      }
      const { pitchNorm } = updateBellDraft(bellRadius);
      const speedNorm = clamp(dragDist / 120, 0.12, 0.75);
      const xNorm = clamp(startPt.x / WORLD_WIDTH, 0, 1);
      audio.updateBrush(speedNorm, xNorm, pitchNorm);
      lastPointerMoveAt = now;
    }
  });

  function finishPointerInteraction(e, commit) {
    if (e.pointerId !== activePointerId) return;

    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch (_) {
      // Ignore release errors
    }

    const mode = pointerMode;
    if (mode && mode !== 'erase') {
      audio.endBrush();
    }

    if (commit && mode && mode !== 'erase') {
      const worldPt = renderer.screenToWorld(e.clientX, e.clientY);
      const wx = clamp(worldPt.x, 8, WORLD_WIDTH - 8);
      const wy = clamp(worldPt.y, 8, WORLD_HEIGHT - 8);

      if (mode === 'draw_path') {
        const last = rawPathPoints[rawPathPoints.length - 1];
        if (last && Math.hypot(wx - last.x, wy - last.y) >= 3) {
          rawPathPoints.push({ x: wx, y: wy });
        }
        const finalPoints = smoothPathPoints(rawPathPoints);
        const arcLen = computeArcLength(finalPoints);
        if (arcLen >= MIN_PATH_LENGTH) {
          const created = world.addStroke({ type: activeTool, points: finalPoints });
          if (created) {
            updateInkHud();
            playGentlePlacementCue(created);
          } else if (audioUnlocked && !isMuted) {
            audio.playUiClick('tap');
          }
        }
      } else if (mode === 'draw_koto') {
        const endPt = { x: wx, y: wy };
        const spanLen = Math.hypot(endPt.x - startPt.x, endPt.y - startPt.y);
        if (spanLen >= MIN_KOTO_LENGTH) {
          const stringType = activeTool === 'biwa' ? 'biwa' : 'koto';
          const created = world.addStroke({ type: stringType, points: [startPt, endPt] });
          if (created) {
            updateInkHud();
            playGentlePlacementCue(created);
          } else if (audioUnlocked && !isMuted) {
            audio.playUiClick('tap');
          }
        }
      } else if (mode === 'draw_bell') {
        const padType = activeTool === 'taiko' ? 'taiko' : 'bell';
        const defPadR = padType === 'taiko' ? 38 : BELL_DEFAULT_RADIUS;
        const radius = bellDragged ? bellRadius : defPadR;
        const created = world.addStroke({ type: padType, points: [startPt], radius });
        if (created) {
          updateInkHud();
          playGentlePlacementCue(created);
        } else if (audioUnlocked && !isMuted) {
          audio.playUiClick('tap');
        }
      }
    }

    activePointerId = null;
    pointerMode = null;
    rawPathPoints = [];
    startPt = null;
    currentPt = null;
    lastErasePt = null;
    draftStroke = null;
  }

  canvas.addEventListener('pointerup', (e) => finishPointerInteraction(e, true));
  canvas.addEventListener('pointercancel', (e) => finishPointerInteraction(e, false));
  canvas.addEventListener('pointerleave', () => {
    if (activePointerId === null) {
      hoverWorld = null;
    }
  });

  // Wire Intro Overlay & Navigation Buttons
  if (dom.btnEnterJourney) {
    dom.btnEnterJourney.addEventListener('click', () => {
      unlockAudio('seal');
      setHidden(dom.introOverlay, true);
      loadJourneyLevel(currentLevelIndex);
    });
  }

  if (dom.btnEnterSandbox) {
    dom.btnEnterSandbox.addEventListener('click', () => {
      unlockAudio('seal');
      setHidden(dom.introOverlay, true);
      enterSandboxMode(0);
    });
  }

  if (dom.btnHome) {
    dom.btnHome.addEventListener('click', () => {
      unlockAudio('tap');
      cancelVictoryTimer();
      cancelDemoHint();
      cancelActiveDraft();
      setHidden(dom.chapterDrawer, true);
      setHidden(dom.victoryModal, true);
      setHidden(dom.helpModal, true);
      setHidden(dom.introOverlay, false);
    });
  }

  if (dom.tabJourney) {
    dom.tabJourney.addEventListener('click', () => {
      unlockAudio('mode');
      setHidden(dom.introOverlay, true);
      loadJourneyLevel(currentLevelIndex);
    });
  }

  if (dom.tabSandbox) {
    dom.tabSandbox.addEventListener('click', () => {
      unlockAudio('mode');
      setHidden(dom.introOverlay, true);
      enterSandboxMode(currentPresetIndex);
    });
  }

  // Wire Chapter Drawer
  if (dom.btnChapters) {
    dom.btnChapters.addEventListener('click', () => {
      unlockAudio('tap');
      const willOpen = dom.chapterDrawer ? dom.chapterDrawer.classList.contains('is-hidden') : false;
      if (willOpen) {
        renderChapterList();
        setHidden(dom.helpModal, true);
      }
      setHidden(dom.chapterDrawer, !willOpen);
    });
  }

  if (dom.btnCloseChapters) {
    dom.btnCloseChapters.addEventListener('click', () => {
      unlockAudio('tap');
      setHidden(dom.chapterDrawer, true);
    });
  }

  if (dom.chapterDrawer) {
    dom.chapterDrawer.addEventListener('click', (e) => {
      if (e.target === dom.chapterDrawer) {
        setHidden(dom.chapterDrawer, true);
      }
    });
  }

  // Wire Audio, Theme & Help Cluster
  if (dom.btnAmbient) {
    dom.btnAmbient.addEventListener('click', async () => {
      ambientActive = !ambientActive;
      syncAmbientButton();
      await unlockAudio('tap');
      audio.setAmbient(ambientActive);
    });
  }

  if (dom.btnMute) {
    dom.btnMute.addEventListener('click', async () => {
      isMuted = !isMuted;
      syncMuteButton();
      await unlockAudio(null);
      audio.setMuted(isMuted);
      if (!isMuted) {
        audio.playUiClick('tap');
      }
    });
  }

  if (dom.btnTheme) {
    dom.btnTheme.addEventListener('click', () => {
      unlockAudio('mode');
      applyTheme(currentTheme === 'washi' ? 'urushi' : 'washi');
    });
  }

  if (dom.btnHelp) {
    dom.btnHelp.addEventListener('click', () => {
      unlockAudio('tap');
      const willOpen = dom.helpModal ? dom.helpModal.classList.contains('is-hidden') : false;
      if (willOpen) {
        setHidden(dom.chapterDrawer, true);
      }
      setHidden(dom.helpModal, !willOpen);
    });
  }

  if (dom.btnCloseHelp) {
    dom.btnCloseHelp.addEventListener('click', () => {
      unlockAudio('tap');
      setHidden(dom.helpModal, true);
    });
  }

  if (dom.helpModal) {
    dom.helpModal.addEventListener('click', (e) => {
      if (e.target === dom.helpModal) {
        setHidden(dom.helpModal, true);
      }
    });
  }

  // Wire Tool Dock & Playback Controls
  for (const btn of toolButtons) {
    btn.addEventListener('click', () => {
      unlockAudio(null);
      const tool = btn.dataset.tool;
      if (tool) {
        selectTool(tool, true);
      }
    });
  }

  if (dom.btnEmit) {
    dom.btnEmit.addEventListener('click', () => {
      unlockAudio('tap');
      if (isPaused) {
        isPaused = false;
        syncPauseButton();
      }
      world.spawnBurst();
    });
  }

  if (dom.btnPause) {
    dom.btnPause.addEventListener('click', () => {
      unlockAudio('tap');
      isPaused = !isPaused;
      syncPauseButton();
    });
  }

  if (dom.btnUndo) {
    dom.btnUndo.addEventListener('click', () => {
      unlockAudio(null);
      audio.notifyUserInteraction();
      cancelDemoHint();
      const undone = world.undoStroke();
      updateInkHud();
      if (audioUnlocked && !isMuted) {
        audio.playUiClick(undone ? 'erase' : 'tap');
      }
    });
  }

  if (dom.btnClear) {
    dom.btnClear.addEventListener('click', () => {
      unlockAudio(null);
      audio.notifyUserInteraction();
      cancelDemoHint();
      cancelVictoryTimer();
      world.clearStrokes();
      world.clearPearls();
      updateInkHud();
      if (audioUnlocked && !isMuted) {
        audio.playUiClick('erase');
      }
    });
  }

  if (dom.btnDemoHint) {
    dom.btnDemoHint.addEventListener('click', () => {
      playDemoHintSolution();
    });
  }

  // Wire Sandbox Panel Controls
  if (dom.btnToggleSandboxPanel && dom.sandboxPanel) {
    dom.btnToggleSandboxPanel.addEventListener('click', () => {
      unlockAudio('tap');
      const collapsed = dom.sandboxPanel.classList.toggle('is-collapsed');
      dom.btnToggleSandboxPanel.setAttribute('aria-expanded', String(!collapsed));
      const labelSpan = dom.btnToggleSandboxPanel.querySelector('span');
      if (labelSpan) {
        labelSpan.textContent = collapsed ? 'Open' : 'Fold';
      }
    });
  }

  if (dom.selectScale) {
    dom.selectScale.addEventListener('change', () => {
      unlockAudio('tap');
      audio.setScale(dom.selectScale.value);
    });
  }

  function applySandboxSliders() {
    const bpm = Number(dom.sliderBpm?.value) || 72;
    const gravityPct = Number(dom.sliderGravity?.value) || 100;
    if (dom.valBpm) dom.valBpm.textContent = `${bpm}`;
    if (dom.valGravity) dom.valGravity.textContent = `${gravityPct}%`;
    world.setSandboxParams({ bpm, gravityScale: gravityPct / 100 });
  }

  if (dom.sliderBpm) {
    dom.sliderBpm.addEventListener('input', applySandboxSliders);
  }
  if (dom.sliderGravity) {
    dom.sliderGravity.addEventListener('input', applySandboxSliders);
  }

  // Wire Victory Modal Buttons
  if (dom.btnReplayLevel) {
    dom.btnReplayLevel.addEventListener('click', () => {
      unlockAudio('mode');
      setHidden(dom.victoryModal, true);
      loadJourneyLevel(currentLevelIndex);
    });
  }

  if (dom.btnNextLevel) {
    dom.btnNextLevel.addEventListener('click', () => {
      unlockAudio('seal');
      setHidden(dom.victoryModal, true);
      const nextIdx = (currentLevelIndex + 1) % LEVELS.length;
      loadJourneyLevel(nextIdx);
    });
  }

  if (dom.btnVictorySandbox) {
    dom.btnVictorySandbox.addEventListener('click', () => {
      unlockAudio('mode');
      setHidden(dom.victoryModal, true);
      enterSandboxMode(0);
    });
  }

  // Subtle hover micro-sound on interactive buttons
  const hoverTargets = document.querySelectorAll('button');
  hoverTargets.forEach((btn) => {
    btn.addEventListener('pointerenter', () => {
      if (!audioUnlocked || isMuted || btn.disabled) return;
      const now = performance.now();
      if (now - lastHoverSoundAt > 75) {
        lastHoverSoundAt = now;
        audio.playUiHover();
      }
    });
  });

  // Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    const target = e.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLTextAreaElement ||
      (target instanceof HTMLElement && target.isContentEditable)
    ) {
      return;
    }

    if (e.key === 'Escape') {
      if (activePointerId !== null) {
        cancelActiveDraft();
        return;
      }
      let closedAny = false;
      if (isOverlayOpen(dom.helpModal)) {
        setHidden(dom.helpModal, true);
        closedAny = true;
      }
      if (isOverlayOpen(dom.chapterDrawer)) {
        setHidden(dom.chapterDrawer, true);
        closedAny = true;
      }
      if (isOverlayOpen(dom.victoryModal)) {
        setHidden(dom.victoryModal, true);
        closedAny = true;
      }
      if (isOverlayOpen(dom.recordModal)) {
        if (dom.recordAudioPreview) dom.recordAudioPreview.pause();
        setHidden(dom.recordModal, true);
        closedAny = true;
      }
      if (isOverlayOpen(dom.songbookModal)) {
        setHidden(dom.songbookModal, true);
        closedAny = true;
      }
      if (closedAny && audioUnlocked && !isMuted) {
        audio.playUiClick('tap');
      }
      return;
    }

    if (isIntroOpen()) return;

    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.key >= '1' && e.key <= '8') {
        const idx = Number(e.key) - 1;
        selectTool(TOOL_ORDER[idx], true);
        return;
      }

      if (e.code === 'Space') {
        if (target instanceof HTMLButtonElement) return;
        e.preventDefault();
        isPaused = !isPaused;
        syncPauseButton();
        if (audioUnlocked && !isMuted) audio.playUiClick('tap');
        return;
      }

      if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        if (isPaused) {
          isPaused = false;
          syncPauseButton();
        }
        world.spawnBurst();
        if (audioUnlocked && !isMuted) audio.playUiClick('tap');
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        triggerHintProp();
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        audio.notifyUserInteraction();
        cancelDemoHint();
        cancelVictoryTimer();
        world.clearStrokes();
        world.clearPearls();
        updateInkHud();
        if (audioUnlocked && !isMuted) audio.playUiClick('erase');
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        isMuted = !isMuted;
        syncMuteButton();
        audio.setMuted(isMuted);
        if (!isMuted && audioUnlocked) audio.playUiClick('tap');
        return;
      }

      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        applyTheme(currentTheme === 'washi' ? 'urushi' : 'washi');
        if (audioUnlocked && !isMuted) audio.playUiClick('mode');
        return;
      }
    }

    if ((e.key === 'z' || e.key === 'Z') && !e.altKey) {
      e.preventDefault();
      audio.notifyUserInteraction();
      cancelDemoHint();
      const undone = world.undoStroke();
      updateInkHud();
      if (audioUnlocked && !isMuted) {
        audio.playUiClick(undone ? 'erase' : 'tap');
      }
    }
  });

  // Responsive Stage Resize
  const handleResize = () => renderer.resize();
  window.addEventListener('resize', handleResize);
  if (typeof ResizeObserver !== 'undefined' && dom.stageContainer) {
    const ro = new ResizeObserver(handleResize);
    ro.observe(dom.stageContainer);
  }

  // Initial Setup & Living Title Background (SANDBOX_PRESETS[0] running silently behind #intro-overlay)
  applyTheme(currentTheme);
  syncAmbientButton();
  syncMuteButton();
  syncPauseButton();
  populateSandboxControls();
  renderChapterList();
  renderer.resize();

  if (SANDBOX_PRESETS.length > 0) {
    world.loadSandboxPreset(SANDBOX_PRESETS[0]);
  } else if (LEVELS.length > 0) {
    loadJourneyLevel(currentLevelIndex);
  }

  if (!isIntroOpen()) {
    loadJourneyLevel(currentLevelIndex);
  }

  // Main 60fps Simulation & Render Loop
  let lastFrameTime = performance.now();

  function isAnyModalOpen(introVisible) {
    return (
      introVisible ||
      isOverlayOpen(dom.chapterDrawer) ||
      isOverlayOpen(dom.victoryModal) ||
      isOverlayOpen(dom.helpModal) ||
      isOverlayOpen(dom.recordModal) ||
      isOverlayOpen(dom.songbookModal)
    );
  }

  /**
   * 2-Stage Golden Hint Talisman Prop (錦囊提示道具):
   * - 1st activation: unveils the glowing solution brushwork stencil on canvas and selects the needed instrument
   *   so the player can trace and solve it with their own hand.
   * - 2nd activation: summons the Spirit Brush (靈筆代畫) to demonstrate & solve automatically.
   */
  function triggerHintProp() {
    if (currentMode !== 'journey' || isIntroOpen()) return;
    const level = LEVELS[currentLevelIndex];
    if (!level || !Array.isArray(level.demoSolution) || level.demoSolution.length === 0) return;

    if (!hintTraceActive) {
      unlockAudio('seal');
      audio.notifyUserInteraction();
      hintTraceActive = true;
      stuckCoachDismissed = false;

      const existingStrokes = world.getState()?.strokes || [];
      const nextNeeded =
        level.demoSolution.find((ds) => !existingStrokes.some((es) => es.type === ds.type)) ||
        level.demoSolution[0];
      if (nextNeeded && nextNeeded.type && isToolAllowed(nextNeeded.type)) {
        selectTool(nextNeeded.type, false);
      }
      return;
    }

    hintTraceActive = false;
    playDemoHintSolution();
  }

  function syncHintTalismanDom(ws, introVisible) {
    if (!dom.hintTalisman) return;
    const anyModal = isAnyModalOpen(introVisible);
    const shouldShow = currentMode === 'journey' && !anyModal && !demoDrawing && Boolean(ws && !ws.levelWon);
    setHidden(dom.hintTalisman, !shouldShow);
    if (!shouldShow) return;

    const isStuck = levelStuckSec >= STUCK_TIME_SEC || levelMissCount >= STUCK_MISS_COUNT;
    if (isStuck && !stuckChimed && !hintTraceActive) {
      stuckChimed = true;
      if (audioUnlocked && !isMuted) {
        audio.playChime(0.72, 0.22, 0.35);
      }
    }

    dom.hintTalisman.classList.toggle('is-trace-active', hintTraceActive);
    dom.hintTalisman.classList.toggle('is-stuck-ready', isStuck && !hintTraceActive);

    if (dom.hintTalismanLabel) {
      const nextLabel = hintTraceActive ? '靈筆代畫' : isStuck ? '✨ 錦囊提示' : '錦囊提示';
      if (dom.hintTalismanLabel.textContent !== nextLabel) {
        dom.hintTalismanLabel.textContent = nextLabel;
      }
    }
  }

  if (dom.hintTalisman) {
    dom.hintTalisman.addEventListener('click', () => {
      triggerHintProp();
    });
  }

  if (dom.btnTutorialDemo) {
    dom.btnTutorialDemo.addEventListener('click', () => {
      if (currentMode === 'journey') {
        triggerHintProp();
      }
    });
  }

  if (dom.btnSkipTutorial) {
    dom.btnSkipTutorial.addEventListener('click', () => {
      hintTraceActive = false;
      stuckCoachDismissed = true;
      tutorialDismissed = true;
      try {
        window.localStorage.setItem('sumi_ne_tutorial_v1', 'dismissed');
      } catch (_) {
        // Ignore storage errors
      }
      setHidden(dom.tutorialCoach, true);
      if (audioUnlocked && !isMuted) {
        audio.playUiClick('tap');
      }
    });
  }

  // Progressive 1-Chapter-1-Instrument Curriculum Metadata (Chapters 2 through 7)
  const CHAPTER_INSTRUMENT_CURRICULUM = {
    2: {
      tool: 'koto',
      label: '金繕 (2)',
      badge: '新樂器 2/7 · 金繕',
      text: '已解鎖並選好「金繕」！沿虛線拉出繃緊金弦，像彈床般將露珠高高彈越石柱',
      sub: 'Koto unlocked — drag along the dashed guide to stretch a golden trampoline string',
      step2Text: '金弦已繃緊！觀察露珠高彈越過石柱點亮雙燈 — 角度若偏可右鍵擦除微調，或點「錦囊提示」',
    },
    3: {
      tool: 'wind',
      label: '青嵐 (3)',
      badge: '新樂器 3/7 · 青嵐',
      text: '已解鎖並選好「青嵐」！沿虛線由左下往右上揮出風帶，逆重力托起露珠飛越山峰',
      sub: 'Wind unlocked — sweep upward along the dashed guide from 起筆 to 收筆 over the stone peak',
      step2Text: '風帶已成形！觀察露珠乘風越峰點亮雙燈 — 角度若偏可右鍵擦除微調，或點「錦囊提示」',
    },
    4: {
      tool: 'bell',
      label: '朱印 (4)',
      badge: '新樂器 4/7 · 朱印',
      text: '已解鎖並選好「朱印」！在虛線圓心點擊或拖曳大小落印，將雙泉露珠左右分流點亮雙燈',
      sub: 'Bell unlocked — click or drag at the dashed circle center to split twin streams left and right',
      step2Text: '朱印已落定！觀察雙泉露珠左右分流點亮雙燈 — 位置若偏可右鍵擦除重蓋，或點「錦囊提示」',
    },
    5: {
      tool: 'taiko',
      label: '雷鼓 (5)',
      badge: '新樂器 5/7 · 雷鼓',
      text: '已解鎖並選好「雷鼓」！在右側水鏡下方的虛線圓心落印，用 1.55 倍強勁鼓面將露珠轟上高空燈籠',
      sub: 'Taiko unlocked — stamp an Odaiko war-drum at the dashed ring to launch warped pearls skyward',
      step2Text: '雷鼓已落印！觀察水鏡穿出的露珠被轟上高空風鈴燈 — 位置若偏可右鍵擦除微調，或點「錦囊提示」',
    },
    6: {
      tool: 'biwa',
      label: '琵琶 (6)',
      badge: '新樂器 6/7 · 琵琶',
      text: '已解鎖並選好「琵琶」！沿虛線拉出溫潤絲弦，柔和緩衝露珠從石崖下方低空滑入渦潮',
      sub: 'Biwa unlocked — stretch a warm, cushioned silk string so pearls glide beneath the cliff into the vortex',
      step2Text: '絲弦已成調！觀察露珠溫潤低空滑入渦潮點亮雙燈 — 角度若偏可右鍵擦除微調，或點「錦囊提示」',
    },
    7: {
      tool: 'chime',
      label: '冰磬 (7)',
      badge: '新樂器 7/7 · 冰磬',
      text: '已解鎖並選好「冰磬」！沿虛線橫跨三道水柱畫出穿透音簾，賦予露珠 2 倍共鳴能量點亮三才燈',
      sub: 'Chime unlocked — drape a pass-through crystal curtain across all 3 streams for 2x lantern charge',
      step2Text: '冰磬音簾已垂掛！受祝福的青玉露珠擁有 2 倍點燈能量 — 若未覆蓋三泉可右鍵擦除補畫，或點「錦囊提示」',
    },
  };

  function computeOnboardingState(ws, introVisible) {
    const anyModal = isAnyModalOpen(introVisible);

    if (anyModal || demoDrawing || !ws || ws.levelWon) {
      return { key: 'hidden', guide: null, coach: null };
    }

    const strokes = Array.isArray(ws.strokes) ? ws.strokes : [];
    const isStuck = levelStuckSec >= STUCK_TIME_SEC || levelMissCount >= STUCK_MISS_COUNT;

    if (currentMode === 'journey') {
      const level = LEVELS[currentLevelIndex];
      if (!level) return { key: 'hidden', guide: null, coach: null };

      // Stage 1 Hint Prop Active: always display the glowing brushwork stencil on canvas (even if tutorial was dismissed)
      if (hintTraceActive) {
        return {
          key: `hint_trace_${level.id}_${strokes.length}`,
          guide: { strokes: level.demoSolution || [], callouts: [] },
          coach: {
            badge: '錦囊影跡',
            text: '已浮現過關筆跡並選好樂器！沿虛線自行描繪（舊筆畫可右鍵擦除），或再點一次「靈筆代畫」自動過關',
            sub: 'Trace the glowing brushwork stencil yourself (right-click to erase old strokes), or tap Auto-Brush',
            showDemo: true,
            demoLabel: '靈筆代畫',
          },
        };
      }

      if (!tutorialDismissed) {
        if (level.id === 1) {
          if (strokes.length === 0) {
            const demo0 = Array.isArray(level.demoSolution) ? level.demoSolution[0] : null;
            const em = Array.isArray(level.emitters) ? level.emitters[0] : null;
            const ln = Array.isArray(level.lanterns) ? level.lanterns[0] : null;
            const st = Array.isArray(level.stones) ? level.stones[0] : null;
            const callouts = [];
            if (em) callouts.push({ x: em.x, y: em.y, dx: 112, dy: -22, title: '露泉 · 水珠落下' });
            if (st) callouts.push({ x: st.x, y: st.y, dx: -110, dy: 28, title: '乾墨石 · 碰觸吸收' });
            if (ln) callouts.push({ x: ln.x, y: ln.y, dx: 118, dy: -36, title: '風鈴燈 · 引露點亮' });

            return {
              key: 'j1_step1',
              guide: { stroke: demo0, callouts },
              coach: {
                badge: '新樂器 1/7 · 墨竹',
                text: '按住畫布沿虛線拖曳，畫出「墨竹」將落下的露珠導流彈入風鈴燈',
                sub: 'Bamboo unlocked — drag along the dashed guide to curve falling dewdrops into the lantern',
                showDemo: true,
                demoLabel: '錦囊提示',
              },
            };
          }

          if (!isStuck || stuckCoachDismissed) {
            return {
              key: 'j1_step2',
              guide: null,
              coach: {
                badge: '指引 2/2',
                text: '很好！觀察露珠彈入風鈴燈 — 畫錯可按右鍵擦除，或點「錦囊提示」顯現最佳筆跡',
                sub: 'Watch pearls light the lantern — right-click to erase & refine, or tap Hint Prop',
                showDemo: true,
                demoLabel: '錦囊提示',
              },
            };
          }
        }

        // Progressive 1-Chapter-1-Instrument guided curriculum for Chapters 2 through 7
        const lesson = CHAPTER_INSTRUMENT_CURRICULUM[level.id];
        if (lesson) {
          const demo0 = Array.isArray(level.demoSolution) ? level.demoSolution[0] : null;
          const hasTargetStroke = strokes.some((s) => s.type === lesson.tool);

          // Player manually switched to an earlier tool and drew a blocker instead of the chapter's featured instrument
          if (strokes.length > 0 && !hasTargetStroke) {
            return {
              key: `j${level.id}_wrong_tool`,
              guide: { stroke: demo0, callouts: [] },
              coach: {
                badge: `請切換 · ${lesson.label}`,
                text: `本章專教「${lesson.label}」！剛才的筆畫可能擋住露珠，請右鍵擦除後改用「${lesson.label}」沿虛線描繪，或點「錦囊提示」`,
                sub: `Right-click to erase existing strokes, select ${lesson.label}, and trace the dashed guide`,
                showDemo: true,
                demoLabel: '錦囊提示',
              },
            };
          }

          if (strokes.length === 0) {
            return {
              key: `j${level.id}_step1`,
              guide: { stroke: demo0, callouts: [] },
              coach: {
                badge: lesson.badge,
                text: lesson.text,
                sub: lesson.sub,
                showDemo: true,
                demoLabel: '錦囊提示',
              },
            };
          }

          if (!isStuck || stuckCoachDismissed) {
            return {
              key: `j${level.id}_step2`,
              guide: null,
              coach: {
                badge: '試奏觀察 2/2',
                text: lesson.step2Text,
                sub: 'Watch pearls awaken every lantern — right-click to erase & adjust, or tap Hint Prop (H)',
                showDemo: true,
                demoLabel: '錦囊提示',
              },
            };
          }
        }

        // Chapter 8 Grand Finale: all 7 instruments unlocked
        if (level.id === 8 && strokes.length === 0 && (!isStuck || stuckCoachDismissed)) {
          return {
            key: 'j8_finale_intro',
            guide: null,
            coach: {
              badge: '終章合奏 · 七器全開',
              text: '七種樂器已悉數習得！自由組合引露穿過水鏡與渦潮點亮三燈；卡關時可點擊右上「錦囊提示」',
              sub: 'All 7 instruments unlocked — combine them freely, or use the Hint Talisman (H) anytime',
              showDemo: true,
              demoLabel: '錦囊提示',
            },
          };
        }
      }

      // Gentle stuck helper card whenever the player has been stuck for 15s+ or 7+ stone misses
      if (isStuck && !stuckCoachDismissed) {
        return {
          key: `j${level.id}_stuck_nudge`,
          guide: null,
          coach: {
            badge: '錦囊就緒',
            text: '久思未破？點擊「錦囊提示」(H) 可在畫布浮現過關筆跡供你描繪，再點一次可靈筆代畫！',
            sub: 'Stuck? Tap Hint Prop (H) once to reveal the brushwork stencil on canvas, or twice to auto-solve',
            showDemo: true,
            demoLabel: '錦囊提示',
          },
        };
      }

      return { key: 'hidden', guide: null, coach: null };
    }

    // Sandbox gentle one-line welcome before user draws
    if (currentMode === 'sandbox' && !sandboxUserEdited && !tutorialDismissed) {
      return {
        key: 'sandbox_intro',
        guide: null,
        coach: {
          badge: '自在庭園',
          text: '可直接畫出 7 種樂器參與合奏，或按底部「錄音」將作品存為本地 .wav 音訊',
          sub: 'Brush freely with 7 instruments, or tap Record to save a lossless .wav composition',
          showDemo: false,
        },
      };
    }

    return { key: 'hidden', guide: null, coach: null };
  }

  function syncTutorialCoachDom(onboarding) {
    if (!dom.tutorialCoach) return;
    if (onboarding.key === lastTutorialKey) return;
    lastTutorialKey = onboarding.key;

    if (!onboarding.coach) {
      setHidden(dom.tutorialCoach, true);
      return;
    }

    if (dom.tutorialBadge) dom.tutorialBadge.textContent = onboarding.coach.badge;
    if (dom.tutorialText) dom.tutorialText.textContent = onboarding.coach.text;
    if (dom.tutorialSub) dom.tutorialSub.textContent = onboarding.coach.sub;
    if (dom.btnTutorialDemo) {
      dom.btnTutorialDemo.textContent = onboarding.coach.demoLabel || '錦囊提示';
      setHidden(dom.btnTutorialDemo, !onboarding.coach.showDemo);
    }
    setHidden(dom.tutorialCoach, false);
  }

  // ============================================================================
  // Live WAV Recording Studio, Local Songbook & Resonance Harmony Rank
  // ============================================================================
  const STORAGE_SONGS_KEY = 'sumi_ne_songs_v1';
  let latestRecording = null;
  let sessionNoteCount = 0;
  const sessionInstruments = new Set();

  function formatMmSs(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function getHarmonyStatus() {
    const instCount = sessionInstruments.size;
    if (sessionNoteCount >= 40 && instCount >= 3) {
      return { rank: '天籟', level: 4, notes: sessionNoteCount, instCount };
    }
    if (sessionNoteCount >= 18 || instCount >= 3) {
      return { rank: '雅樂', level: 3, notes: sessionNoteCount, instCount };
    }
    if (sessionNoteCount >= 6) {
      return { rank: '清韻', level: 2, notes: sessionNoteCount, instCount };
    }
    return { rank: '初響', level: 1, notes: sessionNoteCount, instCount };
  }

  function resetHarmonyTracker() {
    sessionNoteCount = 0;
    sessionInstruments.clear();
    if (dom.harmonyPill) setHidden(dom.harmonyPill, true);
  }

  function recordMusicalEvent(ev) {
    if (!ev || !ev.type) return;
    const map = {
      hit_bamboo: '墨竹',
      hit_koto: '金繕',
      enter_wind: '青嵐',
      hit_bell: '朱印',
      hit_taiko: '雷鼓',
      hit_biwa: '琵琶',
      hit_chime: '冰磬',
      hit_lantern: '風鈴',
    };
    const label = map[ev.type];
    if (!label) return;
    sessionNoteCount += 1;
    sessionInstruments.add(label);

    if (dom.harmonyPill && sessionNoteCount >= 4) {
      const st = getHarmonyStatus();
      if (dom.harmonyRank) dom.harmonyRank.textContent = st.rank;
      if (dom.harmonyMeta) dom.harmonyMeta.textContent = `${st.notes} 音 · ${st.instCount} 樂器共鳴`;
      setHidden(dom.harmonyPill, false);
    }
  }

  function generatePoeticTitle() {
    const prefixes = ['秋雨', '月影', '松煙', '暮色', '青嵐', '曉露', '寒梅', '星廻', '水鏡', '金繕'];
    const suffixes = ['雅樂曲', '風鈴調', '古箏吟', '竹韻譜', '共鳴賦', '清音集', '夜想曲'];
    const p = prefixes[Math.floor(Math.random() * prefixes.length)];
    const s = suffixes[Math.floor(Math.random() * suffixes.length)];
    return `${p}${s}`;
  }

  function loadSavedSongs() {
    try {
      const raw = window.localStorage.getItem(STORAGE_SONGS_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function persistSavedSongs(songs) {
    try {
      window.localStorage.setItem(STORAGE_SONGS_KEY, JSON.stringify(songs.slice(0, 30)));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function snapshotCurrentComposition(customTitle) {
    const ws = world.getState();
    const title = (customTitle || '').trim() || generatePoeticTitle();
    const bpm = dom.sliderBpm ? Number(dom.sliderBpm.value) || 72 : 72;
    const gravityScale = dom.sliderGravity ? (Number(dom.sliderGravity.value) || 100) / 100 : 1.0;
    const status = getHarmonyStatus();

    return {
      id: `song_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      version: 1,
      title,
      rank: status.rank,
      scale: audio.getScale() || 'yo',
      bpm,
      gravityScale,
      createdAt: new Date().toISOString(),
      emitters: (ws.emitters || []).map((e) => ({
        id: e.id,
        x: e.x,
        y: e.y,
        angle: e.angle,
        speed: e.speed,
        interval: e.interval,
        color: e.color,
      })),
      lanterns: (ws.lanterns || []).map((l) => ({
        id: l.id,
        x: l.x,
        y: l.y,
        radius: l.radius,
        requiredHits: l.requiredHits,
        decayRate: l.decayRate,
        harmonicIndex: l.harmonicIndex,
      })),
      stones: (ws.stones || []).map((s) => ({ ...s })),
      vortices: (ws.vortices || []).map((v) => ({ ...v })),
      portals: (ws.portals || []).map((p) => ({ ...p })),
      strokes: (ws.strokes || []).map((st) => ({
        type: st.type,
        points: (st.points || []).map((pt) => ({ x: Math.round(pt.x * 10) / 10, y: Math.round(pt.y * 10) / 10 })),
        radius: st.radius,
      })),
    };
  }

  function triggerFileDownload(blobOrUrl, filename, isUrl = false) {
    const url = isUrl ? blobOrUrl : URL.createObjectURL(blobOrUrl);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (!isUrl) {
      setTimeout(() => {
        try { URL.revokeObjectURL(url); } catch (_) {}
      }, 2000);
    }
  }

  function sanitizeFilename(name) {
    const cleaned = (name || 'sumi-ne-song').replace(/[\\/:*?"<>|]+/g, '_').trim();
    return cleaned || 'sumi-ne-song';
  }

  function exportSongJson(song) {
    const blob = new Blob([JSON.stringify(song, null, 2)], { type: 'application/json' });
    triggerFileDownload(blob, `${sanitizeFilename(song.title)}.sumi-ne.json`, false);
  }

  function loadSongIntoSandbox(song) {
    if (!song || typeof song !== 'object') return;
    cancelVictoryTimer();
    cancelDemoHint();
    cancelActiveDraft();
    resetHarmonyTracker();

    currentMode = 'sandbox';
    isPaused = false;
    syncPauseButton();

    setHidden(dom.introOverlay, true);
    setHidden(dom.victoryModal, true);
    setHidden(dom.chapterDrawer, true);
    setHidden(dom.songbookModal, true);
    setHidden(dom.recordModal, true);
    setHidden(dom.inkMeterWrap, true);
    setHidden(dom.btnDemoHint, true);
    setHidden(dom.sandboxPanel, false);
    setHidden(dom.levelBanner, false);

    if (dom.tabJourney) dom.tabJourney.classList.remove('is-active');
    if (dom.tabSandbox) dom.tabSandbox.classList.add('is-active');

    world.loadSandboxPreset(song);
    const scale = song.scale || 'yo';
    audio.setScale(scale);
    if (dom.selectScale) dom.selectScale.value = scale;

    const bpm = Number(song.bpm) || 72;
    const gravityScale = Number.isFinite(song.gravityScale) ? song.gravityScale : 1.0;
    const gravityPct = Math.round(gravityScale * 100);
    if (dom.sliderBpm) dom.sliderBpm.value = String(bpm);
    if (dom.valBpm) dom.valBpm.textContent = `${bpm}`;
    if (dom.sliderGravity) dom.sliderGravity.value = String(gravityPct);
    if (dom.valGravity) dom.valGravity.textContent = `${gravityPct}%`;
    world.setSandboxParams({ bpm, gravityScale });

    if (dom.currentChapterLabel) dom.currentChapterLabel.textContent = `曲集 · ${song.title}`;
    if (dom.bannerChapter) dom.bannerChapter.textContent = '私家曲集 · MY COMPOSITION';
    if (dom.bannerTitle) dom.bannerTitle.textContent = song.title || 'Untitled Composition';
    if (dom.bannerHint) {
      dom.bannerHint.textContent = `音階：${SCALE_LABELS[scale] || scale} · BPM ${bpm} · 可繼續加筆或按「錄音」匯出 .wav`;
    }
    syncToolLocksForLevel(null);
    sandboxUserEdited = true;
    unlockAudio('mode');
  }

  function renderSongbookList() {
    if (!dom.songbookList) return;
    const songs = loadSavedSongs();
    dom.songbookList.innerHTML = '';

    if (songs.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'songbook-empty';
      empty.textContent = '還沒有收藏的曲譜。點上方「保存當前畫面為曲譜」，或在遊玩時按下底部「錄音」錄下你的作品吧！';
      dom.songbookList.appendChild(empty);
      return;
    }

    for (const song of songs) {
      const item = document.createElement('div');
      item.className = 'songbook-item';

      const info = document.createElement('div');
      info.className = 'songbook-item-info';

      const titleEl = document.createElement('div');
      titleEl.className = 'songbook-item-title';
      titleEl.textContent = song.title || '無題曲';

      const metaEl = document.createElement('div');
      metaEl.className = 'songbook-item-meta';
      const strokeCount = Array.isArray(song.strokes) ? song.strokes.length : 0;
      const scaleLabel = SCALE_LABELS[song.scale] || song.scale || 'yo';
      metaEl.textContent = `${song.rank || '清韻'} · ${strokeCount} 筆樂器 · ${scaleLabel}`;

      info.appendChild(titleEl);
      info.appendChild(metaEl);

      const actions = document.createElement('div');
      actions.className = 'songbook-item-actions';

      const btnPlay = document.createElement('button');
      btnPlay.type = 'button';
      btnPlay.className = 'songbook-mini-btn is-primary';
      btnPlay.textContent = '演奏';
      btnPlay.addEventListener('click', () => loadSongIntoSandbox(song));

      const btnJson = document.createElement('button');
      btnJson.type = 'button';
      btnJson.className = 'songbook-mini-btn';
      btnJson.textContent = '.json';
      btnJson.title = '匯出曲譜到本地';
      btnJson.addEventListener('click', () => exportSongJson(song));

      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'songbook-mini-btn is-danger';
      btnDel.textContent = '刪';
      btnDel.title = '刪除曲譜';
      btnDel.addEventListener('click', () => {
        const next = loadSavedSongs().filter((s) => s.id !== song.id);
        persistSavedSongs(next);
        renderSongbookList();
      });

      actions.appendChild(btnPlay);
      actions.appendChild(btnJson);
      actions.appendChild(btnDel);

      item.appendChild(info);
      item.appendChild(actions);
      dom.songbookList.appendChild(item);
    }
  }

  function syncRecordButtonUi() {
    const rec = audio.isRecording();
    if (dom.btnRecord) {
      dom.btnRecord.classList.toggle('is-recording', rec);
      dom.btnRecord.setAttribute('aria-pressed', String(rec));
    }
    if (dom.recTimer) {
      dom.recTimer.textContent = rec ? formatMmSs(audio.getRecordingDuration()) : '錄音';
    }
  }

  async function toggleRecording() {
    await unlockAudio(null);
    if (!audio.isRecording()) {
      if (isPaused) {
        isPaused = false;
        syncPauseButton();
      }
      const started = audio.startRecording();
      if (started) {
        syncRecordButtonUi();
      }
      return;
    }

    const result = audio.stopRecording();
    syncRecordButtonUi();
    if (!result) return;

    if (latestRecording && latestRecording.url) {
      try { URL.revokeObjectURL(latestRecording.url); } catch (_) {}
    }
    latestRecording = result;

    const status = getHarmonyStatus();
    if (dom.recordRankBadge) dom.recordRankBadge.textContent = status.rank;
    if (dom.recordMetaText) {
      const khz = ((result.sampleRate || 44100) / 1000).toFixed(1);
      dom.recordMetaText.textContent = `${formatMmSs(result.durationSec)} · ${khz}kHz Stereo WAV · ${status.notes} 音`;
    }
    if (dom.recordTitleInput) dom.recordTitleInput.value = generatePoeticTitle();
    if (dom.recordAudioPreview) {
      dom.recordAudioPreview.src = result.url;
      dom.recordAudioPreview.load();
    }
    if (dom.recordStatusMsg) dom.recordStatusMsg.textContent = '';
    setHidden(dom.recordModal, false);
  }

  if (dom.btnRecord) {
    dom.btnRecord.addEventListener('click', () => {
      toggleRecording();
    });
  }

  if (dom.btnSongbook) {
    dom.btnSongbook.addEventListener('click', () => {
      unlockAudio('tap');
      renderSongbookList();
      setHidden(dom.songbookModal, false);
    });
  }

  if (dom.btnCloseRecord) {
    dom.btnCloseRecord.addEventListener('click', () => {
      if (dom.recordAudioPreview) dom.recordAudioPreview.pause();
      setHidden(dom.recordModal, true);
    });
  }

  if (dom.btnCloseSongbook) {
    dom.btnCloseSongbook.addEventListener('click', () => {
      setHidden(dom.songbookModal, true);
    });
  }

  if (dom.btnDownloadWav) {
    dom.btnDownloadWav.addEventListener('click', () => {
      if (!latestRecording || !latestRecording.url) return;
      const title = (dom.recordTitleInput && dom.recordTitleInput.value.trim()) || generatePoeticTitle();
      triggerFileDownload(latestRecording.url, `${sanitizeFilename(title)}.wav`, true);
      if (dom.recordStatusMsg) dom.recordStatusMsg.textContent = `已開始下載無損音訊：${sanitizeFilename(title)}.wav`;
    });
  }

  if (dom.btnSaveSongLocal) {
    dom.btnSaveSongLocal.addEventListener('click', () => {
      const title = (dom.recordTitleInput && dom.recordTitleInput.value.trim()) || generatePoeticTitle();
      const song = snapshotCurrentComposition(title);
      const songs = [song, ...loadSavedSongs()];
      persistSavedSongs(songs);
      if (dom.recordStatusMsg) dom.recordStatusMsg.textContent = `已收入「我的曲集」：《${song.title}》`;
      if (audioUnlocked && !isMuted) audio.playUiClick('seal');
    });
  }

  if (dom.btnExportSongJson) {
    dom.btnExportSongJson.addEventListener('click', () => {
      const title = (dom.recordTitleInput && dom.recordTitleInput.value.trim()) || generatePoeticTitle();
      const song = snapshotCurrentComposition(title);
      exportSongJson(song);
      if (dom.recordStatusMsg) dom.recordStatusMsg.textContent = `已匯出曲譜檔：${sanitizeFilename(song.title)}.sumi-ne.json`;
    });
  }

  if (dom.btnSaveCurrentCanvas) {
    dom.btnSaveCurrentCanvas.addEventListener('click', () => {
      const song = snapshotCurrentComposition('');
      const songs = [song, ...loadSavedSongs()];
      persistSavedSongs(songs);
      renderSongbookList();
      if (audioUnlocked && !isMuted) audio.playUiClick('seal');
    });
  }

  if (dom.btnImportSong && dom.inputImportSong) {
    dom.btnImportSong.addEventListener('click', () => dom.inputImportSong.click());
    dom.inputImportSong.addEventListener('change', (ev) => {
      const file = ev.target && ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          if (!parsed || !Array.isArray(parsed.strokes)) return;
          parsed.id = `song_${Date.now()}`;
          if (!parsed.title) parsed.title = file.name.replace(/\.sumi-ne\.json$|\.json$/i, '');
          const songs = [parsed, ...loadSavedSongs()];
          persistSavedSongs(songs);
          loadSongIntoSandbox(parsed);
        } catch (_) {
          // Ignore malformed json
        } finally {
          dom.inputImportSong.value = '';
        }
      };
      reader.readAsText(file);
    });
  }

  if (dom.btnVictorySaveSong) {
    dom.btnVictorySaveSong.addEventListener('click', () => {
      const level = LEVELS[currentLevelIndex];
      const title = level ? `${level.chapter} · ${level.title} 自奏曲` : generatePoeticTitle();
      const song = snapshotCurrentComposition(title);
      const songs = [song, ...loadSavedSongs()];
      persistSavedSongs(songs);
      dom.btnVictorySaveSong.textContent = '已收入曲集 ✓';
      if (audioUnlocked && !isMuted) audio.playUiClick('seal');
      setTimeout(() => {
        if (dom.btnVictorySaveSong) dom.btnVictorySaveSong.textContent = '收入曲集 · Save Song';
      }, 2200);
    });
  }

  if (dom.recordModal) {
    dom.recordModal.addEventListener('click', (e) => {
      if (e.target === dom.recordModal) {
        if (dom.recordAudioPreview) dom.recordAudioPreview.pause();
        setHidden(dom.recordModal, true);
      }
    });
  }

  if (dom.songbookModal) {
    dom.songbookModal.addEventListener('click', (e) => {
      if (e.target === dom.songbookModal) setHidden(dom.songbookModal, true);
    });
  }

  function tick(now) {
    window.requestAnimationFrame(tick);

    const dt = clamp((now - lastFrameTime) / 1000, 0.001, 0.033);
    lastFrameTime = now;

    const introVisible = isIntroOpen();
    const anyModal = isAnyModalOpen(introVisible);

    if (audio.isRecording() && dom.recTimer) {
      dom.recTimer.textContent = formatMmSs(audio.getRecordingDuration());
    }

    if (!isPaused && !demoDrawing) {
      const wasWon = Boolean(world.getState()?.levelWon);
      const events = world.step(dt) || [];

      if (events.length > 0) {
        renderer.ingestEvents(events);
      }

      let sawWinEvent = false;
      for (const ev of events) {
        if (!introVisible && audioUnlocked) {
          audio.handlePhysicsEvent(ev);
          recordMusicalEvent(ev);
        }
        if (!anyModal && currentMode === 'journey' && !wasWon && ev.type === 'hit_stone') {
          levelMissCount += 1;
        }
        if (ev.type === 'level_win') {
          sawWinEvent = true;
        }
      }

      const nowWon = Boolean(world.getState()?.levelWon);
      if (currentMode === 'journey' && !anyModal && !nowWon) {
        levelStuckSec += dt;
      }

      if (!introVisible && currentMode === 'journey' && (sawWinEvent || (!wasWon && nowWon))) {
        hintTraceActive = false;
        if (!sawWinEvent && audioUnlocked && !isMuted) {
          audio.playLevelComplete();
        }
        handleLevelVictory();
      }
    }

    const worldState = world.getState();
    const onboarding = computeOnboardingState(worldState, introVisible);
    syncTutorialCoachDom(onboarding);
    syncHintTalismanDom(worldState, introVisible);

    const interactionState = {
      activeTool: pointerMode === 'erase' ? 'erase' : activeTool,
      draftStroke,
      hoverWorld,
      paused: isPaused,
      tutorialGuide: onboarding.guide,
    };

    renderer.render(worldState, interactionState);

    if (dom.oscCanvas) {
      audio.getWaveformData(waveBuf);
      renderer.renderOscilloscope(dom.oscCanvas, waveBuf);
    }
  }

  window.requestAnimationFrame(tick);

  const api = {
    audio,
    world,
    renderer,
    loadJourneyLevel,
    enterSandboxMode,
    playDemoHintSolution,
    triggerHintProp,
    selectTool,
    applyTheme,
    getMode: () => currentMode,
    getCurrentLevelIndex: () => currentLevelIndex,
  };
  window.__SUMI_NE__ = api;
  return api;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initSumiNeApp(), { once: true });
  } else {
    initSumiNeApp();
  }
}
