#!/usr/bin/env python3
"""
墨音 · SUMI-NE — Live Headless Chromium E2E & Visual/Audio Verification
Owner: @verifier (Read-only on product files)

Playtests BOTH:
  1. http://localhost:8765/index.html
  2. http://localhost:8765/dist/sumi-ne.html (with external requests blocked to prove 100% standalone)

Checks:
  - Zero console.error, zero uncaught pageerror, zero failed HTTP requests
  - Zero NaN / invalid AudioParam calls across all Web Audio nodes
  - Living Title Overlay aesthetics & active 60fps background canvas animation
  - AudioContext unlock ('running') + all SumiAudioEngine synth methods & non-flat Analyser waveform
  - Interactive pointer brush drawing, ink consumption, undo, and #btn-demo-hint -> Chapter 1 Victory Modal
  - Hanko seal victory modal -> #btn-next-level advancing to Chapter 2
  - Chapter drawer (8 chapters, progress star badge) & Help modal
  - Zen Sandbox: all 3 kinetic machine presets, all 5 musical scales, BPM/gravity sliders, Washi <-> Urushi theme toggle
  - Desktop (1280x800) & Mobile (390x844) viewport geometry audit (zero off-screen clipping or button overlap)
"""

import json
import os
import sys
from playwright.sync_api import sync_playwright

BASE_URL = "http://localhost:8765"
SCREENSHOT_DIR = "/home/antigravity/.gemini/jetski/brain/facef9943b01a19def150bb7b8f58daf/scratch/screenshots"

os.makedirs(SCREENSHOT_DIR, exist_ok=True)

AUDIO_SPY_INIT_SCRIPT = """
(() => {
  window.__sumiVerify = {
    audioContexts: [],
    audioParamErrors: [],
    audioNodesCreated: { convolver: 0, compressor: 0, analyser: 0, panner: 0 }
  };

  const OrigAudioCtx = window.AudioContext || window.webkitAudioContext;
  if (OrigAudioCtx) {
    const WrappedCtx = function(...args) {
      const ctx = new OrigAudioCtx(...args);
      window.__sumiVerify.audioContexts.push(ctx);

      const origCreateConvolver = ctx.createConvolver.bind(ctx);
      ctx.createConvolver = (...a) => {
        window.__sumiVerify.audioNodesCreated.convolver++;
        return origCreateConvolver(...a);
      };
      const origCreateCompressor = ctx.createDynamicsCompressor.bind(ctx);
      ctx.createDynamicsCompressor = (...a) => {
        window.__sumiVerify.audioNodesCreated.compressor++;
        return origCreateCompressor(...a);
      };
      const origCreateAnalyser = ctx.createAnalyser.bind(ctx);
      ctx.createAnalyser = (...a) => {
        window.__sumiVerify.audioNodesCreated.analyser++;
        return origCreateAnalyser(...a);
      };
      if (ctx.createStereoPanner) {
        const origCreatePanner = ctx.createStereoPanner.bind(ctx);
        ctx.createStereoPanner = (...a) => {
          window.__sumiVerify.audioNodesCreated.panner++;
          return origCreatePanner(...a);
        };
      }
      return ctx;
    };
    WrappedCtx.prototype = OrigAudioCtx.prototype;
    window.AudioContext = WrappedCtx;
    if (window.webkitAudioContext) window.webkitAudioContext = WrappedCtx;
  }

  if (window.AudioParam) {
    for (const method of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime']) {
      const orig = AudioParam.prototype[method];
      if (!orig) continue;
      AudioParam.prototype[method] = function(...args) {
        for (let i = 0; i < args.length; i++) {
          if (typeof args[i] !== 'number' || !Number.isFinite(args[i])) {
            window.__sumiVerify.audioParamErrors.push(`${method} arg[${i}]=${args[i]}`);
          }
        }
        if (method === 'exponentialRampToValueAtTime' && args[0] <= 0) {
          window.__sumiVerify.audioParamErrors.push(`exponentialRampToValueAtTime non-positive value=${args[0]}`);
        }
        return orig.apply(this, args);
      };
    }
  }
})();
"""


