import { AudioManager } from '../audio';
import { QuestionOrderCache } from '../utils/shuffle';
import { drawBarMagnet } from '../magnetism/data';
import { MasteryLevel } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawBindingPost,
  drawRoundRect,
  drawWireSegment,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
  isReducedMotion,
} from '../ui/workbenchCanvas';

export interface InductionLabState {
  rotorAngle: number;
  scienceView: boolean;
  predictionChoice: string;
  observedSlow: boolean;
  observedFast: boolean;
  observedStopZero: boolean;
  observedReverse: boolean;
  observedAlternating: boolean;
  stage: 'predict' | 'explore' | 'explain' | 'done';
}

export interface InductionLabOptions {
  audio: AudioManager;
  initialState?: Partial<InductionLabState>;
  onStateChange?: (state: InductionLabState) => void;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

export function mountInductionLab(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: InductionLabOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/electromagnetic_workbench.png');
  const orderCache = new QuestionOrderCache();
  const init = opts.initialState;

  let rotorAngle = init?.rotorAngle ?? 0; // radians
  let angularVel = 0; // rad/s (signed: +CW, -CCW)
  let scienceView = init?.scienceView ?? false;
  let predictionChoice = init?.predictionChoice ?? '';
  let observedSlow = init?.observedSlow ?? false;
  let observedFast = init?.observedFast ?? false;
  let observedStopZero = init?.observedStopZero ?? false;
  let observedReverse = init?.observedReverse ?? false;
  let observedAlternating = init?.observedAlternating ?? false;
  let stage: InductionLabState['stage'] = init?.stage ?? 'predict';

  let spunCW = false;
  let spunCCW = false;
  let sawPositive = false;
  let sawNegative = false;
  let hasSpunOnce = observedSlow || observedFast;
  let stopZeroTimer = 0;

  let draggingCrank = false;
  let prevPointerAngle = 0;
  let inducedCurrent = 0; // -100 .. +100 mA
  let displayNeedle = 0;
  let simTime = 0;
  let lastTs = 0;

  // Waveform history for miniature oscilloscope trace on meter
  const waveHistory: number[] = new Array(90).fill(0);
  let waveSampleAcc = 0;

  const keysDown = new Set<string>();

  // Station geometry
  const ROTOR_X = 305;
  const ROTOR_Y = 278;
  const CRANK_R = 104;
  const COIL_X = 568;
  const COIL_Y = 278;
  const METER_X = 895;
  const METER_Y = 266;

  function emitState(): void {
    opts.onStateChange?.({
      rotorAngle,
      scienceView,
      predictionChoice,
      observedSlow,
      observedFast,
      observedStopZero,
      observedReverse,
      observedAlternating,
      stage,
    });
  }

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="ind-badge">STEP 1: PREDICT</span>
          <span id="ind-obj">Predict how rotating a bar magnet next to a wire coil affects the current meter!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn bw-sci-toggle" id="ind-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="ind-stage-wrap">
        <canvas class="bw-canvas" id="ind-canvas" role="img" aria-label="Rotating-magnet electromagnetic induction station with hand crank, bar magnet on rotating wheel, stationary copper wire coil, and sensitive current meter"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-patel" id="ind-portrait">${portraitImgHtml('patel', 'Dr. Samira Patel')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-patel" id="ind-speaker">DR. SAMIRA PATEL</div>
          <p class="bw-dialogue-msg" id="ind-msg"></p>
          <div class="bw-choices-row" id="ind-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="ind-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">Grab &amp; spin the <strong>Hand Crank</strong> slowly, fast, stop, and in reverse • Keyboard: Hold <strong>← / →</strong> (or <strong>A / D</strong>) to turn crank • Hold <strong>Shift</strong> for fast spin • <strong>V</strong> Science View</span>
    <button class="sq-btn sq-btn-success" id="ind-finish" type="button" style="display:none;">Continue to Magnetic Lift Challenge ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#ind-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#ind-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#ind-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#ind-obj') as HTMLElement;
  const sciBtn = bodyEl.querySelector('#ind-sci') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#ind-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#ind-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#ind-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#ind-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#ind-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#ind-finish') as HTMLButtonElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function setDialogue(speaker: 'patel' | 'nova', text: string): void {
    const isPatel = speaker === 'patel';
    portraitEl.className = `bw-portrait ${isPatel ? 'speaker-patel' : 'speaker-nova'}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isPatel ? 'Dr. Samira Patel' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isPatel ? 'speaker-patel' : ''}`;
    speakerEl.textContent = isPatel ? 'DR. SAMIRA PATEL' : 'NOVA';
    msgEl.textContent = text;
  }

