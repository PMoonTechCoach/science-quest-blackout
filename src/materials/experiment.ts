import { AudioManager } from '../audio';
import { ConductivityRecord } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawAnalogAmmeter,
  drawBattery9V,
  drawBindingPost,
  drawKnifeSwitch,
  drawLightBulb,
  drawMaterialSampleShape,
  drawRoundRect,
  drawWireSegment,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
} from '../ui/workbenchCanvas';
import { EXPERIMENT_MATERIALS, MaterialClass, MaterialSample } from './data';
import { QuestionOrderCache } from '../utils/shuffle';

export interface ConductivityExperimentCallbacks {
  audio: AudioManager;
  initialResults: Record<string, ConductivityRecord>;
  onRecordResult: (materialId: string, record: ConductivityRecord) => void;
  onResetAll: () => void;
  onComplete: () => void;
}

interface BenchSample {
  def: MaterialSample;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
}

export function mountConductivityExperiment(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  callbacks: ConductivityExperimentCallbacks
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/materials_workbench.png');
  const orderCache = new QuestionOrderCache();

  const results: Record<string, ConductivityRecord> = { ...callbacks.initialResults };
  let loadedId: string | null = null;
  let testSwitchClosed = false;
  let scienceView = false;
  let showTableDrawer = false;
  let patternSolved = Object.keys(results).length >= EXPERIMENT_MATERIALS.length;
  let speaker: 'nova' | 'reed' = 'nova';
  let dialogueMsg =
    'Drag any material sample from the lower tray into the brass testing clamps (or click a sample), then close the Test Switch to observe the bulb and current meter!';
  let simTime = 0;
  let meterVal = 0;

  const CLAMP_X = 560;
  const CLAMP_Y = 122;
  const SWITCH_X = 340;
  const SWITCH_Y = 278;

  // Arrange 8 samples cleanly in 2 rows of 4 on the lower workbench tray
  const benchSamples: BenchSample[] = EXPERIMENT_MATERIALS.map((def, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const homeX = 215 + col * 230;
    const homeY = 398 + row * 82;
    return { def, homeX, homeY, x: homeX, y: homeY };
  });

  let dragging: BenchSample | null = null;
  let dragOffX = 0;
  let dragOffY = 0;

  const patternChoices = [
    {
      id: 'metals',
      text: 'The metallic materials (copper, steel paper clip, aluminum) conducted electricity and lit the bulb, while non-metallic materials (plastic, rubber, dry wood, glass, dry cloth) acted as insulators.',
      correct: true,
      feedback:
        'Exactly right! Every metal sample let enough current flow to illuminate the bulb because metals have mobile electrons. Non-metals strongly resisted current flow.',
    },
    {
      id: 'color',
      text: 'Only brightly colored materials conduct electricity, while dark or clear materials are always insulators.',
      correct: false,
      feedback:
        'Check your Data Table! Both reddish copper and silvery aluminum conducted, while blue plastic did not. Conductivity depends on atomic structure (mobile electrons), not color!',
    },
    {
      id: 'hard',
      text: 'Any hard, solid object conducts electricity equally well.',
      correct: false,
      feedback:
        'Check Glass and Dry Wood in your Data Table! Both are hard solids, yet neither lit the bulb.',
    },
  ];

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="ce-badge">INVESTIGATE (0/8)</span>
          <span id="ce-obj">Drag a material sample into the brass clamps, activate the test circuit, and record your observation!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn sq-btn-sm" id="ce-table-btn" type="button">📊 Data Table (0/8)</button>
          <button class="sq-btn bw-sci-toggle" id="ce-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="ce-stage">
        <canvas class="bw-canvas" id="ce-canvas" role="img" aria-label="Interactive materials conductivity testing workbench"></canvas>
        <div class="bw-data-drawer" id="ce-drawer" aria-label="Conductivity data table"></div>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait" id="ce-portrait">${portraitImgHtml('nova', 'NOVA')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name" id="ce-speaker">NOVA</div>
          <p class="bw-dialogue-msg" id="ce-msg"></p>
          <div class="bw-choices-row" id="ce-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="ce-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
      <button class="sq-btn sq-btn-primary sq-btn-sm" id="ce-test-btn" type="button">⚡ Activate Test</button>
      <button class="sq-btn sq-btn-sm" id="ce-next-untested" type="button">Load Next Untested</button>
      <button class="sq-btn sq-btn-sm" id="ce-reset" type="button">↻ Reset All</button>
    </div>
    <div style="display:flex; align-items:center; gap:10px;" id="ce-foot-right"></div>
  `;

  const stageWrap = bodyEl.querySelector('#ce-stage') as HTMLElement;
  const canvas = bodyEl.querySelector('#ce-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#ce-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#ce-obj') as HTMLElement;
  const tableBtn = bodyEl.querySelector('#ce-table-btn') as HTMLButtonElement;
  const sciBtn = bodyEl.querySelector('#ce-sci') as HTMLButtonElement;
  const drawerEl = bodyEl.querySelector('#ce-drawer') as HTMLElement;
  const portraitEl = bodyEl.querySelector('#ce-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#ce-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#ce-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#ce-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#ce-cta') as HTMLElement;
  const testBtn = footerEl.querySelector('#ce-test-btn') as HTMLButtonElement;
  const footRight = footerEl.querySelector('#ce-foot-right') as HTMLElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function getLoaded(): BenchSample | null {
    return benchSamples.find((s) => s.def.id === loadedId) ?? null;
  }

  function loadSampleIntoClamps(id: string): void {
    loadedId = id;
    testSwitchClosed = false;
    benchSamples.forEach((s) => {
      if (s.def.id === id) {
        s.x = CLAMP_X;
        s.y = CLAMP_Y;
      } else {
        s.x = s.homeX;
        s.y = s.homeY;
      }
    });
    const cur = getLoaded()!;
    speaker = 'nova';
    dialogueMsg = `${cur.def.name} clamped in! Now click the Test Switch (or press Activate Test) to observe the light bulb and current meter.`;
    callbacks.audio.playSfx('click');
    syncUi();
  }

  function activateTest(): void {
    const cur = getLoaded();
    if (!cur) {
      speaker = 'nova';
      dialogueMsg = 'Place a material sample between the brass clamps first!';
      callbacks.audio.playSfx('blip');
      syncUi();
      return;
    }
    testSwitchClosed = true;
    if (cur.def.conducts) {
      callbacks.audio.playSfx('hum', `${cur.def.name}: bulb illuminated!`);
      speaker = 'nova';
      dialogueMsg = `Observation: The bulb LIT UP and ${cur.def.currentLevel} mA flowed through ${cur.def.name}! Record your classification below.`;
    } else {
      callbacks.audio.playSfx('switch', `${cur.def.name}: bulb stayed off`);
      speaker = 'nova';
      dialogueMsg = `Observation: The bulb stayed OFF and the meter reads 0 mA for ${cur.def.name}. Record your classification below!`;
    }
    syncUi();
  }

  function renderDrawer(): void {
    const logged = Object.keys(results).length;
    drawerEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <strong style="color:#ffd27d; font-size:15px;">Conductivity Data Table (${logged}/${EXPERIMENT_MATERIALS.length})</strong>
        <button class="sq-btn sq-btn-sm" id="ce-close-drawer" type="button">✕</button>
      </div>
      <table style="width:100%; border-collapse:collapse; font-size:13px;">
        <thead>
          <tr style="border-bottom:1px solid rgba(56,224,245,0.3); color:#9ceeff; text-align:left;">
            <th style="padding:5px;">Material</th>
            <th style="padding:5px;">Bulb</th>
            <th style="padding:5px;">Property</th>
          </tr>
        </thead>
        <tbody>
          ${EXPERIMENT_MATERIALS.map((m) => {
            const r = results[m.id];
            return `
              <tr style="border-bottom:1px solid rgba(56,224,245,0.12);">
                <td style="padding:5px; font-weight:700;">${m.name}</td>
                <td style="padding:5px; color:${r ? (r.bulbLit ? '#ffd27d' : '#9ebbd4') : '#5d7c99'};">${
              r ? (r.bulbLit ? '💡 ON' : '○ OFF') : '—'
            }</td>
                <td style="padding:5px; font-weight:700; color:${
                  r ? (r.classification === 'conductor' ? '#42e89d' : '#9ceeff') : '#5d7c99'
                };">${r ? (r.classification === 'conductor' ? 'Conductor' : 'Insulator') : 'Untested'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
    drawerEl.querySelector('#ce-close-drawer')?.addEventListener('click', () => {
      showTableDrawer = false;
      drawerEl.classList.remove('visible');
    });
  }

  function syncUi(): void {
    const loggedCount = Object.keys(results).length;
    const total = EXPERIMENT_MATERIALS.length;
    const allLogged = loggedCount >= total;
    const cur = getLoaded();

    badgeEl.textContent = patternSolved
      ? '✓ COMPLETE'
      : allLogged
      ? 'ANALYZE PATTERN'
      : `INVESTIGATE (${loggedCount}/${total})`;

    objEl.textContent = patternSolved
      ? 'All 8 materials investigated & pattern confirmed! Keep exploring or continue to Cable Repair.'
      : allLogged
      ? 'You tested all 8 materials! Identify the scientific pattern from your recorded data below.'
      : cur && testSwitchClosed
      ? `Observed ${cur.def.name} (${cur.def.conducts ? 'BULB ON' : 'BULB OFF'}) — classify it below!`
      : 'Drag a material sample into the brass clamps (or click it), then activate the test circuit!';

    tableBtn.textContent = `📊 Data Table (${loggedCount}/${total})`;
    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';

    const isReed = speaker === 'reed';
    portraitEl.className = `bw-portrait ${isReed ? 'speaker-reed' : ''}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isReed ? 'Dr. Elias Reed' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isReed ? 'speaker-reed' : ''}`;
    speakerEl.textContent = isReed ? 'Dr. Elias Reed' : 'NOVA';
    msgEl.textContent = dialogueMsg;

    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';

    if (allLogged && !patternSolved) {
      const shuffledPattern = orderCache.getOrder('mat_pattern', patternChoices, (c) => c.correct);
      choicesEl.innerHTML = shuffledPattern
        .map((c) => `<button class="bw-choice-btn" data-pat="${c.id}" type="button">${c.text}</button>`)
        .join('');
      choicesEl.querySelectorAll<HTMLButtonElement>('[data-pat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ch = patternChoices.find((c) => c.id === btn.dataset.pat)!;
          speaker = ch.correct ? 'reed' : 'nova';
          dialogueMsg = ch.feedback;
          if (ch.correct) {
            patternSolved = true;
            callbacks.audio.playSfx('hum', 'Scientific pattern verified!');
          } else {
            callbacks.audio.playSfx('error');
          }
          syncUi();
        });
      });
    } else if (cur && testSwitchClosed && !results[cur.def.id]) {
      choicesEl.innerHTML = `
        <button class="bw-choice-btn" data-cls="conductor" type="button">⚡ Record as Conductor</button>
        <button class="bw-choice-btn" data-cls="insulator" type="button">🛡 Record as Insulator</button>
      `;
      choicesEl.querySelectorAll<HTMLButtonElement>('[data-cls]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const chosen = btn.dataset.cls as MaterialClass;
          if (chosen === cur.def.classification) {
            const rec: ConductivityRecord = { bulbLit: cur.def.conducts, classification: chosen };
            results[cur.def.id] = rec;
            callbacks.onRecordResult(cur.def.id, rec);
            callbacks.audio.playSfx('blip', `Recorded ${cur.def.name} as ${chosen}`);
            speaker = 'reed';
            dialogueMsg = `Logged! ${cur.def.explanation}`;
            // Return sample to tray cleanly so next one can be dragged
            cur.x = cur.homeX;
            cur.y = cur.homeY;
            loadedId = null;
            testSwitchClosed = false;
            if (Object.keys(results).length >= total) {
              dialogueMsg =
                'All 8 materials recorded! Open your Data Table if needed, then select the scientific pattern below!';
            }
          } else {
            callbacks.audio.playSfx('error');
            speaker = 'nova';
            dialogueMsg = cur.def.conducts
              ? `Look at the lit bulb & meter! ${cur.def.name} let current flow easily—that makes it a CONDUCTOR.`
              : `Look at the dark bulb & 0 mA meter! ${cur.def.name} blocked current—that makes it an INSULATOR.`;
          }
          syncUi();
        });
      });
    } else if (patternSolved) {
      ctaEl.innerHTML = `<button class="sq-btn sq-btn-success" id="ce-go-apply" type="button">Repair Lab Cable ▸</button>`;
      ctaEl.querySelector('#ce-go-apply')?.addEventListener('click', () => {
        callbacks.audio.playSfx('click');
        callbacks.onComplete();
      });
    } else if (cur && !testSwitchClosed) {
      ctaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="ce-cta-test" type="button">⚡ Activate Test</button>`;
      ctaEl.querySelector('#ce-cta-test')?.addEventListener('click', activateTest);
    }

    testBtn.disabled = !cur;
    footRight.innerHTML = `
      <span style="font-size:14px; color:#9ceeff; font-weight:700;">Logged: ${loggedCount}/${total}</span>
      <button class="sq-btn sq-btn-success sq-btn-sm" id="ce-done" type="button" ${
        patternSolved ? '' : 'disabled'
      }>Apply to Repair ▸</button>
    `;
    footRight.querySelector('#ce-done')?.addEventListener('click', () => {
      callbacks.audio.playSfx('click');
      callbacks.onComplete();
    });

    renderDrawer();
  }

  tableBtn.addEventListener('click', () => {
    showTableDrawer = !showTableDrawer;
    drawerEl.classList.toggle('visible', showTableDrawer);
    callbacks.audio.playSfx('click');
  });

  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    callbacks.audio.playSfx('click');
    syncUi();
  });

  testBtn.addEventListener('click', activateTest);

  footerEl.querySelector('#ce-next-untested')?.addEventListener('click', () => {
    const next = EXPERIMENT_MATERIALS.find((m) => !results[m.id]);
    if (next) loadSampleIntoClamps(next.id);
  });

  footerEl.querySelector('#ce-reset')?.addEventListener('click', () => {
    for (const k of Object.keys(results)) delete results[k];
    loadedId = null;
    testSwitchClosed = false;
    patternSolved = false;
    benchSamples.forEach((s) => {
      s.x = s.homeX;
      s.y = s.homeY;
    });
    speaker = 'nova';
    dialogueMsg = 'Workbench reset! Drag any material sample into the brass testing clamps to begin.';
    callbacks.onResetAll();
    callbacks.audio.playSfx('click');
    syncUi();
  });

  let downX = 0;
  let downY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    downX = pt.x;
    downY = pt.y;
    // Clicking the knife switch toggles/activates test
    if (Math.hypot(pt.x - SWITCH_X, pt.y - SWITCH_Y) < 62) {
      if (testSwitchClosed) {
        testSwitchClosed = false;
        callbacks.audio.playSfx('switch');
        syncUi();
      } else {
        activateTest();
      }
      return;
    }
    // Pick up a material sample
    for (let i = benchSamples.length - 1; i >= 0; i--) {
      const s = benchSamples[i];
      if (Math.abs(pt.x - s.x) < 88 && Math.abs(pt.y - s.y) < 32) {
        dragging = s;
        dragOffX = s.x - pt.x;
        dragOffY = s.y - pt.y;
        canvas.classList.add('dragging');
        callbacks.audio.playSfx('click');
        return;
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    dragging.x = clamp(pt.x + dragOffX, 90, WB_VW - 90);
    dragging.y = clamp(pt.y + dragOffY, 64, WB_VH - 45);
  });

  const endDrag = (e: PointerEvent) => {
    if (!dragging) return;
    const s = dragging;
    dragging = null;
    canvas.classList.remove('dragging');
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    const wasTap = Math.hypot(pt.x - downX, pt.y - downY) < 12;
    if (wasTap || Math.hypot(s.x - CLAMP_X, s.y - CLAMP_Y) < 150) {
      loadSampleIntoClamps(s.def.id);
    } else {
      if (loadedId === s.def.id) {
        loadedId = null;
        testSwitchClosed = false;
      }
      s.x = s.homeX;
      s.y = s.homeY;
      syncUi();
    }
  };

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  const onResize = () => vp.resize();
  window.addEventListener('resize', onResize);

  let lastTs = performance.now();
  function frame(ts: number): void {
    if (!bodyEl.isConnected) {
      window.removeEventListener('resize', onResize);
      return;
    }
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    simTime += dt;

    const cur = getLoaded();
    const isLit = Boolean(cur && testSwitchClosed && cur.def.conducts);
    const targetM = isLit && cur ? cur.def.currentLevel : 0;
    meterVal += (targetM - meterVal) * Math.min(1, dt * 8);

    const { ctx } = vp;
    vp.beginFrame();
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.28);

    // Upper testing circuit rig
    const LX = 180;
    const RX = 940;
    const TY = CLAMP_Y;
    const BY = SWITCH_Y;

    drawWireSegment(ctx, LX, 180, LX, TY, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, LX, TY, CLAMP_X - 88, TY, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, CLAMP_X + 88, TY, RX, TY, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, RX, TY, RX, 178, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, RX, 240, RX, BY, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, RX, BY, SWITCH_X + 44, BY, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, SWITCH_X - 44, BY, LX, BY, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, LX, BY, LX, 245, isLit, false, simTime, scienceView, 1);

    // Brass clamp cradle
    drawRoundRect(ctx, CLAMP_X - 114, CLAMP_Y - 40, 228, 80, 12);
    ctx.fillStyle = 'rgba(8, 25, 43, 0.82)';
    ctx.fill();
    ctx.strokeStyle = isLit ? '#42e89d' : dragging ? '#ffb742' : 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = dragging ? 3 : 2;
    ctx.stroke();

    drawBindingPost(ctx, CLAMP_X - 88, CLAMP_Y, isLit, Boolean(dragging));
    drawBindingPost(ctx, CLAMP_X + 88, CLAMP_Y, isLit, Boolean(dragging));

    drawBattery9V(ctx, LX, 212, -Math.PI * 0.5, isLit, 9, scienceView);
    drawKnifeSwitch(ctx, SWITCH_X, SWITCH_Y, testSwitchClosed, 0, isLit, scienceView);
    drawLightBulb(ctx, RX, 206, isLit ? 1.05 : 0, simTime, scienceView, isLit ? 'BULB: ON' : 'BULB: OFF');
    drawAnalogAmmeter(ctx, 730, 240, meterVal, 'CURRENT METER');

    // Lower Material Sample Tray
    drawRoundRect(ctx, 84, 344, 952, 178, 16);
    ctx.fillStyle = 'rgba(7, 20, 35, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'left';
    ctx.fillText('MATERIAL SAMPLES — DRAG OR CLICK TO LOAD INTO CLAMPS', 108, 366);

    // Draw all 8 samples (dragged sample drawn last on top)
    const ordered = benchSamples.filter((s) => s !== dragging);
    if (dragging) ordered.push(dragging);

    for (const s of ordered) {
      const rec = results[s.def.id];
      const isLoaded = loadedId === s.def.id;
      // Tray slot outline at home position
      if (s !== dragging && !isLoaded) {
        drawRoundRect(ctx, s.homeX - 96, s.homeY - 26, 192, 64, 10);
        ctx.fillStyle = rec ? 'rgba(20, 62, 52, 0.35)' : 'rgba(13, 35, 58, 0.55)';
        ctx.fill();
        ctx.strokeStyle = rec
          ? rec.classification === 'conductor'
            ? 'rgba(66, 232, 157, 0.5)'
            : 'rgba(156, 238, 255, 0.45)'
          : 'rgba(56, 224, 245, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      drawMaterialSampleShape(
        ctx,
        s.def.id,
        s.def.color,
        s.def.stroke,
        s.x,
        s.y,
        148,
        30,
        isLoaded && testSwitchClosed && s.def.conducts,
        simTime,
        scienceView && isLoaded
      );

      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = rec ? '#42e89d' : '#eef7ff';
      const badge = rec ? (rec.classification === 'conductor' ? '✓ C' : '✓ I') : '';
      ctx.fillText(`${s.def.shortLabel} ${badge}`.trim(), s.x, s.y + 28);
    }

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  syncUi();
  requestAnimationFrame(frame);
}