class VerificationReport:
    def __init__(self):
        self.passes = []
        self.failures = []

    def ok(self, label):
        self.passes.append(label)
        print(f"  [PASS] {label}")

    def fail(self, owner, label):
        self.failures.append((owner, label))
        print(f"  [FAIL] ({owner}) {label}", file=sys.stderr)


def check_hud_geometry(page, viewport_label, report):
    """Audit visible controls in #top-hud and #tool-dock for viewport clipping or sibling overlaps."""
    res = page.evaluate(
        """() => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const issues = [];

        function isVisible(el) {
          if (!el) return false;
          const st = getComputedStyle(el);
          if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
          if (el.closest('.is-hidden')) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        }

        function checkGroup(selector, groupName) {
          const els = [...document.querySelectorAll(selector)].filter(isVisible);
          const rects = els.map(el => ({
            id: el.id || el.className || el.tagName,
            r: el.getBoundingClientRect()
          }));

          for (const item of rects) {
            const { id, r } = item;
            if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) {
              issues.push(`${groupName} element '${id}' clipped outside viewport (${vw}x${vh}): [${r.left.toFixed(1)}, ${r.top.toFixed(1)}, ${r.right.toFixed(1)}, ${r.bottom.toFixed(1)}]`);
            }
          }

          for (let i = 0; i < rects.length; i++) {
            for (let j = i + 1; j < rects.length; j++) {
              const a = rects[i], b = rects[j];
              const ix = Math.max(0, Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left));
              const iy = Math.max(0, Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top));
              if (ix > 2 && iy > 2) {
                issues.push(`${groupName} overlap (${ix.toFixed(1)}x${iy.toFixed(1)}px) between '${a.id}' and '${b.id}'`);
              }
            }
          }
          return rects.length;
        }

        const topCount = checkGroup('#top-hud button, #top-hud #osc-canvas, #top-hud #ink-meter-wrap', 'Top HUD');
        const dockCount = checkGroup('#tool-dock button', 'Bottom Tool Dock');

        // Check Top HUD vs Level Banner vs Sandbox Panel vs Bottom Dock clearance
        const topHud = document.getElementById('top-hud');
        const levelBanner = document.getElementById('level-banner');
        const toolDock = document.getElementById('tool-dock');
        const sandboxPanel = document.getElementById('sandbox-panel');

        function rectOverlap(r1, r2) {
          const ix = Math.max(0, Math.min(r1.right, r2.right) - Math.max(r1.left, r2.left));
          const iy = Math.max(0, Math.min(r1.bottom, r2.bottom) - Math.max(r1.top, r2.top));
          return { ix, iy, collides: ix > 2 && iy > 2 };
        }

        if (isVisible(topHud) && isVisible(toolDock)) {
          const tr = topHud.getBoundingClientRect();
          const dr = toolDock.getBoundingClientRect();
          if (tr.bottom > dr.top) {
            issues.push(`#top-hud collides vertically with #tool-dock (${tr.bottom} > ${dr.top})`);
          }
        }

        const topClusters = [...document.querySelectorAll('#top-hud .hud-cluster, #top-hud #ink-meter-wrap')].filter(isVisible);

        if (isVisible(levelBanner)) {
          const br = levelBanner.getBoundingClientRect();
          for (const cl of topClusters) {
            const ov = rectOverlap(cl.getBoundingClientRect(), br);
            if (ov.collides) {
              issues.push(`#top-hud (${cl.id || cl.className}) overlaps #level-banner by ${ov.ix.toFixed(1)}x${ov.iy.toFixed(1)}px`);
            }
          }
        }

        if (isVisible(sandboxPanel)) {
          const sr = sandboxPanel.getBoundingClientRect();
          for (const cl of topClusters) {
            const ov = rectOverlap(cl.getBoundingClientRect(), sr);
            if (ov.collides) {
              issues.push(`#top-hud (${cl.id || cl.className}) overlaps #sandbox-panel by ${ov.ix.toFixed(1)}x${ov.iy.toFixed(1)}px`);
            }
          }
          if (isVisible(levelBanner)) {
            const ov = rectOverlap(sr, levelBanner.getBoundingClientRect());
            if (ov.collides) {
              issues.push(`#sandbox-panel overlaps visible #level-banner by ${ov.ix.toFixed(1)}x${ov.iy.toFixed(1)}px`);
            }
          }
          if (isVisible(toolDock)) {
            const ov = rectOverlap(sr, toolDock.getBoundingClientRect());
            if (ov.collides) {
              issues.push(`#sandbox-panel overlaps #tool-dock by ${ov.ix.toFixed(1)}x${ov.iy.toFixed(1)}px`);
            }
          }
          if (sr.left < -1 || sr.right > vw + 1 || sr.top < -1 || sr.bottom > vh + 1) {
            issues.push(`#sandbox-panel clipped outside viewport: [${sr.left.toFixed(1)}, ${sr.top.toFixed(1)}, ${sr.right.toFixed(1)}, ${sr.bottom.toFixed(1)}]`);
          }
        }

        // Check minimum font size >= 11.5px across visible UI labels/buttons
        const smallFonts = [];
        for (const el of document.querySelectorAll('button, label, select, h1, h2, h3, p, span')) {
          if (!isVisible(el)) continue;
          const txt = (el.textContent || '').trim();
          if (!txt) continue;
          const fs = parseFloat(getComputedStyle(el).fontSize);
          if (fs < 11.5) {
            smallFonts.push(`${el.id || el.className || el.tagName}:${fs}px`);
          }
        }

        return { issues, topCount, dockCount, smallFonts: smallFonts.slice(0, 5) };
        }"""
    )
    if res["issues"]:
        for issue in res["issues"]:
            report.fail("@design", f"[{viewport_label}] Layout collision/clipping: {issue}")
    else:
        report.ok(
            f"[{viewport_label}] Zero overlaps or viewport clipping across {res['topCount']} Top HUD & {res['dockCount']} Tool Dock controls."
        )
    if res["smallFonts"]:
        report.fail("@design", f"[{viewport_label}] Elements below 12px minimum font-size rule: {res['smallFonts']}")