  function updateSciBtn(): void {
    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';
  }

  function countObs(): number {
    return (
      (observedSlow ? 1 : 0) +
      (observedFast ? 1 : 0) +
      (observedStopZero ? 1 : 0) +
      (observedReverse ? 1 : 0) +
      (observedAlternating ? 1 : 0)
    );
  }

  function renderDock(): void {
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';
    updateSciBtn();
    emitState();

    const count = countObs();

    if (stage === 'predict') {
      badgeEl.textContent = 'STEP 1: PREDICT';
      objEl.textContent = 'There is NO battery here—predict when electric current will be induced!';
      setDialogue(
        'patel',
        'Examine our experimental induction station: a bar magnet mounted on a hand-cranked rotor right beside a stationary copper wire coil wired directly to a current meter—with NO battery! What do you predict will happen when the magnet is still versus rotating?'
      );
      const preds = [
        {
          id: 'changing_field',
          label: 'Rotating the magnet changes the magnetic field through the coil and induces current; stopping returns current to zero.',
        },
        {
          id: 'always_on',
          label: 'Simply placing a magnet next to the coil produces a steady current forever even when nothing moves.',
        },
        {
          id: 'no_current',
          label: 'Without a battery, a magnet can never induce any electric current in a copper wire coil.',
        },
      ];
      orderCache.getOrder('em_ind_pred', preds, (p) => p.id === 'moving_only').forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = p.label;
        b.addEventListener('click', () => {
          opts.audio.playSfx('click');
          predictionChoice = p.id;
          stage = 'explore';
          renderDock();
        });
        choicesEl.appendChild(b);
      });
    } else if (stage === 'explore') {
      badgeEl.textContent = `OBSERVATIONS: ${count} / 5`;
      const todo: string[] = [];
      if (!observedSlow) todo.push('Turn crank slowly');
      if (!observedFast) todo.push('Turn crank faster');
      if (!observedStopZero) todo.push('Stop crank & watch needle hit 0 mA');
      if (!observedReverse) todo.push('Reverse rotation direction');
      if (!observedAlternating) todo.push('Observe + and − alternating current');

      objEl.textContent =
        todo.length > 0 ? `Next investigation: ${todo[0]}` : 'All 5 induction observations verified!';
      setDialogue(
        'patel',
        todo.length > 0
          ? `Grab the hand crank with your mouse/touchpad (or hold ←/→ arrow keys) and rotate the bar magnet! Test all 5 behaviors: ${todo.join(' • ')}. Try Science View to watch the changing magnetic flux!`
          : 'Fantastic discovery! You observed every key law of electromagnetic induction—including that stopping the magnet drops induced current right back to zero!'
      );
      if (count >= 4) {
        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'sq-btn sq-btn-primary';
        nextBtn.textContent = 'Explain Induction ▸';
        nextBtn.addEventListener('click', () => {
          opts.audio.playSfx('click');
          stage = 'explain';
          renderDock();
        });
        ctaEl.appendChild(nextBtn);
      }
    } else if (stage === 'explain') {
      badgeEl.textContent = 'STEP 3: EXPLAIN INDUCTION';
      objEl.textContent = 'Why did rotating the magnet induce electric current in the stationary coil?';
      setDialogue(
        'patel',
        'Look at your evidence from the current meter and rotating magnet. Which scientific explanation best describes electromagnetic induction?'
      );
      const answers = [
        {
          label:
            'A CHANGING magnetic field through the coil induces electric current; faster rotation induces a larger current, current direction alternates as the poles turn, and stopping rotation returns current to zero.',
          correct: true,
        },
        {
          label: 'The mere presence of a stationary magnet next to a copper coil generates continuous electric current even when rotation stops.',
          correct: false,
        },
        {
          label: 'Rotating the magnet faster reduces the induced current to zero because the coil cannot keep up.',
          correct: false,
        },
      ];
      orderCache.getOrder('em_ind_explain', answers, (a) => a.correct).forEach((a) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = a.label;
        b.addEventListener('click', () => {
          if (a.correct) {
            opts.audio.playSfx('powerup', 'Electromagnetic induction mastered!');
            opts.onUnlockJournal(
              ['electromagnetic_induction'],
              ['electromagnetic_induction_concept'],
              ['disc_em_induction']
            );
            opts.onSetMastery('electromagnetic_induction_concept', 'practiced');
            stage = 'done';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'Check the current meter! When you stopped turning the crank, the needle dropped right back to 0 mA. Only a CHANGING magnetic field through the coil induces electric current!'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else {
      badgeEl.textContent = '★ INDUCTION MASTERED';
      objEl.textContent = 'Changing magnetic fields induce electric current—the core principle of generators!';
      setDialogue(
        'patel',
        'Spot-on! You just built and operated a miniature generator! This exact principle—a rotating magnet creating a changing magnetic field through wire coils—powers real electrical generators. Next, let’s restore our lab’s Magnetic Lifting Crane!'
      );
      finishBtn.style.display = 'inline-flex';
    }
  }

  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    opts.audio.playSfx('click');
    updateSciBtn();
    emitState();
  });

  finishBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onComplete();
  });

  // Direct circular crank rotation via mouse/touchpad
  canvas.addEventListener('pointerdown', (e) => {
    if (stage === 'predict') return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    const dist = Math.hypot(pt.x - ROTOR_X, pt.y - ROTOR_Y);
    if (dist <= CRANK_R + 48) {
      draggingCrank = true;
      prevPointerAngle = Math.atan2(pt.y - ROTOR_Y, pt.x - ROTOR_X);
      canvas.classList.add('dragging');
      canvas.setPointerCapture?.(e.pointerId);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!draggingCrank) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    // Avoid jitter right at center axle
    if (Math.hypot(pt.x - ROTOR_X, pt.y - ROTOR_Y) < 16) return;
    const currAngle = Math.atan2(pt.y - ROTOR_Y, pt.x - ROTOR_X);
    let delta = currAngle - prevPointerAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    prevPointerAngle = currAngle;

    rotorAngle += delta;
    // Estimate instantaneous angular velocity smoothly from pointer motion
    const instVel = clamp(delta / 0.016, -15, 15);
    angularVel = angularVel * 0.45 + instVel * 0.55;
  });

  const endCrankDrag = () => {
    if (!draggingCrank) return;
    draggingCrank = false;
    canvas.classList.remove('dragging');
    emitState();
  };
  canvas.addEventListener('pointerup', endCrankDrag);
  canvas.addEventListener('pointercancel', endCrankDrag);

  // Keyboard-accessible crank turning (Left/Right or A/D, Shift for fast)
  const onKeyDown = (e: KeyboardEvent) => {
    if (!document.body.contains(canvas)) {
      window.removeEventListener('keydown', onKeyDown);
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysDown.add('cw');
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysDown.add('ccw');
    else if (e.key === 'Shift') keysDown.add('shift');
    else if (e.key === 'v' || e.key === 'V') {
      scienceView = !scienceView;
      updateSciBtn();
      emitState();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysDown.delete('cw');
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysDown.delete('ccw');
    else if (e.key === 'Shift') keysDown.delete('shift');
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const ro = new ResizeObserver(() => vp.resize());
  ro.observe(stageWrap);

  function renderFrame(ts: number): void {
    if (!document.body.contains(canvas)) {
      ro.disconnect();
      window.removeEventListener('keyup', onKeyUp);
      return;
    }
    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
    lastTs = ts;
    simTime += isReducedMotion() ? dt * 0.25 : dt;

    // Keyboard crank input
    if (stage !== 'predict') {
      const fast = keysDown.has('shift');
      const targetKeySpeed = fast ? 8.5 : 2.8;
      if (keysDown.has('cw')) {
        angularVel += (targetKeySpeed - angularVel) * clamp(dt * 10, 0, 1);
        rotorAngle += angularVel * dt;
      } else if (keysDown.has('ccw')) {
        angularVel += (-targetKeySpeed - angularVel) * clamp(dt * 10, 0, 1);
        rotorAngle += angularVel * dt;
      } else if (!draggingCrank) {
        // Friction quickly brings rotor to rest so stopping returns induced current to zero
        angularVel *= Math.exp(-7.5 * dt);
        if (Math.abs(angularVel) < 0.08) angularVel = 0;
        rotorAngle += angularVel * dt;
      } else {
        // Gentle decay while pointer is held still
        angularVel *= Math.exp(-5.0 * dt);
        if (Math.abs(angularVel) < 0.05) angularVel = 0;
      }
    }

    // Simplified Faraday's Law for rotating bar magnet beside stationary coil:
    // Magnetic flux through coil: Phi(theta) = cos(theta)
    // Induced EMF / current: I = -d(Phi)/dt = k * omega * sin(theta)
    const flux = Math.cos(rotorAngle);
    const rawCurrent = clamp(angularVel * Math.sin(rotorAngle) * 14.5, -100, 100);
    inducedCurrent = Math.abs(angularVel) < 0.12 ? 0 : rawCurrent;

    // Spring-damped galvanometer needle
    const needleRate = isReducedMotion() ? 1 : clamp(dt * 14, 0, 1);
    displayNeedle += (inducedCurrent - displayNeedle) * needleRate;
    if (Math.abs(displayNeedle) < 0.5 && inducedCurrent === 0) displayNeedle = 0;

    // Sample oscilloscope waveform history
    waveSampleAcc += dt;
    if (waveSampleAcc >= 0.025) {
      waveSampleAcc = 0;
      waveHistory.push(displayNeedle);
      if (waveHistory.length > 90) waveHistory.shift();
    }

    // Track required student observations during exploration
    if (stage === 'explore') {
      let changed = false;
      const absW = Math.abs(angularVel);
      if (absW > 0.9 && absW < 4.5 && Math.abs(displayNeedle) > 8) {
        hasSpunOnce = true;
        if (!observedSlow) {
          observedSlow = true;
          changed = true;
        }
      }
      if (absW >= 5.0 && Math.abs(displayNeedle) > 48) {
        hasSpunOnce = true;
        if (!observedFast) {
          observedFast = true;
          changed = true;
        }
      }
      if (angularVel > 1.2) spunCW = true;
      if (angularVel < -1.2) spunCCW = true;
      if (spunCW && spunCCW && !observedReverse) {
        observedReverse = true;
        changed = true;
      }
      if (displayNeedle > 16) sawPositive = true;
      if (displayNeedle < -16) sawNegative = true;
      if (sawPositive && sawNegative && !observedAlternating) {
        observedAlternating = true;
        changed = true;
      }
      if (hasSpunOnce && absW < 0.15 && Math.abs(displayNeedle) < 1.5) {
        stopZeroTimer += dt;
        if (stopZeroTimer > 0.55 && !observedStopZero) {
          observedStopZero = true;
          changed = true;
        }
      } else {
        stopZeroTimer = 0;
      }
      if (changed) {
        opts.audio.playSfx('blip');
        renderDock();
      }
    }

    vp.beginFrame();
    const ctx = vp.ctx;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.27);

    // Observation checklist pills across top
    const pills = [
      { label: 'Slow Spin', ok: observedSlow },
      { label: 'Fast Spin', ok: observedFast },
      { label: 'Stop (0 mA)', ok: observedStopZero },
      { label: 'Reverse Spin', ok: observedReverse },
      { label: 'Alternating +/−', ok: observedAlternating },
    ];
    pills.forEach((p, idx) => {
      const px = 44 + idx * 208;
      drawRoundRect(ctx, px, 26, 196, 30, 7);
      ctx.fillStyle = p.ok ? 'rgba(22, 122, 86, 0.52)' : 'rgba(10, 27, 46, 0.88)';
      ctx.fill();
      ctx.strokeStyle = p.ok ? '#42e89d' : 'rgba(56, 224, 245, 0.36)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = p.ok ? '#42e89d' : '#9ebbd4';
      ctx.textAlign = 'center';
      ctx.fillText(`${p.ok ? '✓' : '○'} ${p.label}`, px + 98, 45);
    });

    // Workbench heavy cast-iron baseplate for rotor + coil
    drawRoundRect(ctx, 130, 398, 530, 36, 8);
    ctx.fillStyle = '#15293e';
    ctx.fill();
    ctx.strokeStyle = '#476a8c';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Rotor bearing pedestal
    drawRoundRect(ctx, ROTOR_X - 24, ROTOR_Y + 60, 48, 66, 6);
    ctx.fillStyle = '#243c54';
    ctx.fill();
    ctx.strokeStyle = '#6585a3';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Science View: Simplified changing magnetic flux lines sweeping from rotating magnet through stationary coil
    if (scienceView) {
      ctx.save();
      const fluxStrength = Math.abs(flux);
      const fluxDir = flux >= 0 ? 1 : -1;
      // Draw field loops around the rotating magnet
      ctx.translate(ROTOR_X, ROTOR_Y);
      ctx.rotate(rotorAngle);
      for (const ry of [48, 86, 124]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, 122, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(56, 224, 245, ${0.26 + Math.min(0.45, Math.abs(angularVel) * 0.06)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();

      // Flux indicator arrows inside stationary coil
      ctx.save();
      const arrowCol = fluxDir > 0 ? '#38e0f5' : '#ff7b88';
      ctx.strokeStyle = arrowCol;
      ctx.fillStyle = arrowCol;
      ctx.globalAlpha = 0.25 + fluxStrength * 0.75;
      ctx.lineWidth = 2.4;
      for (const oy of [-32, 0, 32]) {
        const y = COIL_Y + oy;
        ctx.beginPath();
        ctx.moveTo(COIL_X - 54, y);
        ctx.lineTo(COIL_X + 54, y);
        ctx.stroke();
        const tipX = fluxDir > 0 ? COIL_X + 54 : COIL_X - 54;
        ctx.beginPath();
        ctx.moveTo(tipX, y);
        ctx.lineTo(tipX - fluxDir * 9, y - 5);
        ctx.lineTo(tipX - fluxDir * 9, y + 5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#38e0f5';
      ctx.textAlign = 'center';
      ctx.fillText(
        Math.abs(angularVel) > 0.2 ? 'CHANGING MAGNETIC FLUX → INDUCES CURRENT!' : 'STEADY FLUX (NOT CHANGING) → 0 mA',
        440,
        92
      );
      ctx.restore();
    }

    // Rotating Spoked Brass/Steel Flywheel behind Bar Magnet
    ctx.save();
    ctx.translate(ROTOR_X, ROTOR_Y);
    // Subtle circular drag hint ring
    ctx.beginPath();
    ctx.arc(0, 0, CRANK_R + 14, 0, Math.PI * 2);
    ctx.strokeStyle = draggingCrank ? '#ffd27d' : 'rgba(56, 224, 245, 0.35)';
    ctx.lineWidth = draggingCrank ? 2.8 : 1.6;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.rotate(rotorAngle);
    // Outer metal rim
    ctx.beginPath();
    ctx.arc(0, 0, 96, 0, Math.PI * 2);
    ctx.strokeStyle = '#5c7c99';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = '#b4cde3';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Spokes
    ctx.strokeStyle = '#3f5a75';
    ctx.lineWidth = 5;
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -92, Math.sin(a) * -92);
      ctx.lineTo(Math.cos(a) * 92, Math.sin(a) * 92);
      ctx.stroke();
    }
    ctx.restore();

    // Traditional Bar Magnet (N / S) clamped on rotating wheel
    drawBarMagnet(ctx, {
      x: ROTOR_X,
      y: ROTOR_Y,
      angle: rotorAngle,
      halfLen: 80,
      halfThick: 24,
    });

    // Hand-Operated Crank Arm & Wooden/Bakelite Grip Handle
    const handleAngle = rotorAngle + Math.PI / 2;
    const hx = ROTOR_X + Math.cos(handleAngle) * CRANK_R;
    const hy = ROTOR_Y + Math.sin(handleAngle) * CRANK_R;

    ctx.save();
    // Crank arm
    ctx.beginPath();
    ctx.moveTo(ROTOR_X, ROTOR_Y);
    ctx.lineTo(hx, hy);
    ctx.strokeStyle = '#9bb5cc';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = '#e0effc';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Center brass axle cap
    ctx.beginPath();
    ctx.arc(ROTOR_X, ROTOR_Y, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#d4a13e';
    ctx.fill();
    ctx.strokeStyle = '#fff0b3';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Ergonomic crank grip knob
    ctx.beginPath();
    ctx.arc(hx, hy, 18, 0, Math.PI * 2);
    const knobG = ctx.createRadialGradient(hx - 4, hy - 4, 3, hx, hy, 18);
    knobG.addColorStop(0, '#ffd88a');
    knobG.addColorStop(0.55, '#d97a26');
    knobG.addColorStop(1, '#7a380c');
    ctx.fillStyle = knobG;
    ctx.fill();
    ctx.strokeStyle = draggingCrank ? '#ffffff' : '#ffe6a3';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = draggingCrank ? '#ffd27d' : '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText('GRAB & TURN HAND CRANK', ROTOR_X, 456);

    // Stationary Copper Wire Coil Stand (Center)
    drawRoundRect(ctx, COIL_X - 58, COIL_Y + 62, 116, 60, 6);
    ctx.fillStyle = '#1f374f';
    ctx.fill();
    ctx.strokeStyle = '#587996';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Coil core bobbin
    drawRoundRect(ctx, COIL_X - 66, COIL_Y - 64, 132, 128, 12);
    ctx.fillStyle = '#0f2238';
    ctx.fill();
    ctx.strokeStyle = '#b8682c';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Multi-layer stationary copper wire windings
    const active = Math.abs(displayNeedle) > 3;
    for (let i = 0; i < 12; i++) {
      const lx = COIL_X - 54 + i * 9.8;
      ctx.beginPath();
      ctx.moveTo(lx, COIL_Y - 60);
      ctx.lineTo(lx + 4, COIL_Y + 60);
      ctx.strokeStyle = active ? '#ffbe73' : '#cf7638';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = active ? '#fff0c7' : '#eb9f65';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    drawBindingPost(ctx, COIL_X + 66, COIL_Y - 34, active, false);
    drawBindingPost(ctx, COIL_X + 66, COIL_Y + 34, active, false);

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.textAlign = 'center';
    ctx.fillText('STATIONARY COPPER COIL', COIL_X, 456);
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ebbd4';
    ctx.fillText('(NO BATTERY IN CIRCUIT)', COIL_X, 474);

    // Wires from Stationary Coil directly to Sensitive Current Meter
    const flowSign = Math.sign(displayNeedle);
    const strength = clamp(Math.abs(displayNeedle) / 55, 0, 1.5);
    drawWireSegment(ctx, COIL_X + 66, COIL_Y - 34, METER_X - 122, COIL_Y - 34, active, false, simTime * flowSign, scienceView, strength);
    drawWireSegment(ctx, COIL_X + 66, COIL_Y + 34, METER_X - 122, COIL_Y + 34, active, false, simTime * -flowSign, scienceView, strength);

    // Sensitive Center-Zero Current Meter (Galvanometer + Live Waveform)
    drawRoundRect(ctx, METER_X - 122, METER_Y - 140, 244, 294, 16);
    ctx.fillStyle = '#0b1e33';
    ctx.fill();
    ctx.strokeStyle = active ? '#42e89d' : 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText('SENSITIVE CURRENT METER', METER_X, METER_Y - 114);

    // Analog dial face
    ctx.beginPath();
    ctx.arc(METER_X, METER_Y - 10, 76, Math.PI * 1.15, Math.PI * 1.85);
    ctx.strokeStyle = 'rgba(158, 187, 212, 0.35)';
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ff7b88';
    ctx.fillText('−', METER_X - 68, METER_Y - 52);
    ctx.fillStyle = '#eef7ff';
    ctx.fillText('0', METER_X, METER_Y - 92);
    ctx.fillStyle = '#42e89d';
    ctx.fillText('+', METER_X + 68, METER_Y - 52);

    // Needle
    const nAng = Math.PI * 1.5 + (displayNeedle / 100) * (Math.PI * 0.35);
    ctx.beginPath();
    ctx.moveTo(METER_X, METER_Y - 10);
    ctx.lineTo(METER_X + Math.cos(nAng) * 70, METER_Y - 10 + Math.sin(nAng) * 70);
    ctx.strokeStyle = active ? '#ffd27d' : '#9ebbd4';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(METER_X, METER_Y - 10, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#eef7ff';
    ctx.fill();

    // Digital readout
    const mA = Math.round(displayNeedle);
    ctx.font = '700 22px "Chakra Petch", sans-serif';
    ctx.fillStyle = mA === 0 ? '#9ebbd4' : mA > 0 ? '#42e89d' : '#ff9aa4';
    ctx.fillText(`${mA > 0 ? '+' : ''}${mA} mA`, METER_X, METER_Y + 34);

    // Live AC Waveform trace box inside meter
    const wx = METER_X - 100;
    const wy = METER_Y + 52;
    const ww = 200;
    const wh = 70;
    drawRoundRect(ctx, wx, wy, ww, wh, 8);
    ctx.fillStyle = '#06111e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Zero baseline
    ctx.beginPath();
    ctx.moveTo(wx + 6, wy + wh * 0.5);
    ctx.lineTo(wx + ww - 6, wy + wh * 0.5);
    ctx.strokeStyle = 'rgba(158, 187, 212, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Waveform polyline
    ctx.beginPath();
    for (let i = 0; i < waveHistory.length; i++) {
      const px = wx + 6 + (i / (waveHistory.length - 1)) * (ww - 12);
      const py = wy + wh * 0.5 - (waveHistory[i] / 100) * (wh * 0.42);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = active ? '#38e0f5' : '#587996';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ebbd4';
    ctx.fillText(
      mA === 0 ? 'MAGNET STOPPED = 0 mA' : `SPEED: ${Math.abs(angularVel).toFixed(1)} rad/s`,
      METER_X,
      METER_Y + 140
    );

    vp.endFrame();
    requestAnimationFrame(renderFrame);
  }

  renderDock();
  requestAnimationFrame(renderFrame);
}
