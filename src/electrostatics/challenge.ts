import { AudioManager } from '../audio';
import { ChargeState, ElectrostaticObjectRecord } from '../types';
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
import { UNKNOWN_SPHERES, UnknownSphereDef } from './data';
import { QuestionOrderCache } from '../utils/shuffle';

export interface ElectrostaticChallengeCallbacks {
  audio: AudioManager;
  initialResults: Record<string, ElectrostaticObjectRecord>;
  onRecordResult: (sphereId: string, record: ElectrostaticObjectRecord) => void;
  onResetAll: () => void;
  onAllSolved: () => void;
}

export function mountElectrostaticChallenge(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  callbacks: ElectrostaticChallengeCallbacks
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/balloon_workbench.png');
  const orderCache = new QuestionOrderCache();

  const results: Record<string, ElectrostaticObjectRecord> = {};
  for (const [k, v] of Object.entries(callbacks.initialResults)) {
    results[k] = { ...v };
  }

  const negTested: Record<string, 'attract' | 'repel' | null> = {};
  const posTested: Record<string, 'attract' | 'repel' | null> = {};
  for (const s of UNKNOWN_SPHERES) {
    negTested[s.id] = results[s.id]?.testedWithNeg ?? null;
    posTested[s.id] = results[s.id]?.testedWithPos ?? null;
  }

  let activeIdx = UNKNOWN_SPHERES.findIndex((s) => !results[s.id]?.evidenceVerified);
  if (activeIdx < 0) activeIdx = 0;

  let activeRod: 'neg' | 'pos' = 'neg';
  let scienceView = false;
  let stage: 'test' | 'evidence' | 'done' = results[UNKNOWN_SPHERES[activeIdx].id]?.evidenceVerified
    ? 'done'
    : 'test';
  let speaker: 'brooks' | 'nova' = 'brooks';
  let feedback =
    'Drag the Known Negative (−) or Positive (+) Reference Rod close to the suspended Unknown Sphere! Gather SUFFICIENT EVIDENCE before identifying its charge!';

  let rodX = 240;
  let rodY = 270;
  let draggingRod = false;
  let sphereAngle = 0;
  let sphereAngVel = 0;
  let simTime = 0;

  function hasSufficientEvidence(s: UnknownSphereDef, chosen: ChargeState): { ok: boolean; reason: string } {
    const n = negTested[s.id];
    const p = posTested[s.id];
    if (!n && !p) {
      return {
        ok: false,
        reason: 'You haven’t tested this sphere yet! Drag a reference rod near the sphere first.',
      };
    }
    if (chosen === 'negative') {
      if (n === 'repel') return { ok: true, reason: '' };
      if (p === 'attract' && !n) {
        return {
          ok: false,
          reason:
            'Hold on! Attracting the Positive (+) rod alone does NOT prove it is negative—a NEUTRAL sphere also attracts (+)! Test with the Negative (−) rod too!',
        };
      }
      return {
        ok: false,
        reason: 'Check your observations! A negatively charged sphere would REPEL the Negative (−) rod.',
      };
    }
    if (chosen === 'positive') {
      if (p === 'repel') return { ok: true, reason: '' };
      if (n === 'attract' && !p) {
        return {
          ok: false,
          reason:
            'Watch out for the classic trap! Attracting the Negative (−) rod alone does NOT prove it is positive—a NEUTRAL sphere also attracts (−)! Test with the Positive (+) rod too!',
        };
      }
      return {
        ok: false,
        reason: 'Check your observations! A positively charged sphere would REPEL the Positive (+) rod.',
      };
    }
    if (n === 'attract' && p === 'attract') return { ok: true, reason: '' };
    return {
      ok: false,
      reason:
        'To prove a sphere is NEUTRAL, test it with BOTH the Negative (−) and Positive (+) rods and observe attraction to both (zero repulsion)!',
    };
  }

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="ec-badge">INVESTIGATE</span>
          <span id="ec-obj">Drag a Reference Rod near the Unknown Sphere to test attraction or repulsion!</span>
        </div>
        <div class="bw-top-actions" id="ec-tabs"></div>
      </div>

      <div class="bw-stage-wrap" id="ec-stage">
        <canvas class="bw-canvas" id="ec-canvas" role="img" aria-label="Unknown electrostatic sphere investigation workbench"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-brooks" id="ec-portrait">${portraitImgHtml('brooks', 'Dr. Amara Brooks')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-brooks" id="ec-speaker">Dr. Amara Brooks</div>
          <p class="bw-dialogue-msg" id="ec-msg"></p>
          <div class="bw-choices-row" id="ec-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="ec-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;" id="ec-foot-left"></div>
    <div style="display:flex; align-items:center; gap:10px;" id="ec-foot-right"></div>
  `;

  const stageWrap = bodyEl.querySelector('#ec-stage') as HTMLElement;
  const canvas = bodyEl.querySelector('#ec-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#ec-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#ec-obj') as HTMLElement;
  const tabsEl = bodyEl.querySelector('#ec-tabs') as HTMLElement;
  const portraitEl = bodyEl.querySelector('#ec-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#ec-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#ec-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#ec-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#ec-cta') as HTMLElement;
  const footLeft = footerEl.querySelector('#ec-foot-left') as HTMLElement;
  const footRight = footerEl.querySelector('#ec-foot-right') as HTMLElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function selectSphere(idx: number): void {
    activeIdx = idx;
    const s = UNKNOWN_SPHERES[idx];
    rodX = 240;
    rodY = 270;
    sphereAngle = 0;
    if (results[s.id]?.evidenceVerified) {
      stage = 'done';
      speaker = 'brooks';
      feedback = `${s.code} verified as ${s.actualCharge.toUpperCase()} with complete evidence!`;
    } else {
      stage = 'test';
      speaker = 'brooks';
      feedback = `Investigate ${s.code}! Drag the Negative (−) and Positive (+) Reference Rods close to observe attraction or repulsion.`;
    }
    syncUi();
  }

  function recordCurrentRodTest(): void {
    const s = UNKNOWN_SPHERES[activeIdx];
    const obs = activeRod === 'neg' ? s.negRodResult : s.posRodResult;
    const prev = activeRod === 'neg' ? negTested[s.id] : posTested[s.id];
    if (prev === obs) return;
    if (activeRod === 'neg') negTested[s.id] = obs;
    else posTested[s.id] = obs;
    callbacks.audio.playSfx(obs === 'repel' ? 'spark' : 'hum', `${s.code} ${obs}ed the rod!`);
    speaker = 'nova';
    feedback =
      obs === 'repel'
        ? `REPULSION! ${s.code} pushed away from the ${activeRod === 'neg' ? 'Negative (−)' : 'Positive (+)'} rod—remember, ONLY like charges repel!`
        : `ATTRACTION! ${s.code} pulled toward the ${activeRod === 'neg' ? 'Negative (−)' : 'Positive (+)'} rod—could it be opposite charge OR neutral?`;
    syncUi();
  }

  function syncUi(): void {
    const s = UNKNOWN_SPHERES[activeIdx];
    const nObs = negTested[s.id];
    const pObs = posTested[s.id];
    const allSolved = UNKNOWN_SPHERES.every((sp) => results[sp.id]?.evidenceVerified);
    const doneCount = UNKNOWN_SPHERES.filter((sp) => results[sp.id]?.evidenceVerified).length;

    tabsEl.innerHTML = `
      ${UNKNOWN_SPHERES.map((sp, i) => {
        const done = Boolean(results[sp.id]?.evidenceVerified);
        return `<button class="sq-btn sq-btn-sm ${i === activeIdx ? 'sq-btn-primary' : ''}" data-esp="${i}" type="button">${
          done ? '✓ ' : ''
        }${sp.code}</button>`;
      }).join('')}
      <button class="sq-btn bw-sci-toggle ${scienceView ? 'active' : ''}" id="ec-sci" type="button">🔬 Science View: ${
      scienceView ? 'ON' : 'OFF'
    }</button>
    `;
    tabsEl.querySelectorAll<HTMLButtonElement>('[data-esp]').forEach((b) => {
      b.addEventListener('click', () => {
        callbacks.audio.playSfx('click');
        selectSphere(Number(b.dataset.esp));
      });
    });
    tabsEl.querySelector('#ec-sci')?.addEventListener('click', () => {
      scienceView = !scienceView;
      callbacks.audio.playSfx('click');
      syncUi();
    });

    const isBrooks = speaker === 'brooks';
    portraitEl.className = `bw-portrait ${isBrooks ? 'speaker-brooks' : ''}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isBrooks ? 'Dr. Amara Brooks' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isBrooks ? 'speaker-brooks' : ''}`;
    speakerEl.textContent = isBrooks ? 'Dr. Amara Brooks' : 'NOVA';
    msgEl.textContent = feedback;

    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';

    if (stage === 'test') {
      badgeEl.textContent = `TEST ${s.code.toUpperCase()}`;
      objEl.textContent = 'Drag a reference rod near the sphere, test both rods if needed, then classify!';
      choicesEl.innerHTML = `
        <button class="bw-choice-btn" data-cid="positive" type="button">Identify: Positive (+)</button>
        <button class="bw-choice-btn" data-cid="negative" type="button">Identify: Negative (−)</button>
        <button class="bw-choice-btn" data-cid="neutral" type="button">Identify: Neutral (0)</button>
      `;
      choicesEl.querySelectorAll<HTMLButtonElement>('[data-cid]').forEach((b) => {
        b.addEventListener('click', () => {
          const chosen = b.dataset.cid as ChargeState;
          const check = hasSufficientEvidence(s, chosen);
          if (!check.ok) {
            callbacks.audio.playSfx('error');
            speaker = 'nova';
            feedback = check.reason;
            syncUi();
            return;
          }
          if (chosen !== s.actualCharge) {
            callbacks.audio.playSfx('error');
            speaker = 'nova';
            feedback = 'Double-check your recorded observations for both reference rods!';
            syncUi();
            return;
          }
          stage = 'evidence';
          speaker = 'brooks';
          callbacks.audio.playSfx('blip');
          feedback = `Great deduction! Now select the scientific explanation that proves ${s.code} is ${s.actualCharge.toUpperCase()}.`;
          syncUi();
        });
      });
    } else if (stage === 'evidence') {
      badgeEl.textContent = 'PROVE WITH EVIDENCE';
      objEl.textContent = `Explain WHY your test observations prove ${s.code} is ${s.actualCharge.toUpperCase()}!`;
      const shuffledEv = orderCache.getOrder(
        `electro_ev_${s.id}`,
        s.evidenceChoices,
        (c) => c.correct
      );
      choicesEl.innerHTML = shuffledEv
        .map((c) => `<button class="bw-choice-btn" data-cev="${c.id}" type="button">${c.text}</button>`)
        .join('');
      choicesEl.querySelectorAll<HTMLButtonElement>('[data-cev]').forEach((b) => {
        b.addEventListener('click', () => {
          const ch = s.evidenceChoices.find((c) => c.id === b.dataset.cev)!;
          speaker = ch.correct ? 'brooks' : 'nova';
          feedback = ch.feedback;
          if (ch.correct) {
            const rec: ElectrostaticObjectRecord = {
              testedWithNeg: negTested[s.id],
              testedWithPos: posTested[s.id],
              identifiedCharge: s.actualCharge,
              evidenceVerified: true,
            };
            results[s.id] = rec;
            callbacks.onRecordResult(s.id, rec);
            stage = 'done';
            callbacks.audio.playSfx('hum', `${s.code} proven!`);
          } else {
            callbacks.audio.playSfx('error');
          }
          syncUi();
        });
      });
    } else {
      badgeEl.textContent = '✓ PROVEN';
      objEl.textContent = `${s.code} proven ${s.actualCharge.toUpperCase()}! (−) Rod: ${
        nObs?.toUpperCase() ?? '—'
      } • (+) Rod: ${pObs?.toUpperCase() ?? '—'}`;
      if (allSolved) {
        ctaEl.innerHTML = `<button class="sq-btn sq-btn-success" id="ec-fin" type="button">⚡ Restore Electrostatics Lab! ▸</button>`;
        ctaEl.querySelector('#ec-fin')?.addEventListener('click', () => callbacks.onAllSolved());
      } else {
        ctaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="ec-next" type="button">Next Unknown Sphere ▸</button>`;
        ctaEl.querySelector('#ec-next')?.addEventListener('click', () => {
          const next = UNKNOWN_SPHERES.findIndex((sp) => !results[sp.id]?.evidenceVerified);
          if (next >= 0) selectSphere(next);
        });
      }
    }

    footLeft.innerHTML = `
      <button class="tool-btn ${activeRod === 'neg' ? 'active' : ''}" data-erod="neg" type="button">Negative Rod (−)</button>
      <button class="tool-btn ${activeRod === 'pos' ? 'active' : ''}" data-erod="pos" type="button">Positive Rod (+)</button>
      <button class="sq-btn sq-btn-primary sq-btn-sm" id="ec-slide-rod" type="button">⚡ Bring Rod Close</button>
      <button class="sq-btn sq-btn-sm" id="ec-restart" type="button">↻ Reset</button>
    `;
    footLeft.querySelectorAll<HTMLButtonElement>('[data-erod]').forEach((b) => {
      b.addEventListener('click', () => {
        activeRod = b.dataset.erod as 'neg' | 'pos';
        rodX = 240;
        callbacks.audio.playSfx('click');
        syncUi();
      });
    });
    footLeft.querySelector('#ec-slide-rod')?.addEventListener('click', () => {
      rodX = 515;
      recordCurrentRodTest();
    });
    footLeft.querySelector('#ec-restart')?.addEventListener('click', () => {
      for (const k of Object.keys(results)) delete results[k];
      for (const sp of UNKNOWN_SPHERES) {
        negTested[sp.id] = null;
        posTested[sp.id] = null;
      }
      callbacks.onResetAll();
      callbacks.audio.playSfx('click');
      selectSphere(0);
    });

    footRight.innerHTML = `
      <span style="font-size:14px; color:#d8b4fe; font-weight:700;">Proven: ${doneCount}/${UNKNOWN_SPHERES.length}</span>
      ${
        allSolved
          ? `<button class="sq-btn sq-btn-success sq-btn-sm" id="ec-foot-fin" type="button">Restore Lab ▸</button>`
          : ''
      }
    `;
    footRight.querySelector('#ec-foot-fin')?.addEventListener('click', () => callbacks.onAllSolved());
  }

  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (Math.abs(pt.x - rodX) < 130 && Math.abs(pt.y - rodY) < 55) {
      draggingRod = true;
      canvas.classList.add('dragging');
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!draggingRod) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    rodX = clamp(pt.x, 180, 540);
    rodY = clamp(pt.y, 160, 360);
    if (rodX >= 450) {
      recordCurrentRodTest();
    }
  });

  const endDrag = () => {
    draggingRod = false;
    canvas.classList.remove('dragging');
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

    const s = UNKNOWN_SPHERES[activeIdx];
    const obs = activeRod === 'neg' ? s.negRodResult : s.posRodResult;
    const prox = clamp((rodX - 270) / 250, 0, 1);
    const targetAng = prox > 0.15 ? (obs === 'attract' ? -0.34 : 0.38) * Math.pow(prox, 1.2) : 0;
    const acc = (targetAng - sphereAngle) * 26 - sphereAngVel * 5.2;
    sphereAngVel += acc * dt;
    sphereAngle += sphereAngVel * dt;

    const { ctx } = vp;
    vp.beginFrame();
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.25);

    // Top suspension gantry
    drawRoundRect(ctx, 130, 52, 860, 20, 8);
    ctx.fillStyle = '#1b3552';
    ctx.fill();
    ctx.strokeStyle = '#6284a3';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Suspended Unknown Sphere
    const pivotX = 740;
    const pivotY = 72;
    const sx = pivotX + Math.sin(sphereAngle) * 210;
    const sy = pivotY + Math.cos(sphereAngle) * 210;

    ctx.strokeStyle = '#c5dcf0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(sx, sy - 52);
    ctx.stroke();

    const grad = ctx.createRadialGradient(sx - 18, sy - 18, 10, sx, sy, 58);
    grad.addColorStop(0, s.stroke);
    grad.addColorStop(0.55, s.color);
    grad.addColorStop(1, '#091826');
    ctx.beginPath();
    ctx.arc(sx, sy, 54, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = s.stroke;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Charge label or Science View charge redistribution
    if (scienceView && stage === 'done') {
      ctx.font = '700 22px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (s.actualCharge === 'neutral') {
        const shift = prox > 0.2 ? (activeRod === 'neg' ? 18 : -18) : 0;
        ctx.fillStyle = '#ffd27d';
        ctx.fillText('+  +', sx - shift * 0.5, sy - 10);
        ctx.fillStyle = '#38e0f5';
        ctx.fillText('−  −', sx + shift, sy + 14);
      } else {
        ctx.fillStyle = s.actualCharge === 'positive' ? '#ffd27d' : '#38e0f5';
        ctx.fillText(s.actualCharge === 'positive' ? '+ + +' : '− − −', sx, sy);
      }
    } else {
      ctx.font = '700 38px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        stage === 'done'
          ? s.actualCharge === 'positive'
            ? '+'
            : s.actualCharge === 'negative'
            ? '−'
            : '0'
          : '?',
        sx,
        sy + 2
      );
    }

    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#eef7ff';
    ctx.fillText(s.code.toUpperCase(), sx, sy + 78);

    // Draggable Reference Rod
    const isNeg = activeRod === 'neg';
    drawRoundRect(ctx, rodX - 110, rodY - 24, 220, 48, 24);
    ctx.fillStyle = isNeg ? '#103b60' : '#573112';
    ctx.fill();
    ctx.strokeStyle = isNeg ? '#38e0f5' : '#ffb742';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.font = '700 22px "Chakra Petch", sans-serif';
    ctx.fillStyle = isNeg ? '#9ceeff' : '#ffd27d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isNeg ? '−   −   −   −' : '+   +   +   +', rodX, rodY + 1);
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#eef7ff';
    ctx.fillText(isNeg ? 'DRAG NEGATIVE ROD (−) ▶' : 'DRAG POSITIVE ROD (+) ▶', rodX, rodY + 46);

    // Evidence log strip at bottom of canvas
    drawRoundRect(ctx, 130, 444, 860, 56, 12);
    ctx.fillStyle = 'rgba(7, 21, 37, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const nObs = negTested[s.id];
    const pObs = posTested[s.id];
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillStyle = nObs ? '#9ceeff' : '#6e8ba8';
    ctx.fillText(`With (−) Rod: ${nObs ? nObs.toUpperCase() : 'Not tested yet'}`, 350, 478);
    ctx.fillStyle = pObs ? '#ffd27d' : '#6e8ba8';
    ctx.fillText(`With (+) Rod: ${pObs ? pObs.toUpperCase() : 'Not tested yet'}`, 770, 478);

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  selectSphere(activeIdx);
  requestAnimationFrame(frame);
}