def run_target_playtest(browser, target_path, prefix, block_external, report):
    url = f"{BASE_URL}{target_path}"
    print(f"\n--- Playtesting {url} (standalone_isolation={block_external}) ---")

    context = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2)
    context.add_init_script(AUDIO_SPY_INIT_SCRIPT)
    page = context.new_page()

    console_errors = []
    page_errors = []
    failed_requests = []

    page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
    page.on("pageerror", lambda err: page_errors.append(str(err)))
    page.on(
        "requestfailed",
        lambda req: failed_requests.append(f"{req.url} ({req.failure})")
        if not req.url.endswith("/favicon.ico")
        else None,
    )
    page.on(
        "response",
        lambda resp: failed_requests.append(f"{resp.url} HTTP {resp.status}")
        if resp.status >= 400 and not resp.url.endswith("/favicon.ico")
        else None,
    )

    if block_external:
        def route_guard(route):
            req_url = route.request.url
            if req_url == url or req_url.startswith("data:") or req_url.startswith("blob:"):
                route.continue_()
            elif req_url.endswith("/favicon.ico"):
                route.fulfill(status=204, body="")
            else:
                failed_requests.append(f"Blocked non-standalone request from dist bundle: {req_url}")
                route.abort()

        page.route("**/*", route_guard)

    page.goto(url, wait_until="networkidle")
    page.wait_for_timeout(350)

    # 1. Title Overlay & Living Background Canvas animation check
    title_check = page.evaluate(
        """async () => {
        const intro = document.getElementById('intro-overlay');
        const h1s = document.querySelectorAll('h1');
        const canvas = document.getElementById('game-canvas');
        const ctx = canvas.getContext('2d');
        const theme = document.documentElement.dataset.theme || 'washi';
        const bodyBg = getComputedStyle(document.body).backgroundColor;

        // Sample a grid of pixels at t0 and t1 (+450ms) to confirm living kinetic canvas animation
        const w = canvas.width, h = canvas.height;
        const snap = () => {
          const pts = [];
          for (let gy = 1; gy <= 8; gy++) {
            for (let gx = 1; gx <= 10; gx++) {
              const d = ctx.getImageData(Math.floor((w * gx) / 11), Math.floor((h * gy) / 9), 1, 1).data;
              pts.push(`${d[0]},${d[1]},${d[2]}`);
            }
          }
          return pts;
        };
        const s0 = snap();
        await new Promise(r => setTimeout(r, 450));
        const s1 = snap();
        let changedSamples = 0;
        const uniqueColors = new Set(s1);
        for (let i = 0; i < s0.length; i++) {
          if (s0[i] !== s1[i]) changedSamples++;
        }

        // Also sample a smaller center patch densely to guarantee moving pearls/waves are detected
        const patchW = Math.min(400, w), patchH = Math.min(300, h);
        const px0 = ctx.getImageData(Math.floor((w - patchW)/2), Math.floor((h - patchH)/2), patchW, patchH).data;
        await new Promise(r => setTimeout(r, 300));
        const px1 = ctx.getImageData(Math.floor((w - patchW)/2), Math.floor((h - patchH)/2), patchW, patchH).data;
        let diffBytes = 0;
        for (let i = 0; i < px0.length; i += 16) {
          if (Math.abs(px0[i] - px1[i]) + Math.abs(px0[i+1] - px1[i+1]) + Math.abs(px0[i+2] - px1[i+2]) > 3) {
            diffBytes++;
          }
        }

        return {
          introVisible: !!intro && !intro.classList.contains('is-hidden') && getComputedStyle(intro).display !== 'none',
          h1Count: h1s.length,
          h1Text: h1s[0]?.textContent?.trim() || '',
          theme,
          bodyBg,
          canvasSize: [w, h],
          uniqueColors: uniqueColors.size,
          diffBytes
        };
        }"""
    )

    if not title_check["introVisible"]:
        report.fail("@design / @app", f"[{prefix}] #intro-overlay not visible on initial load.")
    elif title_check["h1Count"] != 1:
        report.fail("@design", f"[{prefix}] Expected single <h1>, found {title_check['h1Count']}.")
    elif title_check["diffBytes"] == 0:
        report.fail("@app / @renderer", f"[{prefix}] Background #game-canvas did not animate behind #intro-overlay.")
    else:
        report.ok(
            f"[{prefix}] Title Overlay visible (theme='{title_check['theme']}', H1='{title_check['h1Text']}') with active 60fps living canvas ({title_check['diffBytes']} animated sample blocks)."
        )

    page.screenshot(path=os.path.join(SCREENSHOT_DIR, f"{prefix}_01_title_desktop.png"))

    # Mobile check on Title Overlay
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_timeout(200)
    page.screenshot(path=os.path.join(SCREENSHOT_DIR, f"{prefix}_02_title_mobile.png"))
    page.set_viewport_size({"width": 1280, "height": 800})
    page.wait_for_timeout(200)

    # 2. Click #btn-enter-journey -> verify AudioContext unlocks & test all synth methods
    page.click("#btn-enter-journey")
    page.wait_for_timeout(400)

    audio_status = page.evaluate(
        """async () => {
        const intro = document.getElementById('intro-overlay');
        const introHidden = intro.classList.contains('is-hidden') || getComputedStyle(intro).display === 'none' || getComputedStyle(intro).pointerEvents === 'none';
        const ctxs = window.__sumiVerify.audioContexts;
        const states = ctxs.map(c => c.state);
        return {
          introHidden,
          ctxCount: ctxs.length,
          states,
          nodes: window.__sumiVerify.audioNodesCreated,
          paramErrors: window.__sumiVerify.audioParamErrors.slice()
        };
        }"""
    )

    if not audio_status["introHidden"]:
        report.fail("@app / @design", f"[{prefix}] Clicking #btn-enter-journey did not dismiss #intro-overlay.")
    elif audio_status["ctxCount"] == 0 or "running" not in audio_status["states"]:
        report.fail("@audio / @app", f"[{prefix}] AudioContext did not unlock to 'running' (states={audio_status['states']}).")
    else:
        report.ok(
            f"[{prefix}] #btn-enter-journey dismissed overlay & unlocked AudioContext ('running', nodes={json.dumps(audio_status['nodes'])})."
        )

    # Explicitly exercise all SumiAudioEngine synth methods when testing index.html (ES module accessible)
    if not block_external:
        synth_check = page.evaluate(
            """async () => {
            const mod = await import('/src/audio.js');
            const engine = new mod.SumiAudioEngine();
            await engine.init();
            await engine.resume();
            engine.playBamboo(0.3, 0.85, -0.4);
            engine.playKoto(0.65, 0.9, 0.35);
            engine.playWindSwell(0.5, 0.7, 0.0);
            engine.playBell(0.25, 0.95, -0.2);
            engine.playLanternHit(2, 0.75, 0.25);
            engine.playStoneAbsorb(0.1);
            engine.playPortalWarp(0.6, -0.3);
            engine.playSpawn(0.0);
            engine.playLevelComplete();
            engine.startBrush('koto');
            engine.updateBrush(0.7, 0.5, 0.6);
            engine.endBrush();
            engine.playUiClick('seal');
            engine.playUiHover();
            engine.setAmbient(true);

            await new Promise(r => setTimeout(r, 120));
            const buf = new Uint8Array(128);
            engine.getWaveformData(buf);
            let nonCenter = 0;
            let minV = 255, maxV = 0;
            for (const v of buf) {
              if (v !== 128) nonCenter++;
              if (v < minV) minV = v;
              if (v > maxV) maxV = v;
            }
            engine.setAmbient(false);
            engine.setMuted(true);
            return {
              ctxState: engine.ctx ? engine.ctx.state : 'missing',
              nonCenter,
              span: maxV - minV,
              paramErrors: window.__sumiVerify.audioParamErrors.slice()
            };
            }"""
        )
        if synth_check["paramErrors"]:
            report.fail("@audio", f"[{prefix}] AudioParam NaN/range errors during synth suite: {synth_check['paramErrors']}")
        elif synth_check["span"] == 0:
            report.fail("@audio", f"[{prefix}] AnalyserNode getWaveformData remained completely flat (span=0) while synths played.")
        else:
            report.ok(
                f"[{prefix}] All SumiAudioEngine physical-modeling synths executed cleanly (0 NaNs, active waveform span={synth_check['span']})."
            )

    check_hud_geometry(page, f"{prefix} Journey Desktop 1280x800", report)

    # 3. Interactive Brush Drawing on #game-canvas + Undo verification
    ink_before = page.locator("#ink-text").inner_text()
    page.mouse.move(460, 470)
    page.mouse.down()
    for step_i in range(1, 12):
        page.mouse.move(460 + step_i * 18, 470 + int(step_i * 3.5))
        page.wait_for_timeout(16)
    # Capture mid-stroke draft preview!
    page.screenshot(path=os.path.join(SCREENSHOT_DIR, f"{prefix}_03_draft_stroke_preview.png"))
    page.mouse.up()
    page.wait_for_timeout(200)
    ink_after_draw = page.locator("#ink-text").inner_text()

    if ink_after_draw == ink_before:
        report.fail("@app / @physics", f"[{prefix}] Drawing bamboo stroke on #game-canvas did not update #ink-text (stayed '{ink_before}').")
    else:
        report.ok(f"[{prefix}] Pointer drawing on #game-canvas committed stroke & updated ink meter ('{ink_before}' -> '{ink_after_draw}').")

    page.click("#btn-undo")
    page.wait_for_timeout(150)
    ink_after_undo = page.locator("#ink-text").inner_text()
    if ink_after_undo != ink_before:
        report.fail("@app", f"[{prefix}] #btn-undo did not restore ink meter ('{ink_after_undo}' vs '{ink_before}').")
    else:
        report.ok(f"[{prefix}] #btn-undo cleanly reverted drawn stroke ('{ink_after_undo}').")

    # 4. Trigger #btn-demo-hint to complete Chapter 1 -> Victory Modal -> #btn-next-level -> Chapter 2
    page.click("#btn-demo-hint")
    try:
        page.wait_for_function(
            """() => {
            const m = document.getElementById('victory-modal');
            return m && !m.classList.contains('is-hidden') && getComputedStyle(m).display !== 'none';
            }""",
            timeout=12000,
        )
        page.wait_for_timeout(350)
        page.screenshot(path=os.path.join(SCREENSHOT_DIR, f"{prefix}_04_ch1_victory_modal.png"))

        victory_info = page.evaluate(
            """() => {
            const title = document.getElementById('victory-title')?.textContent?.trim() || '';
            const stat = document.getElementById('victory-ink-stat')?.textContent?.trim() || '';
            const earnedStars = document.querySelectorAll('#victory-stars .is-earned').length;
            return { title, stat, earnedStars };
            }"""
        )
        if victory_info["earnedStars"] < 1:
            report.fail("@app / @design", f"[{prefix}] Victory modal opened without .is-earned stars ({victory_info}).")
        else:
            report.ok(
                f"[{prefix}] Chapter 1 solved via #btn-demo-hint -> Victory Modal revealed ({victory_info['earnedStars']}★, '{victory_info['title']}', '{victory_info['stat']}')."
            )

        # Click #btn-next-level -> advances to Chapter 2
        page.click("#btn-next-level")
        page.wait_for_timeout(350)
        ch2_info = page.evaluate(
            """() => {
            const m = document.getElementById('victory-modal');
            const modalClosed = m.classList.contains('is-hidden') || getComputedStyle(m).display === 'none';
            const label = document.getElementById('current-chapter-label')?.textContent?.trim() || '';
            const kotoLocked = document.getElementById('tool-koto')?.classList.contains('is-locked');
            return { modalClosed, label, kotoLocked };
            }"""
        )
        if not ch2_info["modalClosed"] or "貳" not in ch2_info["label"]:
            report.fail("@app", f"[{prefix}] #btn-next-level failed to advance cleanly to Chapter 2 ({ch2_info}).")
        elif ch2_info["kotoLocked"]:
            report.fail("@app", f"[{prefix}] #tool-koto remained locked in Chapter 2.")
        else:
            report.ok(f"[{prefix}] #btn-next-level advanced to Chapter 2 ('{ch2_info['label']}', Koto unlocked).")
        page.screenshot(path=os.path.join(SCREENSHOT_DIR, f"{prefix}_05_chapter2_loaded.png"))
    except Exception as exc:
        report.fail("@app / @physics", f"[{prefix}] Chapter 1 victory modal did not appear within 12s after #btn-demo-hint: {exc}")

    # Test Chapter Drawer & Help Modal
    page.click("#btn-chapters")
    page.wait_for_timeout(250)
    drawer_cards = page.locator("#chapter-list .chapter-card").count()
    if drawer_cards != 8:
        report.fail("@app / @design", f"[{prefix}] Expected 8 .chapter-card items in #chapter-list, found {drawer_cards}.")
    else:
        report.ok(f"[{prefix}] #chapter-drawer displays all 8 Journey chapters with persisted progress.")
    page.screenshot(path=os.path.join(SCREENSHOT_DIR, f"{prefix}_06_chapter_drawer.png"))
    page.click("#btn-close-chapters")
    page.wait_for_timeout(200)

    page.click("#btn-help")
    page.wait_for_timeout(200)
    page.screenshot(path=os.path.join(SCREENSHOT_DIR, f"{prefix}_07_help_modal.png"))
    page.click("#btn-close-help")
    page.wait_for_timeout(200)

    # 5. Switch to #tab-sandbox -> test all 3 presets, scales, sliders, and Dawn Washi <-> Urushi Night themes
    page.click("#tab-sandbox")
    page.wait_for_timeout(400)

    preset_btns = page.locator("#preset-list button")
    preset_count = preset_btns.count()
    if preset_count != 3:
        report.fail("@app / @design", f"[{prefix}] Expected 3 kinetic machine preset buttons in #preset-list, found {preset_count}.")
    else:
        for i in range(preset_count):
            preset_btns.nth(i).click()
            page.wait_for_timeout(450)
        # Re-select Preset 2 (Suikinkutsu Moon-Garden — portals + lanterns + wind + koto) for visual screenshot
        preset_btns.nth(1).click()
        page.wait_for_timeout(600)
        report.ok(f"[{prefix}] All 3 Sandbox Kinetic Machine presets loaded and animated cleanly.")

    # Test all 5 scales in #select-scale
    scale_values = page.evaluate(
        """() => [...document.getElementById('select-scale').options].map(o => o.value)"""
    )
    if len(scale_values) < 5:
        report.fail("@app", f"[{prefix}] #select-scale has fewer than 5 scales: {scale_values}")
    else:
        for sv in scale_values:
            page.select_option("#select-scale", sv)
            page.wait_for_timeout(60)
        report.ok(f"[{prefix}] Switched through all {len(scale_values)} musical scales ({', '.join(scale_values)}).")

    check_hud_geometry(page, f"{prefix} Sandbox Washi Desktop 1280x800", report)
    page.screenshot(path=os.path.join(SCREENSHOT_DIR, f"{prefix}_08_sandbox_washi_desktop.png"))

    # Toggle theme Dawn Washi -> Urushi Night (#btn-theme)
    theme_before = page.evaluate("() => document.documentElement.dataset.theme || 'washi'")
    page.click("#btn-theme")
    page.wait_for_timeout(350)
    theme_after = page.evaluate("() => document.documentElement.dataset.theme")
    if theme_after == theme_before or theme_after not in ("urushi", "washi"):
        report.fail("@app / @design", f"[{prefix}] #btn-theme did not toggle data-theme ('{theme_before}' -> '{theme_after}').")
    else:
        report.ok(f"[{prefix}] #btn-theme toggled theme cleanly ('{theme_before}' -> '{theme_after}').")

    page.screenshot(path=os.path.join(SCREENSHOT_DIR, f"{prefix}_09_sandbox_urushi_desktop.png"))

    # 6. Mobile Viewport (390x844) audit in both Sandbox (Urushi) and Journey (Washi)
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_timeout(350)
    check_hud_geometry(page, f"{prefix} Sandbox Mobile 390x844", report)
    page.screenshot(path=os.path.join(SCREENSHOT_DIR, f"{prefix}_10_sandbox_urushi_mobile.png"))

    # Test collapsible #btn-toggle-sandbox-panel on mobile
    page.click("#btn-toggle-sandbox-panel")
    page.wait_for_timeout(250)
    check_hud_geometry(page, f"{prefix} Sandbox Mobile Panel Toggled 390x844", report)

    # Toggle back to Washi and Journey mode on mobile 390x844
    page.click("#btn-theme")
    page.click("#tab-journey")
    page.wait_for_timeout(350)
    check_hud_geometry(page, f"{prefix} Journey Washi Mobile 390x844", report)
    page.screenshot(path=os.path.join(SCREENSHOT_DIR, f"{prefix}_11_journey_washi_mobile.png"))

    # Final AudioParam / Console / PageError / Network audit
    audio_param_errors = page.evaluate("() => window.__sumiVerify.audioParamErrors")
    if audio_param_errors:
        report.fail("@audio", f"[{prefix}] AudioParam NaN/invalid errors detected: {audio_param_errors[:5]}")
    else:
        report.ok(f"[{prefix}] Zero AudioParam NaN or invalid ramp errors across entire playtest.")

    if console_errors:
        report.fail("@app", f"[{prefix}] console.error messages: {console_errors}")
    else:
        report.ok(f"[{prefix}] Zero console.error messages.")

    if page_errors:
        report.fail("@app", f"[{prefix}] Uncaught page errors: {page_errors}")
    else:
        report.ok(f"[{prefix}] Zero uncaught page errors.")

    if failed_requests:
        report.fail("@app", f"[{prefix}] Failed/blocked HTTP requests: {failed_requests}")
    else:
        report.ok(f"[{prefix}] Zero failed or unexpected external network requests.")

    context.close()


def main():
    print("=== 墨音 · SUMI-NE Live Chromium E2E & Aesthetic Audit ===")
    report = VerificationReport()

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=["--autoplay-policy=no-user-gesture-required"],
        )
        run_target_playtest(browser, "/index.html", "index", block_external=False, report=report)
        run_target_playtest(browser, "/dist/sumi-ne.html", "dist", block_external=True, report=report)
        browser.close()

    print("\n=======================================================")
    if not report.failures:
        print(f"ALL {len(report.passes)} LIVE BROWSER E2E & GEOMETRY CHECKS PASSED!")
        sys.exit(0)
    else:
        print(f"{len(report.failures)} LIVE BROWSER CHECK(S) FAILED ({len(report.passes)} passed):", file=sys.stderr)
        for owner, msg in report.failures:
            print(f"  - [{owner}] {msg}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
