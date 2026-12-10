import { AudioManager } from '../audio';
import { MasteryLevel } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawRoundRect,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
} from '../ui/workbenchCanvas';
import { QuestionOrderCache } from '../utils/shuffle';

export interface PhenomenonCallbacks {
  audio: AudioManager;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

interface ElectronToken {
  id: number;
  owner: 'A' | 'B';
  x: number;
  y: number;
  homeX: number;
  homeY: number;
}

export function mountPhenomenonModel(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  callbacks: PhenomenonCallbacks
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/balloon_workbench.png');
  const balloonImg = getWorkbenchImage('assets/sprites/balloon_lab.png');
  const orderCache = new QuestionOrderCache();

  let stage: 'demo' | 'atoms' | 'check' = 'demo';
  let demoCharged = false;
  let demoWatched = false;
  let transferredOnce = false;
  let nucleusShake = 0;
  let checkSolved = false;
  let speaker: 'brooks' | 'nova' = 'brooks';
  let feedback =
    'Dr. Brooks is holding a balloon above tiny paper scraps. Click Charge Balloon (or drag it near the scraps) to observe the strange phenomenon!';
  let simTime = 0;

  const protonsA = [
    { x: 210, y: 205 },
    { x: 380, y: 205 },
    { x: 210, y: 345 },
    { x: 380, y: 345 },
  ];
  const protonsB = [
    { x: 740, y: 205 },
    { x: 910, y: 205 },
    { x: 740, y: 345 },
    { x: 910, y: 345 },
  ];

  const electrons: ElectronToken[] = [];
  function resetElectrons(): void {
    electrons.length = 0;
    for (let i = 0; i < 4; i++) {
      electrons.push({
        id: i,
        owner: 'A',
        x: protonsA[i].x + 36,
        y: protonsA[i].y - 26,
        homeX: protonsA[i].x + 36,
        homeY: protonsA[i].y - 26,
      });
    }
    for (let i = 0; i < 4; i++) {
      electrons.push({
        id: i + 4,
        owner: 'B',
        x: protonsB[i].x + 36,
        y: protonsB[i].y - 26,
        homeX: protonsB[i].x + 36,
        homeY: protonsB[i].y - 26,
      });
    }
  }
  resetElectrons();

  function relayoutElectrons(): void {
    const aList = electrons.filter((e) => e.owner === 'A');
    const bList = electrons.filter((e) => e.owner === 'B');
    aList.forEach((e, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      e.homeX = 215 + col * 85;
      e.homeY = 175 + row * 72;
    });
    bList.forEach((e, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      e.homeX = 740 + col * 85;
      e.homeY = 175 + row * 72;
    });
  }
  relayoutElectrons();

  let draggingE: ElectronToken | null = null;

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="ph-badge">1. OBSERVE</span>
          <span id="ph-obj">Charge the balloon and watch how the neutral paper scraps respond!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn sq-btn-sm" data-phtab="demo" type="button">1. Phenomenon</button>
          <button class="sq-btn sq-btn-sm" data-phtab="atoms" type="button">2. Atomic Model</button>
          <button class="sq-btn sq-btn-sm" data-phtab="check" type="button">3. Science Check</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="ph-stage">
        <canvas class="bw-canvas" id="ph-canvas" role="img" aria-label="Interactive static electricity phenomenon and atomic charge model"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-brooks" id="ph-portrait">${portraitImgHtml('brooks', 'Dr. Amara Brooks')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-brooks" id="ph-speaker">Dr. Amara Brooks</div>
          <p class="bw-dialogue-msg" id="ph-msg"></p>
          <div class="bw-choices-row" id="ph-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="ph-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;" id="ph-foot-left"></div>
    <div style="display:flex; align-items:center; gap:10px;" id="ph-foot-right"></div>
  `;

  const stageWrap = bodyEl.querySelector('#ph-stage') as HTMLElement;
  const canvas = bodyEl.querySelector('#ph-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#ph-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#ph-obj') as HTMLElement;
  const portraitEl = bodyEl.querySelector('#ph-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#ph-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#ph-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#ph-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#ph-cta') as HTMLElement;
  const footLeft = footerEl.querySelector('#ph-foot-left') as HTMLElement;
  const footRight = footerEl.querySelector('#ph-foot-right') as HTMLElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function countOwner(owner: 'A' | 'B'): number {
    return electrons.filter((e) => e.owner === owner).length;
  }

  function transferOne(from: 'A' | 'B', to: 'A' | 'B'): void {
    const e = electrons.find((el) => el.owner === from);
    if (!e || countOwner(from) <= 1) return;
    e.owner = to;
    relayoutElectrons();
    transferredOnce = true;
    nucleusShake = 0;
    callbacks.audio.playSfx('blip', 'Electron transferred!');
    const eA = countOwner('A');
    const eB = countOwner('B');
    speaker = 'nova';
    feedback = `Electron (−) transferred! Wool Cloth now has net +${4 - eA} (4 protons, ${eA} electrons) and Balloon has net ${4 - eB} (4 protons, ${eB} electrons). Notice protons (+) never moved!`;
    callbacks.onUnlockJournal(['protons_electrons', 'electron_transfer'], ['charge_imbalance'], ['disc_charge_model']);
    syncUi();
  }

  function syncUi(): void {
    bodyEl.querySelectorAll<HTMLButtonElement>('[data-phtab]').forEach((b) => {
      const t = b.dataset.phtab as typeof stage;
      b.classList.toggle('sq-btn-primary', t === stage);
      if (t === 'demo') b.textContent = `${demoWatched ? '✓ ' : ''}1. Phenomenon`;
      if (t === 'atoms') b.textContent = `${transferredOnce ? '✓ ' : ''}2. Atomic Model`;
      if (t === 'check') b.textContent = `${checkSolved ? '✓ ' : ''}3. Science Check`;
    });

    const isBrooks = speaker === 'brooks';
    portraitEl.className = `bw-portrait ${isBrooks ? 'speaker-brooks' : ''}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isBrooks ? 'Dr. Amara Brooks' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isBrooks ? 'speaker-brooks' : ''}`;
    speakerEl.textContent = isBrooks ? 'Dr. Amara Brooks' : 'NOVA';
    msgEl.textContent = feedback;
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';

    const ready = demoWatched && transferredOnce && checkSolved;

    if (stage === 'demo') {
      badgeEl.textContent = '1. OBSERVE';
      objEl.textContent = 'Click Charge Balloon to observe how a charged balloon lifts paper scraps without touching!';
      ctaEl.innerHTML = demoWatched
        ? `<button class="sq-btn sq-btn-primary" id="ph-to-atoms" type="button">Inspect Atoms ▸</button>`
        : `<button class="sq-btn sq-btn-primary" id="ph-charge-btn" type="button">⚡ Charge Balloon</button>`;
      ctaEl.querySelector('#ph-to-atoms')?.addEventListener('click', () => {
        stage = 'atoms';
        speaker = 'nova';
        feedback =
          'Drag blue electrons (−) from the Wool Cloth over to the Balloon—and try dragging a gold proton (+) to see why protons stay locked in the nucleus!';
        callbacks.audio.playSfx('click');
        syncUi();
      });
      ctaEl.querySelector('#ph-charge-btn')?.addEventListener('click', () => toggleDemoCharge());
    } else if (stage === 'atoms') {
      badgeEl.textContent = '2. ATOMIC MODEL';
      objEl.textContent = 'Drag blue electrons (−) from Wool Cloth to Balloon! Try grabbing a gold proton (+) too.';
      ctaEl.innerHTML = transferredOnce
        ? `<button class="sq-btn sq-btn-primary" id="ph-to-check" type="button">Quick Science Check ▸</button>`
        : `<button class="sq-btn sq-btn-primary" id="ph-xfer" type="button">Transfer Electron (−) ▸</button>`;
      ctaEl.querySelector('#ph-to-check')?.addEventListener('click', () => {
        stage = 'check';
        speaker = 'brooks';
        feedback =
          'Based on your atomic model experiment, how does a neutral rubber balloon develop a net negative (−) static charge?';
        callbacks.audio.playSfx('click');
        syncUi();
      });
      ctaEl.querySelector('#ph-xfer')?.addEventListener('click', () => transferOne('A', 'B'));
    } else {
      badgeEl.textContent = checkSolved ? '✓ VERIFIED' : '3. SCIENCE CHECK';
      objEl.textContent = checkSolved
        ? 'Static charge imbalance mastered! Ready for the hands-on Balloon Experiment.'
        : 'Answer the science check below using what you observed in the atomic model!';
      if (!checkSolved) {
        const phenChoices = orderCache.getOrder(
          'phenom_check',
          [
            {
              id: 'electrons',
              label:
                'It gains negative electrons (−) transferred from another material while protons (+) stay fixed in the nucleus.',
              correct: true,
            },
            {
              id: 'protons',
              label: 'It loses positive protons (+) that rub off out of its atomic nuclei onto the cloth.',
              correct: false,
            },
            {
              id: 'create',
              label: 'Friction creates brand-new electricity out of empty space.',
              correct: false,
            },
          ],
          (c) => c.correct
        );
        choicesEl.innerHTML = phenChoices
          .map((c) => `<button class="bw-choice-btn" data-pc="${c.id}" type="button">${c.label}</button>`)
          .join('');
        choicesEl.querySelectorAll<HTMLButtonElement>('[data-pc]').forEach((b) => {
          b.addEventListener('click', () => {
            const ans = b.dataset.pc;
            if (ans === 'electrons') {
              checkSolved = true;
              demoWatched = true;
              transferredOnce = true;
              callbacks.audio.playSfx('hum', 'Static charge concept verified!');
              speaker = 'brooks';
              feedback =
                'Exactly right! Static electricity comes from an imbalance of charge when electrons (−) transfer while protons (+) stay fixed in the nucleus!';
              callbacks.onUnlockJournal(
                ['positive_negative_charges', 'protons_electrons', 'electron_transfer', 'static_electricity'],
                ['charge_imbalance'],
                ['disc_charge_model']
              );
              callbacks.onSetMastery('charge_imbalance', 'practiced');
            } else if (ans === 'protons') {
              nucleusShake = 1;
              callbacks.audio.playSfx('error');
              speaker = 'nova';
              feedback =
                'Careful! Protons (+) stay locked inside atomic nuclei—only outer electrons (−) transfer during static electricity!';
            } else {
              callbacks.audio.playSfx('error');
              speaker = 'nova';
              feedback =
                'Charges aren’t created out of nothing—atoms already contain protons and electrons. Friction transfers electrons between objects!';
            }
            syncUi();
          });
        });
      } else {
        ctaEl.innerHTML = `<button class="sq-btn sq-btn-success" id="ph-go-balloon" type="button">Start Balloon Experiment ▸</button>`;
        ctaEl.querySelector('#ph-go-balloon')?.addEventListener('click', () => callbacks.onComplete());
      }
    }

    footLeft.innerHTML =
      stage === 'demo'
        ? `<button class="sq-btn sq-btn-primary sq-btn-sm" id="ph-f-tog" type="button">${
            demoCharged ? 'Reset to Neutral' : '⚡ Charge Balloon'
          }</button>`
        : `
      <button class="sq-btn sq-btn-sm" id="ph-f-e1" type="button">Transfer e⁻ (Cloth → Balloon)</button>
      <button class="sq-btn sq-btn-sm" id="ph-f-e2" type="button">Return e⁻ (Balloon → Cloth)</button>
      <button class="sq-btn sq-btn-sm" id="ph-f-p" type="button">Try Moving Proton (+)</button>
    `;

    footLeft.querySelector('#ph-f-tog')?.addEventListener('click', () => toggleDemoCharge());
    footLeft.querySelector('#ph-f-e1')?.addEventListener('click', () => transferOne('A', 'B'));
    footLeft.querySelector('#ph-f-e2')?.addEventListener('click', () => transferOne('B', 'A'));
    footLeft.querySelector('#ph-f-p')?.addEventListener('click', () => {
      nucleusShake = 1;
      callbacks.audio.playSfx('error', 'Protons stay locked in atomic nuclei!');
      speaker = 'nova';
      feedback =
        'Locked tight! Protons (+) are bound inside atomic nuclei and cannot rub off—only electrons (−) transfer between materials!';
      syncUi();
    });

    footRight.innerHTML = `
      <span style="font-size:13px; color:#d8b4fe; font-weight:700;">
        Demo ${demoWatched ? '✓' : '○'} • Atoms ${transferredOnce ? '✓' : '○'} • Check ${checkSolved ? '✓' : '○'}
      </span>
      <button class="sq-btn sq-btn-success sq-btn-sm" id="ph-done" type="button" ${
        ready ? '' : 'disabled'
      }>Start Balloon Lab ▸</button>
    `;
    footRight.querySelector('#ph-done')?.addEventListener('click', () => callbacks.onComplete());
  }

  function toggleDemoCharge(): void {
    demoCharged = !demoCharged;
    if (demoCharged) {
      demoWatched = true;
      callbacks.audio.playSfx('spark', 'Charged balloon attracts paper scraps!');
      speaker = 'brooks';
      feedback =
        'Look at those paper scraps leap upward without touching! An imbalance of electric charge creates static electricity. Now inspect the Atomic Model!';
      callbacks.onUnlockJournal(['positive_negative_charges', 'static_electricity'], ['charge_imbalance'], []);
      callbacks.onSetMastery('charge_imbalance', 'introduced');
    } else {
      callbacks.audio.playSfx('click');
      feedback = 'When positive (+) and negative (−) charges are balanced, the neutral balloon does not lift the paper.';
    }
    syncUi();
  }

  bodyEl.querySelectorAll<HTMLButtonElement>('[data-phtab]').forEach((b) => {
    b.addEventListener('click', () => {
      stage = b.dataset.phtab as typeof stage;
      callbacks.audio.playSfx('click');
      syncUi();
    });
  });

  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (stage === 'demo') {
      if (Math.hypot(pt.x - 560, pt.y - 185) < 120) {
        toggleDemoCharge();
      }
      return;
    }
    // Check electron grab
    for (const el of electrons) {
      if (Math.hypot(pt.x - el.x, pt.y - el.y) < 28) {
        draggingE = el;
        canvas.classList.add('dragging');
        callbacks.audio.playSfx('click');
        return;
      }
    }
    // Check proton grab attempt
    for (const p of [...protonsA, ...protonsB]) {
      if (Math.hypot(pt.x - p.x, pt.y - p.y) < 30) {
        nucleusShake = 1;
        callbacks.audio.playSfx('error', 'Protons are locked in the nucleus!');
        speaker = 'nova';
        feedback =
          'Protons (+) are locked inside the atomic nucleus and cannot transfer! Grab a blue electron (−) instead!';
        syncUi();
        return;
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!draggingE) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    draggingE.x = clamp(pt.x, 80, WB_VW - 80);
    draggingE.y = clamp(pt.y, 70, WB_VH - 60);
  });

  const endDrag = () => {
    if (!draggingE) return;
    const el = draggingE;
    draggingE = null;
    canvas.classList.remove('dragging');
    const targetOwner: 'A' | 'B' = el.x >= 560 ? 'B' : 'A';
    if (targetOwner !== el.owner && countOwner(el.owner) > 1) {
      el.owner = targetOwner;
      transferredOnce = true;
      callbacks.audio.playSfx('blip', 'Electron transferred!');
      const eA = countOwner('A');
      const eB = countOwner('B');
      speaker = 'nova';
      feedback = `Awesome! You moved an electron (−). Wool Cloth net charge: ${
        4 - eA >= 0 ? '+' : ''
      }${4 - eA} • Balloon net charge: ${4 - eB >= 0 ? '+' : ''}${4 - eB}!`;
      callbacks.onUnlockJournal(['protons_electrons', 'electron_transfer'], ['charge_imbalance'], ['disc_charge_model']);
      syncUi();
    }
    relayoutElectrons();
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
    nucleusShake = Math.max(0, nucleusShake - dt * 2.5);

    for (const el of electrons) {
      if (el !== draggingE) {
        el.x += (el.homeX - el.x) * Math.min(1, dt * 10);
        el.y += (el.homeY - el.y) * Math.min(1, dt * 10);
      }
    }

    const { ctx } = vp;
    vp.beginFrame();
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.25);

    if (stage === 'demo') {
      // Balloon sprite or crisp glossy balloon
      const bx = 560;
      const by = 182 + Math.sin(simTime * 2.2) * 5;
      if (demoCharged) {
        const g = ctx.createRadialGradient(bx, by, 20, bx, by, 140);
        g.addColorStop(0, 'rgba(192, 132, 252, 0.35)');
        g.addColorStop(1, 'rgba(192, 132, 252, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, 140, 0, Math.PI * 2);
        ctx.fill();
      }
      if (balloonImg.complete && balloonImg.naturalWidth > 0) {
        ctx.drawImage(balloonImg, bx - 90, by - 102, 180, 204);
      } else {
        ctx.beginPath();
        ctx.ellipse(bx, by, 76, 92, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#c83e4d';
        ctx.fill();
      }

      // Charge overlay on balloon
      ctx.font = '700 20px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = demoCharged ? '#38e0f5' : '#eef7ff';
      ctx.fillText(demoCharged ? '−  −  −  −  −' : '+ −   + −', bx, by + 6);

      // Paper scraps lifting smoothly when charged
      const scrapXs = [430, 510, 610, 690];
      scrapXs.forEach((sx, i) => {
        const lift = demoCharged ? 120 + Math.sin(simTime * 4 + i) * 8 : 0;
        const sy = 435 - lift;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(demoCharged ? Math.sin(simTime * 3 + i) * 0.25 : (i - 1.5) * 0.12);
        drawRoundRect(ctx, -26, -12, 52, 24, 4);
        ctx.fillStyle = '#f2f7ff';
        ctx.fill();
        ctx.strokeStyle = '#7cc6f7';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      });

      ctx.font = '700 16px "Chakra Petch", sans-serif';
      ctx.fillStyle = demoCharged ? '#42e89d' : '#ffd27d';
      ctx.fillText(
        demoCharged ? 'CHARGED BALLOON ATTRACTS NEUTRAL PAPER!' : 'CLICK BALLOON TO CHARGE IT',
        560,
        494
      );
    } else {
      // Interactive Atomic Charge Model
      const eA = countOwner('A');
      const eB = countOwner('B');
      const netA = 4 - eA;
      const netB = 4 - eB;

      // Wool Cloth box
      drawRoundRect(ctx, 110, 76, 370, 360, 18);
      ctx.fillStyle = 'rgba(34, 22, 58, 0.82)';
      ctx.fill();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Balloon box
      drawRoundRect(ctx, 640, 76, 370, 360, 18);
      ctx.fillStyle = 'rgba(14, 38, 66, 0.82)';
      ctx.fill();
      ctx.strokeStyle = '#38e0f5';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.font = '700 18px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd27d';
      ctx.fillText(`WOOL CLOTH • NET: ${netA > 0 ? '+' : ''}${netA}`, 295, 112);
      ctx.fillStyle = '#9ceeff';
      ctx.fillText(`BALLOON • NET: ${netB > 0 ? '+' : ''}${netB}`, 825, 112);

      // Center transfer arrow
      ctx.strokeStyle = '#38e0f5';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(498, 256);
      ctx.lineTo(612, 256);
      ctx.stroke();
      ctx.fillStyle = '#38e0f5';
      ctx.beginPath();
      ctx.moveTo(624, 256);
      ctx.lineTo(604, 244);
      ctx.lineTo(604, 268);
      ctx.closePath();
      ctx.fill();
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#9ceeff';
      ctx.fillText('DRAG e⁻', 560, 236);

      // Fixed Protons
      const shakeX = nucleusShake > 0 ? Math.sin(simTime * 55) * 6 * nucleusShake : 0;
      for (const p of [...protonsA, ...protonsB]) {
        ctx.beginPath();
        ctx.arc(p.x + shakeX, p.y, 24, 0, Math.PI * 2);
        ctx.fillStyle = nucleusShake > 0 ? 'rgba(255, 107, 122, 0.35)' : 'rgba(255, 183, 66, 0.24)';
        ctx.fill();
        ctx.strokeStyle = nucleusShake > 0 ? '#ff6b7a' : '#ffb742';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.font = '700 22px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#ffd27d';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', p.x + shakeX, p.y + 1);
      }

      // Draggable Electrons
      for (const el of electrons) {
        ctx.beginPath();
        ctx.arc(el.x, el.y, el === draggingE ? 21 : 17, 0, Math.PI * 2);
        ctx.fillStyle = '#114b73';
        ctx.fill();
        ctx.strokeStyle = '#38e0f5';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.font = '700 20px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('−', el.x, el.y + 1);
      }

      ctx.textBaseline = 'alphabetic';
      ctx.font = '700 15px "Chakra Petch", sans-serif';
      ctx.fillStyle = nucleusShake > 0 ? '#ff9aa4' : '#d8b4fe';
      ctx.fillText(
        nucleusShake > 0
          ? '🔒 PROTONS (+) ARE LOCKED INSIDE ATOMIC NUCLEI — ONLY ELECTRONS (−) MOVE!'
          : 'PROTONS (+) = LOCKED IN NUCLEUS   •   ELECTRONS (−) = DRAG BETWEEN OBJECTS',
        560,
        482
      );
    }

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  syncUi();
  requestAnimationFrame(frame);
}
