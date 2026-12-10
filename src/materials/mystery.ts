import { AudioManager } from '../audio';
import { MysteryRecord } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawAnalogAmmeter,
  drawBattery9V,
  drawBindingPost,
  drawLightBulb,
  drawMaterialSampleShape,
  drawRoundRect,
  drawWireSegment,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
} from '../ui/workbenchCanvas';
import { MYSTERY_SAMPLES, MaterialClass } from './data';
import { QuestionOrderCache } from '../utils/shuffle';

export interface MysteryChallengeCallbacks {
  audio: AudioManager;
  initialResults: Record<string, MysteryRecord>;
  onRecordMystery: (sampleId: string, record: MysteryRecord) => void;
  onResetAll: () => void;
  onAllSolved: () => void;
}

type InvestigationStep = 'predict' | 'test' | 'classify' | 'explain' | 'done';

export function mountMysteryChallenge(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  callbacks: MysteryChallengeCallbacks
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/materials_workbench.png');
  const orderCache = new QuestionOrderCache();

  const solved: Record<string, MysteryRecord> = { ...callbacks.initialResults };
  let activeIdx = MYSTERY_SAMPLES.findIndex((s) => !solved[s.id]?.explained);
  if (activeIdx < 0) activeIdx = 0;

  let step: InvestigationStep = solved[MYSTERY_SAMPLES[activeIdx].id]?.explained ? 'done' : 'predict';
  let currentPrediction: MaterialClass | null = solved[MYSTERY_SAMPLES[activeIdx].id]?.prediction ?? null;
  let sampleInClamps = step === 'done';
  let tested = step === 'done';
  let scienceView = false;
  let speaker: 'reed' | 'nova' = 'reed';
  let feedback =
    'Inspect the mystery sample on the tray below. First, make a prediction—then drag it into the brass clamps to test it with real evidence!';
  let simTime = 0;
  let meterVal = 0;

  const CLAMP_X = 560;
  const CLAMP_Y = 132;
  const HOME_X = 560;
  const HOME_Y = 434;
  let sampleX = sampleInClamps ? CLAMP_X : HOME_X;
  let sampleY = sampleInClamps ? CLAMP_Y : HOME_Y;
  let dragging = false;
  let dragOffX = 0;
  let dragOffY = 0;

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="my-badge">1. PREDICT</span>
          <span id="my-obj">Predict whether this mystery sample conducts electricity before testing it!</span>
        </div>
        <div class="bw-top-actions" id="my-tabs"></div>
      </div>

      <div class="bw-stage-wrap" id="my-stage">
        <canvas class="bw-canvas" id="my-canvas" role="img" aria-label="Mystery material investigation workbench"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-reed" id="my-portrait">${portraitImgHtml('reed', 'Dr. Elias Reed')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-reed" id="my-speaker">Dr. Elias Reed</div>
          <p class="bw-dialogue-msg" id="my-msg"></p>
          <div class="bw-choices-row" id="my-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="my-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
      <button class="sq-btn sq-btn-sm" id="my-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
      <button class="sq-btn sq-btn-sm" id="my-restart" type="button">↻ Restart Challenge</button>
    </div>
    <div style="display:flex; align-items:center; gap:10px;" id="my-foot-right"></div>
  `;

  const stageWrap = bodyEl.querySelector('#my-stage') as HTMLElement;
  const canvas = bodyEl.querySelector('#my-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#my-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#my-obj') as HTMLElement;
  const tabsEl = bodyEl.querySelector('#my-tabs') as HTMLElement;
  const portraitEl = bodyEl.querySelector('#my-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#my-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#my-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#my-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#my-cta') as HTMLElement;
  const sciBtn = footerEl.querySelector('#my-sci') as HTMLButtonElement;
  const footRight = footerEl.querySelector('#my-foot-right') as HTMLElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function selectSample(idx: number): void {
    activeIdx = idx;
    const s = MYSTERY_SAMPLES[idx];
    const rec = solved[s.id];
    if (rec?.explained) {
      step = 'done';
      currentPrediction = rec.prediction;
      sampleInClamps = true;
      tested = true;
      sampleX = CLAMP_X;
      sampleY = CLAMP_Y;
      speaker = 'reed';
      feedback = `Verified as ${s.revealName} (${rec.classification.toUpperCase()}).`;
    } else {
      step = 'predict';
      currentPrediction = null;
      sampleInClamps = false;
      tested = false;
      sampleX = HOME_X;
      sampleY = HOME_Y;
      speaker = 'reed';
      feedback = `${s.code} (${s.name}): ${s.appearance} Predict whether it is a conductor or insulator before testing!`;
    }
    syncUi();
  }

  function runTest(): void {
    const sample = MYSTERY_SAMPLES[activeIdx];
    sampleInClamps = true;
    sampleX = CLAMP_X;
    sampleY = CLAMP_Y;
    tested = true;
    step = 'classify';
    if (sample.conducts) {
      callbacks.audio.playSfx('hum', `${sample.code}: bulb illuminated!`);
      speaker = 'nova';
      feedback = `The bulb LIT UP and ${sample.currentLevel} mA flowed! Based on this evidence, classify ${sample.code} below.`;
    } else {
      callbacks.audio.playSfx('switch', `${sample.code}: bulb stayed off`);
      speaker = 'nova';
      feedback = `The bulb stayed OFF and the meter reads 0 mA! Based on this evidence, classify ${sample.code} below.`;
    }
    syncUi();
  }

  function syncUi(): void {
    const sample = MYSTERY_SAMPLES[activeIdx];
    const allSolved = MYSTERY_SAMPLES.every((s) => solved[s.id]?.explained);
    const doneCount = MYSTERY_SAMPLES.filter((s) => solved[s.id]?.explained).length;

    tabsEl.innerHTML = MYSTERY_SAMPLES.map((s, idx) => {
      const done = Boolean(solved[s.id]?.explained);
      return `<button class="sq-btn sq-btn-sm ${idx === activeIdx ? 'sq-btn-primary' : ''}" data-mtab="${idx}" type="button">${
        done ? '✓ ' : ''
      }${s.code}</button>`;
    }).join('');
    tabsEl.querySelectorAll<HTMLButtonElement>('[data-mtab]').forEach((b) => {
      b.addEventListener('click', () => {
        callbacks.audio.playSfx('click');
        selectSample(Number(b.dataset.mtab));
      });
    });

    sciBtn.classList.toggle('active', scienceView);
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';

    const isReed = speaker === 'reed';
    portraitEl.className = `bw-portrait ${isReed ? 'speaker-reed' : ''}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isReed ? 'Dr. Elias Reed' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isReed ? 'speaker-reed' : ''}`;
    speakerEl.textContent = isReed ? 'Dr. Elias Reed' : 'NOVA';
    msgEl.textContent = feedback;

    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';

    if (step === 'predict') {
      badgeEl.textContent = '1. PREDICT';
      objEl.textContent = `Inspect ${sample.code} (${sample.name}) and predict Conductor or Insulator.`;
      choicesEl.innerHTML = `
        <button class="bw-choice-btn" data-mp="conductor" type="button">⚡ Predict: Conductor</button>
        <button class="bw-choice-btn" data-mp="insulator" type="button">🛡 Predict: Insulator</button>
      `;
      choicesEl.querySelectorAll<HTMLButtonElement>('[data-mp]').forEach((b) => {
        b.addEventListener('click', () => {
          currentPrediction = b.dataset.mp as MaterialClass;
          step = 'test';
          speaker = 'nova';
          feedback = `Prediction logged (${currentPrediction.toUpperCase()}). Now drag ${sample.code} up into the brass clamps (or click Run Test) to gather evidence!`;
          callbacks.audio.playSfx('click');
          syncUi();
        });
      });
    } else if (step === 'test') {
      badgeEl.textContent = '2. TEST & OBSERVE';
      objEl.textContent = `Drag ${sample.code} into the brass clamps (or click Run Test) to test conductivity!`;
      ctaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="my-run" type="button">⚡ Load &amp; Test Sample</button>`;
      ctaEl.querySelector('#my-run')?.addEventListener('click', runTest);
    } else if (step === 'classify') {
      badgeEl.textContent = '3. CLASSIFY';
      objEl.textContent = `Evidence gathered (${sample.conducts ? 'BULB ON' : 'BULB OFF'}) — classify ${sample.code}!`;
      choicesEl.innerHTML = `
        <button class="bw-choice-btn" data-mc="conductor" type="button">⚡ Conductor</button>
        <button class="bw-choice-btn" data-mc="insulator" type="button">🛡 Insulator</button>
      `;
      choicesEl.querySelectorAll<HTMLButtonElement>('[data-mc]').forEach((b) => {
        b.addEventListener('click', () => {
          const chosen = b.dataset.mc as MaterialClass;
          if (chosen === sample.classification) {
            step = 'explain';
            speaker = 'reed';
            feedback = `Correct! ${sample.code} is revealed as ${sample.revealName}. Choose the evidence-based scientific conclusion below!`;
            callbacks.audio.playSfx('blip');
          } else {
            callbacks.audio.playSfx('error');
            speaker = 'nova';
            feedback = sample.conducts
              ? 'Check your evidence! The bulb LIT UP and current flowed—so it is a CONDUCTOR.'
              : 'Check your evidence! The bulb stayed OFF and 0 mA flowed—so it is an INSULATOR.';
          }
          syncUi();
        });
      });
    } else if (step === 'explain') {
      badgeEl.textContent = '4. EXPLAIN';
      objEl.textContent = `Sample revealed: ${sample.revealName}. Select the scientific conclusion!`;
      const shuffledExplain = orderCache.getOrder(
        `mystery_explain_${sample.id}`,
        sample.explainChoices,
        (c) => c.correct
      );
      choicesEl.innerHTML = shuffledExplain
        .map((c) => `<button class="bw-choice-btn" data-me="${c.id}" type="button">${c.text}</button>`)
        .join('');
      choicesEl.querySelectorAll<HTMLButtonElement>('[data-me]').forEach((b) => {
        b.addEventListener('click', () => {
          const ch = sample.explainChoices.find((c) => c.id === b.dataset.me)!;
          speaker = ch.correct ? 'reed' : 'nova';
          feedback = ch.feedback;
          if (ch.correct) {
            const rec: MysteryRecord = {
              prediction: currentPrediction ?? sample.classification,
              bulbLit: sample.conducts,
              classification: sample.classification,
              explained: true,
            };
            solved[sample.id] = rec;
            callbacks.onRecordMystery(sample.id, rec);
            step = 'done';
            callbacks.audio.playSfx('hum', `${sample.code} verified!`);
          } else {
            callbacks.audio.playSfx('error');
          }
          syncUi();
        });
      });
    } else {
      badgeEl.textContent = '✓ VERIFIED';
      objEl.textContent = `${sample.code} verified as ${sample.revealName} (${sample.classification.toUpperCase()})!`;
      if (allSolved) {
        ctaEl.innerHTML = `<button class="sq-btn sq-btn-success" id="my-finish" type="button">⚡ Power Up Materials Lab! ▸</button>`;
        ctaEl.querySelector('#my-finish')?.addEventListener('click', () => callbacks.onAllSolved());
      } else {
        ctaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="my-next" type="button">Next Mystery Sample ▸</button>`;
        ctaEl.querySelector('#my-next')?.addEventListener('click', () => {
          const next = MYSTERY_SAMPLES.findIndex((s) => !solved[s.id]?.explained);
          if (next >= 0) selectSample(next);
        });
      }
    }

    footRight.innerHTML = `
      <span style="font-size:14px; color:#9ceeff; font-weight:700;">Verified: ${doneCount}/${MYSTERY_SAMPLES.length}</span>
      ${
        allSolved
          ? `<button class="sq-btn sq-btn-success sq-btn-sm" id="my-foot-fin" type="button">Power Up Lab ▸</button>`
          : ''
      }
    `;
    footRight.querySelector('#my-foot-fin')?.addEventListener('click', () => callbacks.onAllSolved());
  }

  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    callbacks.audio.playSfx('click');
    syncUi();
  });

  footerEl.querySelector('#my-restart')?.addEventListener('click', () => {
    for (const k of Object.keys(solved)) delete solved[k];
    callbacks.onResetAll();
    callbacks.audio.playSfx('click');
    selectSample(0);
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (step !== 'test') return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (Math.abs(pt.x - sampleX) < 110 && Math.abs(pt.y - sampleY) < 42) {
      dragging = true;
      dragOffX = sampleX - pt.x;
      dragOffY = sampleY - pt.y;
      canvas.classList.add('dragging');
      callbacks.audio.playSfx('click');
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    sampleX = clamp(pt.x + dragOffX, 110, WB_VW - 110);
    sampleY = clamp(pt.y + dragOffY, 70, WB_VH - 55);
  });

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    canvas.classList.remove('dragging');
    if (Math.hypot(sampleX - CLAMP_X, sampleY - CLAMP_Y) < 165) {
      runTest();
    } else {
      sampleX = HOME_X;
      sampleY = HOME_Y;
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

    const sample = MYSTERY_SAMPLES[activeIdx];
    const isLit = tested && sample.conducts;
    const targetM = isLit ? sample.currentLevel : 0;
    meterVal += (targetM - meterVal) * Math.min(1, dt * 8);

    const { ctx } = vp;
    vp.beginFrame();
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.28);

    // Testing Rig
    const LX = 190;
    const RX = 930;
    const TY = CLAMP_Y;
    const BY = 330;

    drawWireSegment(ctx, LX, 192, LX, TY, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, LX, TY, CLAMP_X - 92, TY, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, CLAMP_X + 92, TY, RX, TY, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, RX, TY, RX, 190, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, RX, 256, RX, BY, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, RX, BY, LX, BY, isLit, false, simTime, scienceView, 1);
    drawWireSegment(ctx, LX, BY, LX, 266, isLit, false, simTime, scienceView, 1);

    drawRoundRect(ctx, CLAMP_X - 118, CLAMP_Y - 42, 236, 84, 12);
    ctx.fillStyle = 'rgba(8, 25, 43, 0.82)';
    ctx.fill();
    ctx.strokeStyle = isLit ? '#42e89d' : step === 'test' ? '#ffb742' : 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = step === 'test' ? 3 : 2;
    ctx.stroke();

    drawBindingPost(ctx, CLAMP_X - 92, CLAMP_Y, isLit, step === 'test');
    drawBindingPost(ctx, CLAMP_X + 92, CLAMP_Y, isLit, step === 'test');

    drawBattery9V(ctx, LX, 228, -Math.PI * 0.5, isLit, 9, scienceView);
    drawLightBulb(ctx, RX, 222, isLit ? 1.05 : 0, simTime, scienceView, isLit ? 'BULB: ON' : 'BULB: OFF');
    drawAnalogAmmeter(ctx, CLAMP_X, 256, meterVal, 'EVIDENCE METER');

    // Inspection Tray
    drawRoundRect(ctx, 260, 382, 600, 114, 14);
    ctx.fillStyle = 'rgba(7, 20, 35, 0.84)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.34)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText(
      step === 'done'
        ? `REVEALED: ${sample.revealName.toUpperCase()}`
        : `${sample.code} — ${sample.name.toUpperCase()}`,
      560,
      482
    );

    // Draw the mystery sample (on tray or dragged or in clamps)
    drawMaterialSampleShape(
      ctx,
      sample.id,
      sample.color,
      sample.stroke,
      sampleX,
      sampleY,
      166,
      40,
      isLit,
      simTime,
      scienceView && tested
    );

    if (step === 'test' && !sampleInClamps) {
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffd27d';
      ctx.fillText('▲ DRAG SAMPLE INTO BRASS CLAMPS ABOVE ▲', 560, 372);
    }

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  selectSample(activeIdx);
  requestAnimationFrame(frame);
}
