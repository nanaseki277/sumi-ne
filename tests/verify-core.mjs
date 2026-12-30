#!/usr/bin/env node
/**
 * 墨音 · SUMI-NE — Core Automated Verification Suite
 * Owner: @verifier (Read-only on product files)
 *
 * Verifies:
 * 1. All ES modules (levels.js, audio.js, physics.js, renderer.js, main.js) & scripts/bundle.mjs parse cleanly,
 *    and headless imports/contracts for levels, audio, physics, renderer succeed without NaNs or missing exports.
 * 2. Every getElementById('...') / #id referenced in src/main.js (and all 55 contract IDs) exists in index.html.
 * 3. All 8 Journey chapters in LEVELS win (state.levelWon === true) within <= 20s when demoSolution strokes are applied,
 *    achieving world.getStarCount() === 3 and inkUsed <= inkBudget.
 * 4. All 3 SANDBOX_PRESETS produce >= 25 musical physics events over 15s of simulation without throwing or stalling.
 * 5. dist/sumi-ne.html exists, has zero external http(s) script/link/CSS dependencies (and zero un-inlined local scripts/stylesheets),
 *    contains all required DOM IDs, and compiles its inline <script> cleanly via node:vm Script.
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = '/home/antigravity/sumi-ne';

const REQUIRED_FILES = [
  { rel: 'index.html', owner: '@design' },
  { rel: 'src/styles.css', owner: '@design' },
  { rel: 'src/levels.js', owner: '@physics' },
  { rel: 'src/physics.js', owner: '@physics' },
  { rel: 'src/audio.js', owner: '@audio' },
  { rel: 'src/renderer.js', owner: '@renderer' },
  { rel: 'src/main.js', owner: '@app' },
  { rel: 'scripts/bundle.mjs', owner: '@app' },
  { rel: 'dist/sumi-ne.html', owner: '@app' },
];

const ES_MODULES_TO_CHECK = [
  { rel: 'src/levels.js', owner: '@physics' },
  { rel: 'src/audio.js', owner: '@audio' },
  { rel: 'src/physics.js', owner: '@physics' },
  { rel: 'src/renderer.js', owner: '@renderer' },
  { rel: 'src/main.js', owner: '@app' },
  { rel: 'scripts/bundle.mjs', owner: '@app' },
];

const CONTRACT_DOM_IDS = [
  // 1. Canvas Stage
  'stage-container',
  'game-canvas',
  // 2. Intro Overlay
  'intro-overlay',
  'btn-enter-journey',
  'btn-enter-sandbox',
  // 3. Top Floating HUD
  'top-hud',
  'btn-home',
  'tab-journey',
  'tab-sandbox',
  'btn-chapters',
  'current-chapter-label',
  'ink-meter-wrap',
  'ink-bar-fill',
  'ink-text',
  'star-1',
  'star-2',
  'star-3',
  'osc-canvas',
  'btn-ambient',
  'btn-mute',
  'btn-theme',
  'btn-help',
  // 4. Chapter Poetic Banner
  'level-banner',
  'banner-chapter',
  'banner-title',
  'banner-hint',
  // 5. Bottom Instrument & Playback Dock
  'tool-dock',
  'tool-bamboo',
  'tool-koto',
  'tool-wind',
  'tool-bell',
  'tool-erase',
  'btn-emit',
  'btn-pause',
  'btn-undo',
  'btn-clear',
  'btn-demo-hint',
  // 6. Zen Sandbox Panel
  'sandbox-panel',
  'btn-toggle-sandbox-panel',
  'select-scale',
  'slider-bpm',
  'val-bpm',
  'slider-gravity',
  'val-gravity',
  'preset-list',
  // 7. Chapter Drawer
  'chapter-drawer',
  'btn-close-chapters',
  'chapter-list',
  // 8. Victory Modal
  'victory-modal',
  'victory-title',
  'victory-ink-stat',
  'victory-stars',
  'btn-replay-level',
  'btn-next-level',
  'btn-victory-sandbox',
  // 9. Help Modal
  'help-modal',
  'btn-close-help',
];

const MUSICAL_EVENT_TYPES = new Set([
  'hit_bamboo',
  'hit_koto',
  'enter_wind',
  'sustain_wind',
  'hit_bell',
  'hit_lantern',
  'lantern_lit',
  'portal_warp',
]);

const failures = [];
let passCount = 0;

function pass(msg) {
  passCount += 1;
  console.log(`  [PASS] ${msg}`);
}

function fail(owner, msg) {
  failures.push({ owner, msg });
  console.error(`  [FAIL] (${owner}) ${msg}`);
}

function stripJsComments(source) {
  return source.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/g,
    (match, strLiteral) => (strLiteral ? strLiteral : ' ')
  );
}

function extractHtmlIds(html) {
  const ids = new Set();
  for (const m of html.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)) {
    ids.add(m[1]);
  }
  return ids;
}

function extractReferencedIdsFromMain(mainSource) {
  const code = stripJsComments(mainSource);
  const referenced = new Set();
  const dynamicCreated = new Set();

  // Record any IDs dynamically created inside main.js templates or .id assignments
  for (const m of code.matchAll(/\bid\s*=\s*["']([^"'${}]+)["']/g)) {
    dynamicCreated.add(m[1]);
  }
  for (const m of code.matchAll(/\.id\s*=\s*["']([^"']+)["']/g)) {
    dynamicCreated.add(m[1]);
  }

  // 1. Direct document.getElementById('...')
  for (const m of code.matchAll(/\bgetElementById\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    referenced.add(m[1]);
  }

  // 2. Wrapper helpers around getElementById, e.g. const $ = (id) => document.getElementById(id)
  const byIdHelpers = new Set();
  for (const m of code.matchAll(
    /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*[^;\n]*\bgetElementById\b/g
  )) {
    byIdHelpers.add(m[1]);
  }
  for (const m of code.matchAll(
    /function\s+([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{[^}]*\bgetElementById\b/g
  )) {
    byIdHelpers.add(m[1]);
  }
  for (const helper of byIdHelpers) {
    const escaped = helper.replace(/\$/g, '\\$');
    const re = new RegExp(`(?<![.\\w$])${escaped}\\s*\\(\\s*['"]([^'"]+)['"]\\s*\\)`, 'g');
    for (const m of code.matchAll(re)) {
      referenced.add(m[1].replace(/^#/, ''));
    }
  }

  // 3. Direct querySelector / querySelectorAll / closest / matches containing #id
  const selectorCalls = [
    ...code.matchAll(/\b(?:querySelector|querySelectorAll|closest|matches)\s*\(\s*['"]([^'"]+)['"]\s*\)/g),
  ].map((m) => m[1]);

  // 4. Wrapper helpers around querySelector / querySelectorAll
  const qsHelpers = new Set();
  for (const m of code.matchAll(
    /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*[^;\n]*\bquerySelector(?:All)?\b/g
  )) {
    qsHelpers.add(m[1]);
  }
  for (const m of code.matchAll(
    /function\s+([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{[^}]*\bquerySelector(?:All)?\b/g
  )) {
    qsHelpers.add(m[1]);
  }
  for (const helper of qsHelpers) {
    if (byIdHelpers.has(helper)) continue;
    const escaped = helper.replace(/\$/g, '\\$');
    const re = new RegExp(`(?<![.\\w$])${escaped}\\s*\\(\\s*['"]([^'"]+)['"]\\s*\\)`, 'g');
    for (const m of code.matchAll(re)) {
      selectorCalls.push(m[1]);
    }
  }

  for (const sel of selectorCalls) {
    for (const idMatch of sel.matchAll(/#([A-Za-z][A-Za-z0-9_-]*)/g)) {
      referenced.add(idMatch[1]);
    }
  }

  // Remove any IDs that main.js itself dynamically constructs
  for (const dyn of dynamicCreated) {
    referenced.delete(dyn);
  }

  return referenced;
}

async function importModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  const url = `${pathToFileURL(fullPath).href}?t=${Date.now()}`;
  return import(url);
}

async function main() {
  console.log('=== 墨音 · SUMI-NE Automated Core Verification ===\n');

  // ---------------------------------------------------------------------------
  // 0. File presence check
  // ---------------------------------------------------------------------------
  console.log('1. Checking required files & ES module syntax...');
  const missingFiles = new Set();
  for (const f of REQUIRED_FILES) {
    const abs = path.join(ROOT, f.rel);
    if (!fs.existsSync(abs)) {
      missingFiles.add(f.rel);
      fail(f.owner, `Missing required file: ${f.rel}`);
    } else {
      const stat = fs.statSync(abs);
      if (stat.size === 0) {
        missingFiles.add(f.rel);
        fail(f.owner, `Empty file (0 bytes): ${f.rel}`);
      }
    }
  }
  if (missingFiles.size === 0) {
    pass(`All ${REQUIRED_FILES.length} required project & bundle files exist and are non-empty.`);
  }

  // ---------------------------------------------------------------------------
  // 1. Syntax check on all ES modules via node --check
  // ---------------------------------------------------------------------------
  for (const mod of ES_MODULES_TO_CHECK) {
    if (missingFiles.has(mod.rel)) continue;
    const abs = path.join(ROOT, mod.rel);
    try {
      execFileSync(process.execPath, ['--check', abs], { stdio: 'pipe' });
      pass(`${mod.rel} parses cleanly (node --check).`);
    } catch (err) {
      const stderr = err.stderr ? err.stderr.toString().trim() : err.message;
      fail(mod.owner, `Syntax error in ${mod.rel}:\n${stderr}`);
    }
  }

  // Dynamic imports & contract checks for levels.js, audio.js, physics.js, renderer.js
  let levelsMod = null;
  let audioMod = null;
  let physicsMod = null;
  let rendererMod = null;

  if (!missingFiles.has('src/levels.js')) {
    try {
      levelsMod = await importModule('src/levels.js');
      if (!Array.isArray(levelsMod.LEVELS) || levelsMod.LEVELS.length !== 8) {
        fail('@physics', `LEVELS must be an Array of 8 chapters (got ${levelsMod.LEVELS?.length}).`);
      } else {
        pass('src/levels.js exports LEVELS (8 chapters).');
      }
      if (!Array.isArray(levelsMod.SANDBOX_PRESETS) || levelsMod.SANDBOX_PRESETS.length !== 3) {
        fail(
          '@physics',
          `SANDBOX_PRESETS must be an Array of 3 presets (got ${levelsMod.SANDBOX_PRESETS?.length}).`
        );
      } else {
        pass('src/levels.js exports SANDBOX_PRESETS (3 kinetic sculptures).');
      }
    } catch (err) {
      fail('@physics', `Failed to import src/levels.js in Node: ${err.stack || err.message}`);
    }
  }

  let headlessAudio = null;
  if (!missingFiles.has('src/audio.js')) {
    try {
      audioMod = await importModule('src/audio.js');
      const { SCALES, SCALE_LABELS, SumiAudioEngine } = audioMod;
      const expectedScales = ['yo', 'miyakobushi', 'ryukyu', 'lydian', 'wholetone'];
      if (!Array.isArray(SCALES) || expectedScales.some((s) => !SCALES.includes(s))) {
        fail('@audio', `SCALES missing required entries (${JSON.stringify(SCALES)}).`);
      }
      if (!SCALE_LABELS || expectedScales.some((s) => typeof SCALE_LABELS[s] !== 'string')) {
        fail('@audio', 'SCALE_LABELS missing labels for one or more scales.');
      }
      if (typeof SumiAudioEngine !== 'function') {
        fail('@audio', 'SumiAudioEngine class export missing.');
      } else {
        headlessAudio = new SumiAudioEngine();
        const requiredAudioMethods = [
          'init',
          'resume',
          'setScale',
          'getScale',
          'setMasterVolume',
          'setMuted',
          'isMuted',
          'setAmbient',
          'isAmbientEnabled',
          'lengthToPitchNorm',
          'getPitchGlyph',
          'playBamboo',
          'playKoto',
          'playWindSwell',
          'playBell',
          'playLanternHit',
          'playLevelComplete',
          'playStoneAbsorb',
          'playPortalWarp',
          'playSpawn',
          'handlePhysicsEvent',
          'startBrush',
          'updateBrush',
          'endBrush',
          'playUiClick',
          'playUiHover',
          'getWaveformData',
        ];
        const missingMethods = requiredAudioMethods.filter((m) => typeof headlessAudio[m] !== 'function');
        if (missingMethods.length > 0) {
          fail('@audio', `SumiAudioEngine missing methods: ${missingMethods.join(', ')}`);
        } else {
          const validGlyphs = new Set(['宮', '商', '角', '徵', '羽']);
          let pitchOk = true;
          for (const scale of expectedScales) {
            headlessAudio.setScale(scale);
            if (headlessAudio.getScale() !== scale) {
              fail('@audio', `setScale('${scale}') did not persist in getScale().`);
              pitchOk = false;
            }
            for (const len of [40, 180, 420]) {
              const pNorm = headlessAudio.lengthToPitchNorm(len);
              if (!Number.isFinite(pNorm) || pNorm < 0 || pNorm > 1) {
                fail('@audio', `lengthToPitchNorm(${len}) returned invalid value: ${pNorm}`);
                pitchOk = false;
              }
              const info = headlessAudio.getPitchGlyph(pNorm);
              if (
                !info ||
                !validGlyphs.has(info.glyph) ||
                typeof info.noteName !== 'string' ||
                !Number.isFinite(info.freq) ||
                info.freq <= 0
              ) {
                fail('@audio', `getPitchGlyph(${pNorm}) in scale '${scale}' returned invalid object: ${JSON.stringify(info)}`);
                pitchOk = false;
              }
            }
          }
          const wave = new Uint8Array(64);
          headlessAudio.getWaveformData(wave);
          if (!wave.every((v) => v === 128)) {
            fail('@audio', 'getWaveformData when uninitialized should fill buffer centered at 128.');
            pitchOk = false;
          }
          if (pitchOk) {
            pass('src/audio.js exports SumiAudioEngine, SCALES, SCALE_LABELS & passes headless pitch/scale checks.');
          }
        }
      }
    } catch (err) {
      fail('@audio', `Failed to import/instantiate src/audio.js in headless Node: ${err.stack || err.message}`);
    }
  }

  if (!missingFiles.has('src/physics.js')) {
    try {
      physicsMod = await importModule('src/physics.js');
      const { WORLD_WIDTH, WORLD_HEIGHT, TOOL_INK_COST, PhysicsWorld } = physicsMod;
      if (WORLD_WIDTH !== 1200 || WORLD_HEIGHT !== 750) {
        fail('@physics', `Expected WORLD_WIDTH=1200, WORLD_HEIGHT=750 (got ${WORLD_WIDTH}x${WORLD_HEIGHT}).`);
      }
      if (!TOOL_INK_COST || typeof PhysicsWorld !== 'function') {
        fail('@physics', 'src/physics.js missing TOOL_INK_COST or PhysicsWorld export.');
      } else {
        const w = new PhysicsWorld();
        const reqMethods = [
          'loadLevel',
          'loadSandboxPreset',
          'setSandboxParams',
          'computeStrokeCost',
          'addStroke',
          'removeStrokeAt',
          'undoStroke',
          'clearStrokes',
          'clearPearls',
          'spawnBurst',
          'getInkUsed',
          'getInkBudget',
          'getStarCount',
          'step',
          'getState',
        ];
        const missingMethods = reqMethods.filter((m) => typeof w[m] !== 'function');
        if (missingMethods.length > 0) {
          fail('@physics', `PhysicsWorld missing required methods: ${missingMethods.join(', ')}`);
        } else {
          pass('src/physics.js exports PhysicsWorld (1200x750), TOOL_INK_COST & all required methods.');
        }
      }
    } catch (err) {
      fail('@physics', `Failed to import src/physics.js in Node: ${err.stack || err.message}`);
    }
  }

  if (!missingFiles.has('src/renderer.js')) {
    try {
      rendererMod = await importModule('src/renderer.js');
      const { SumiRenderer } = rendererMod;
      if (typeof SumiRenderer !== 'function') {
        fail('@renderer', 'src/renderer.js missing SumiRenderer class export.');
      } else {
        const reqProto = [
          'resize',
          'setTheme',
          'getTheme',
          'screenToWorld',
          'worldToScreen',
          'ingestEvents',
          'render',
          'renderOscilloscope',
        ];
        const missingProto = reqProto.filter((m) => typeof SumiRenderer.prototype[m] !== 'function');
        if (missingProto.length > 0) {
          fail('@renderer', `SumiRenderer missing prototype methods: ${missingProto.join(', ')}`);
        } else {
          pass('src/renderer.js exports SumiRenderer with all required prototype methods.');
        }
      }
    } catch (err) {
      fail('@renderer', `Failed to import src/renderer.js in Node: ${err.stack || err.message}`);
    }
  }

  // ---------------------------------------------------------------------------
  // 2. DOM ID cross-check between src/main.js and index.html
  // ---------------------------------------------------------------------------
  console.log('\n2. Cross-checking DOM IDs between src/main.js and index.html...');
  if (!missingFiles.has('index.html') && !missingFiles.has('src/main.js')) {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const mainJs = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
    const htmlIds = extractHtmlIds(indexHtml);

    const missingContractIds = CONTRACT_DOM_IDS.filter((id) => !htmlIds.has(id));
    if (missingContractIds.length > 0) {
      fail('@design', `index.html is missing contract DOM IDs: ${missingContractIds.join(', ')}`);
    } else {
      pass(`index.html contains all ${CONTRACT_DOM_IDS.length} required contract DOM IDs.`);
    }

    const mainIds = extractReferencedIdsFromMain(mainJs);
    const missingMainIds = [...mainIds].filter((id) => !htmlIds.has(id));
    if (missingMainIds.length > 0) {
      fail(
        '@app / @design',
        `src/main.js references DOM IDs not found in index.html: ${missingMainIds.join(', ')}`
      );
    } else {
      pass(`Every DOM ID referenced in src/main.js (${mainIds.size} unique IDs) exists in index.html.`);
    }
  }

  // ---------------------------------------------------------------------------
  // 3. All 8 Journey chapters solvability, 3-star rating & inkBudget verification
  // ---------------------------------------------------------------------------
  console.log('\n3. Simulating all 8 Journey chapters with demoSolution (<= 20s, 3 stars, inkUsed <= inkBudget)...');
  if (levelsMod?.LEVELS && physicsMod?.PhysicsWorld) {
    const { LEVELS } = levelsMod;
    const { PhysicsWorld } = physicsMod;
    const dt = 1 / 60;
    const maxSteps = Math.ceil(20 * 60);

    for (let idx = 0; idx < LEVELS.length; idx++) {
      const level = LEVELS[idx];
      const label = `Chapter ${level.id ?? idx + 1} (${level.chapter ?? '?'} · ${level.title ?? 'Untitled'})`;
      try {
        const world = new PhysicsWorld();
        world.loadLevel(level);

        if (!Array.isArray(level.demoSolution) || level.demoSolution.length === 0) {
          fail('@physics', `${label}: missing or empty demoSolution array.`);
          continue;
        }

        let strokeAddFailed = false;
        for (let sIdx = 0; sIdx < level.demoSolution.length; sIdx++) {
          const strokeDef = level.demoSolution[sIdx];
          if (Array.isArray(level.allowedTools) && !level.allowedTools.includes(strokeDef.type)) {
            fail(
              '@physics',
              `${label}: demoSolution stroke #${sIdx + 1} uses disallowed tool '${strokeDef.type}' (allowed: ${level.allowedTools.join(', ')}).`
            );
            strokeAddFailed = true;
          }
          const created = world.addStroke(strokeDef);
          if (!created) {
            fail(
              '@physics',
              `${label}: world.addStroke(demoSolution[${sIdx}]) returned null (invalid geometry or exceeded ink budget ${world.getInkUsed()}/${world.getInkBudget()}).`
            );
            strokeAddFailed = true;
          }
        }
        if (strokeAddFailed) continue;

        const inkUsed = world.getInkUsed();
        const inkBudget = world.getInkBudget();
        if (!Number.isFinite(inkUsed) || !Number.isFinite(inkBudget) || inkUsed <= 0 || inkUsed > inkBudget) {
          fail('@physics', `${label}: invalid ink usage ${inkUsed} / budget ${inkBudget}.`);
          continue;
        }

        let wonAtSec = null;
        let sawLevelWinEvent = false;
        let nanDetected = false;

        for (let step = 1; step <= maxSteps; step++) {
          const events = world.step(dt);
          if (!Array.isArray(events)) {
            fail('@physics', `${label}: world.step(dt) did not return an events Array.`);
            nanDetected = true;
            break;
          }
          for (const ev of events) {
            if (ev.type === 'level_win') sawLevelWinEvent = true;
            if (
              (ev.x !== undefined && !Number.isFinite(ev.x)) ||
              (ev.y !== undefined && !Number.isFinite(ev.y)) ||
              (ev.velocity !== undefined && !Number.isFinite(ev.velocity)) ||
              (ev.pitchNorm !== undefined && !Number.isFinite(ev.pitchNorm)) ||
              (ev.pan !== undefined && !Number.isFinite(ev.pan))
            ) {
              fail('@physics', `${label}: NaN/Infinity in physics event: ${JSON.stringify(ev)}`);
              nanDetected = true;
              break;
            }
            if (headlessAudio) {
              headlessAudio.handlePhysicsEvent(ev);
            }
          }
          if (nanDetected) break;

          const state = world.getState();
          if (state.pearls?.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
            fail('@physics', `${label}: NaN/Infinity pearl coordinates during simulation.`);
            nanDetected = true;
            break;
          }

          if (state.levelWon === true) {
            wonAtSec = step * dt;
            break;
          }
        }

        if (nanDetected) continue;

        const finalState = world.getState();
        const stars = world.getStarCount();

        if (finalState.levelWon !== true || wonAtSec === null) {
          const lanternReport = (finalState.lanterns || [])
            .map((l, i) => `L${i + 1}:${l.lit ? 'LIT' : `${Number(l.currentHits || 0).toFixed(1)}/${l.requiredHits}`}`)
            .join(', ');
          fail('@physics', `${label}: did NOT win within 20.0s (${lanternReport}).`);
        } else if (stars !== 3) {
          fail(
            '@physics',
            `${label}: won at ${wonAtSec.toFixed(2)}s, but earned ${stars} stars instead of 3 (inkUsed=${inkUsed}, thresholds=${JSON.stringify(level.starThresholds)}).`
          );
        } else if (finalState.inkUsed > finalState.inkBudget) {
          fail('@physics', `${label}: state.inkUsed (${finalState.inkUsed}) > state.inkBudget (${finalState.inkBudget}).`);
        } else if (!sawLevelWinEvent) {
          fail('@physics', `${label}: state.levelWon became true without emitting 'level_win' event.`);
        } else {
          pass(
            `${label} won in ${wonAtSec.toFixed(2)}s | 3★ | ink ${inkUsed}/${inkBudget} (3★ max: ${level.starThresholds?.[2]}).`
          );
        }
      } catch (err) {
        fail('@physics', `${label} threw during simulation: ${err.stack || err.message}`);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. All 3 SANDBOX_PRESETS simulation (>= 25 musical events over 15s, no stall)
  // ---------------------------------------------------------------------------
  console.log('\n4. Simulating all 3 SANDBOX_PRESETS over 15.0s (>= 25 musical events, zero stalls/throws)...');
  if (levelsMod?.SANDBOX_PRESETS && physicsMod?.PhysicsWorld) {
    const { SANDBOX_PRESETS } = levelsMod;
    const { PhysicsWorld } = physicsMod;
    const dt = 1 / 60;
    const totalSteps = 15 * 60;
    const halfwayStep = Math.floor(totalSteps / 2);

    for (let idx = 0; idx < SANDBOX_PRESETS.length; idx++) {
      const preset = SANDBOX_PRESETS[idx];
      const label = `Preset ${idx + 1} (${preset.id ?? '?'} · ${preset.name ?? 'Untitled'})`;
      try {
        const world = new PhysicsWorld();
        world.loadSandboxPreset(preset);

        let musicalEvents = 0;
        let secondHalfMusicalEvents = 0;
        const breakdown = {};
        let nanDetected = false;

        for (let step = 1; step <= totalSteps; step++) {
          const events = world.step(dt);
          for (const ev of events) {
            if (
              (ev.x !== undefined && !Number.isFinite(ev.x)) ||
              (ev.y !== undefined && !Number.isFinite(ev.y))
            ) {
              fail('@physics', `${label}: NaN/Infinity in event: ${JSON.stringify(ev)}`);
              nanDetected = true;
              break;
            }
            if (MUSICAL_EVENT_TYPES.has(ev.type)) {
              musicalEvents += 1;
              if (step > halfwayStep) secondHalfMusicalEvents += 1;
              breakdown[ev.type] = (breakdown[ev.type] || 0) + 1;
            }
            if (headlessAudio) {
              headlessAudio.handlePhysicsEvent(ev);
            }
          }
          if (nanDetected) break;

          const state = world.getState();
          if (state.pearls?.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
            fail('@physics', `${label}: NaN/Infinity pearl position during sandbox simulation.`);
            nanDetected = true;
            break;
          }
        }

        if (nanDetected) continue;

        if (musicalEvents < 25) {
          fail(
            '@physics',
            `${label}: produced only ${musicalEvents} musical events in 15s (expected >= 25). Breakdown: ${JSON.stringify(breakdown)}`
          );
        } else if (secondHalfMusicalEvents === 0) {
          fail(
            '@physics',
            `${label}: stalled in second half of 15s simulation (0 musical events after 7.5s). Breakdown: ${JSON.stringify(breakdown)}`
          );
        } else {
          pass(
            `${label} produced ${musicalEvents} musical events over 15s (${secondHalfMusicalEvents} in 7.5s..15s) ${JSON.stringify(breakdown)}.`
          );
        }
      } catch (err) {
        fail('@physics', `${label} threw during 15s simulation: ${err.stack || err.message}`);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Standalone bundle dist/sumi-ne.html verification
  // ---------------------------------------------------------------------------
  console.log('\n5. Verifying standalone bundle dist/sumi-ne.html...');
  if (!missingFiles.has('dist/sumi-ne.html')) {
    const bundlePath = path.join(ROOT, 'dist/sumi-ne.html');
    const bundleHtml = fs.readFileSync(bundlePath, 'utf8');

    // External http(s) or protocol-relative <script src="..."> / <link href="..."> / CSS @import
    const extScriptRe = /<script\b[^>]*\bsrc\s*=\s*["']\s*(?:https?:)?\/\//i;
    const extLinkRe = /<link\b[^>]*\bhref\s*=\s*["']\s*(?:https?:)?\/\//i;
    const anyScriptSrcRe = /<script\b[^>]*\bsrc\s*=/i;
    const anyStylesheetHrefRe = /<link\b[^>]*\brel\s*=\s*["']stylesheet["'][^>]*\bhref\s*=|<link\b[^>]*\bhref\s*=[^>]*\brel\s*=\s*["']stylesheet["']/i;
    const extCssImportRe = /@import\s+(?:url\s*\(\s*)?["']?\s*(?:https?:)?\/\//i;

    if (extScriptRe.test(bundleHtml) || extLinkRe.test(bundleHtml) || extCssImportRe.test(bundleHtml)) {
      fail('@app', 'dist/sumi-ne.html contains external http(s) <script>, <link>, or CSS @import dependency.');
    } else if (anyScriptSrcRe.test(bundleHtml) || anyStylesheetHrefRe.test(bundleHtml)) {
      fail('@app', 'dist/sumi-ne.html still contains un-inlined <script src="..."> or <link rel="stylesheet" href="..."> tags.');
    } else {
      pass('dist/sumi-ne.html has zero external or un-inlined script/stylesheet dependencies.');
    }

    const styleBlocks = [...bundleHtml.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1].trim());
    if (styleBlocks.length === 0 || styleBlocks.every((s) => s.length === 0)) {
      fail('@app', 'dist/sumi-ne.html is missing inlined <style> CSS.');
    } else {
      pass(`dist/sumi-ne.html inlines ${styleBlocks.reduce((acc, s) => acc + s.length, 0)} chars of CSS.`);
    }

    const bundleIds = extractHtmlIds(bundleHtml);
    const missingBundleIds = CONTRACT_DOM_IDS.filter((id) => !bundleIds.has(id));
    if (missingBundleIds.length > 0) {
      fail('@app / @design', `dist/sumi-ne.html is missing contract DOM IDs: ${missingBundleIds.join(', ')}`);
    } else {
      pass(`dist/sumi-ne.html preserves all ${CONTRACT_DOM_IDS.length} required DOM IDs.`);
    }

    const scriptBlocks = [...bundleHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    if (scriptBlocks.length === 0) {
      fail('@app', 'dist/sumi-ne.html contains no inline <script> block.');
    } else {
      let allCompiled = true;
      let totalJsChars = 0;
      for (let i = 0; i < scriptBlocks.length; i++) {
        const code = scriptBlocks[i][2];
        totalJsChars += code.length;
        if (!code.trim()) {
          fail('@app', `dist/sumi-ne.html inline <script> #${i + 1} is empty.`);
          allCompiled = false;
          continue;
        }
        try {
          new vm.Script(code, { filename: `dist/sumi-ne.html#script-${i + 1}` });
        } catch (err) {
          fail('@app', `dist/sumi-ne.html inline <script> #${i + 1} failed vm.Script compile: ${err.stack || err.message}`);
          allCompiled = false;
        }
      }
      if (allCompiled) {
        pass(
          `dist/sumi-ne.html inline script (${scriptBlocks.length} block, ${totalJsChars} chars, ${(bundleHtml.length / 1024).toFixed(1)} KB total) compiles cleanly via vm.Script.`
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Summary
  // ---------------------------------------------------------------------------
  console.log('\n=======================================================');
  if (failures.length === 0) {
    console.log(`ALL ${passCount} CHECKS PASSED — SUMI-NE CORE VERIFIED!`);
    process.exit(0);
  } else {
    console.error(`${failures.length} CHECK(S) FAILED (${passCount} passed):`);
    for (const f of failures) {
      console.error(`  - [${f.owner}] ${f.msg}`);
    }
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Unhandled error in verify-core.mjs:', err);
  process.exit(1);
});
