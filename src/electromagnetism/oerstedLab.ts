import { AudioManager } from '../audio';
import { QuestionOrderCache } from '../utils/shuffle';
import { drawLabCompass } from '../magnetism/data';
import { MasteryLevel } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawBattery9V,
  drawBindingPost,
  drawKnifeSwitch,
  drawRoundRect,
  drawWireSegment,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
  isReducedMotion,
} from '../ui/workbenchCanvas';

export interface OerstedLabState {
  wireConnected: boolean;
  switchClosed: boolean;
  polarity: 1 | -1;
  scienceView: boolean;
  stage: 'connect' | 'close_switch' | 'predict_reverse' | 'test_reverse' | 'explain' | 'done';
  predictionChoice: string;
  testedForward: boolean;
  testedReverse: boolean;
  compassX: number;
  compassY: number;
}

export interface OerstedLabOptions {
  audio: AudioManager;
  initialState?: Partial<OerstedLabState>;
  onStateChange?: (state: OerstedLabState) => void;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

export function mountOerstedLab(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: OerstedLabOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/electromagnetic_workbench.png');
  const orderCache = new QuestionOrderCache();
  const init = opts.initialState;

  let wireConnected = init?.wireConnected ?? false;
  let switchClosed = init?.switchClosed ?? false;
  let polarity: 1 | -1 = init?.polarity ?? 1; // +1 = forward current, -1 = reversed
  let scienceView = init?.scienceView ?? false;
  let stage: OerstedLabState['stage'] = init?.stage ?? 'connect';
  let predictionChoice = init?.predictionChoice ?? '';
  let testedForward = init?.testedForward ?? false;
  let testedReverse = init?.testedReverse ?? false;
  let compassX = init?.compassX ?? 560;
  let compassY = init?.compassY ?? 245;
  let draggingCompass = false;
  let dragOffX = 0;
  let dragOffY = 0;
  let simTime = 0;
  let lastTs = 0;

  // Dynamic spring-damped compass needle physics responding to B_total = B_earth + B_wire
  let needleAngle = -Math.PI / 2; // pointing North (up)
  let needleVel = 0;

  function emitState(): void {
    opts.onStateChange?.({
      wireConnected,
      switchClosed,
      polarity,
      scienceView,
      stage,
      predictionChoice,
      testedForward,
      testedReverse,
      compassX,
      compassY,
    });
  }

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="oe-badge">STEP 1: COMPLETE CIRCUIT</span>
          <span id="oe-obj">Connect the copper wire over the compass to complete the circuit!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn sq-btn-sm" id="oe-connect" type="button">🔌 Connect Wire</button>
          <button class="sq-btn sq-btn-sm" id="oe-switch" type="button" disabled>⚡ Switch: OPEN</button>
          <button class="sq-btn sq-btn-sm" id="oe-reverse" type="button" disabled>⇄ Reverse Battery (+/−)</button>
          <button class="sq-btn bw-sci-toggle" id="oe-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="oe-stage-wrap">
        <canvas class="bw-canvas" id="oe-canvas" role="img" aria-label="Interactive electromagnetism workbench with battery, switch, copper wire, and movable brass compass"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-patel" id="oe-portrait">${portraitImgHtml('patel', 'Dr. Samira Patel')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-patel" id="oe-speaker">DR. SAMIRA PATEL</div>
          <p class="bw-dialogue-msg" id="oe-msg"></p>
          <div class="bw-choices-row" id="oe-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="oe-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">Drag the <strong>Compass</strong> near/away from the wire • Click <strong>Wire / Switch / Battery</strong> • <strong>Space</strong> Switch • <strong>R</strong> Reverse • <strong>V</strong> Science View</span>
    <button class="sq-btn sq-btn-success" id="oe-finish" type="button" style="display:none;">Continue to Build an Electromagnet ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#oe-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#oe-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#oe-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#oe-obj') as HTMLElement;
  const connectBtn = bodyEl.querySelector('#oe-connect') as HTMLButtonElement;
  const switchBtn = bodyEl.querySelector('#oe-switch') as HTMLButtonElement;
  const reverseBtn = bodyEl.querySelector('#oe-reverse') as HTMLButtonElement;
  const sciBtn = bodyEl.querySelector('#oe-sci') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#oe-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#oe-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#oe-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#oe-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#oe-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#oe-finish') as HTMLButtonElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function setDialogue(speaker: 'patel' | 'nova', text: string): void {
    const isPatel = speaker === 'patel';
    portraitEl.className = `bw-portrait ${isPatel ? 'speaker-patel' : 'speaker-nova'}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isPatel ? 'Dr. Samira Patel' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isPatel ? 'speaker-patel' : ''}`;
    speakerEl.textContent = isPatel ? 'DR. SAMIRA PATEL' : 'NOVA';
    msgEl.textContent = text;
  }

  function currentFlowing(): boolean {
    return wireConnected && switchClosed;
  }

  function updateButtons(): void {
    connectBtn.textContent = wireConnected ? '✓ Wire Connected' : '🔌 Connect Wire';
    connectBtn.disabled = wireConnected;
    switchBtn.disabled = !wireConnected;
    switchBtn.textContent = switchClosed ? '⚡ Switch: CLOSED (ON)' : '⚡ Switch: OPEN (OFF)';
    reverseBtn.disabled = !wireConnected || stage === 'connect' || stage === 'close_switch';
    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';
  }

  function renderDock(): void {
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';
    updateButtons();
    emitState();

    if (stage === 'connect') {
      badgeEl.textContent = 'STEP 1: COMPLETE CIRCUIT';
      objEl.textContent = 'Connect the copper wire across the brass compass terminals.';
      setDialogue(
        'patel',
        'Notice that right now, with no current flowing, our brass compass needle points steadily toward Earth’s geographic North. Click "Connect Wire" (or the open terminals above the compass) to complete the copper wire path!'
      );
    } else if (stage === 'close_switch') {
      badgeEl.textContent = 'STEP 2: CLOSE SWITCH';
      objEl.textContent = 'Close the knife switch and watch the compass needle!';
      setDialogue(
        'patel',
        'Our circuit is wired, but the switch is OPEN—still no current, so the compass hasn’t budged. Now close the knife switch and watch closely what happens to the compass needle!'
      );
    } else if (stage === 'predict_reverse') {
      badgeEl.textContent = 'STEP 3: PREDICT';
      objEl.textContent = 'What will happen to the compass needle if we reverse the battery?';
      setDialogue(
        'nova',
        'WHOA!! The compass needle deflected right away when current flowed through the copper wire! Before we flip the battery polarity, make a scientific prediction: what will happen if we reverse the current direction?'
      );
      const preds = [
        { id: 'opposite', label: 'The compass needle will deflect in the OPPOSITE direction.' },
        { id: 'same', label: 'The compass needle will stay pointing in the exact same direction.' },
        { id: 'zero', label: 'The magnetic field will disappear completely.' },
      ];
      orderCache.getOrder('em_oersted_pred', preds, (p) => p.id === 'opposite').forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = p.label;
        b.addEventListener('click', () => {
          opts.audio.playSfx('click');
          predictionChoice = p.id;
          stage = 'test_reverse';
          renderDock();
        });
        choicesEl.appendChild(b);
      });
    } else if (stage === 'test_reverse') {
      badgeEl.textContent = 'STEP 4: TEST REVERSED CURRENT';
      objEl.textContent = 'Click "Reverse Battery (+/−)" and compare with your prediction!';
      setDialogue(
        'patel',
        'Prediction logged! Now click "Reverse Battery (+/−)" (or press R) while the switch is closed and observe how the compass needle responds to the reversed magnetic field!'
      );
      if (testedReverse) {
        const compareMsg =
          predictionChoice === 'opposite'
            ? 'Your prediction matched the evidence! Reversing the electric current reversed the magnetic field around the wire, swinging the compass needle to the opposite side!'
            : 'Look at the experimental evidence: reversing the electric current flipped the compass needle to the OPPOSITE direction! Changing current direction reverses the magnetic field.';
        setDialogue('patel', compareMsg);
        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'sq-btn sq-btn-primary';
        nextBtn.textContent = 'Explain the Science ▸';
        nextBtn.addEventListener('click', () => {
          opts.audio.playSfx('click');
          stage = 'explain';
          renderDock();
        });
        ctaEl.appendChild(nextBtn);
      }
    } else if (stage === 'explain') {
      badgeEl.textContent = 'STEP 5: CONCLUDE';
      objEl.textContent = 'Use your compass observations to explain the relationship.';
      setDialogue(
        'patel',
        'Try opening and closing the switch or toggling Science View if you’d like. Based on your evidence, what is the relationship between electric current and magnetic fields?'
      );
      const options = [
        {
          label:
            'An electric current flowing through a wire creates a magnetic field; turning current off removes the field, and reversing current reverses the field direction.',
          correct: true,
        },
        {
          label: 'Copper wires are permanently magnetic even when the switch is open and no current flows.',
          correct: false,
        },
        {
          label: 'Electric current only creates heat and never affects magnetic compass needles.',
          correct: false,
        },
      ];
      orderCache.getOrder('em_oersted_explain', options, (o) => o.correct).forEach((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = o.label;
        b.addEventListener('click', () => {
          if (o.correct) {
            opts.audio.playSfx('powerup', 'Electric current and magnetic field relationship verified!');
            opts.onUnlockJournal(
              ['electromagnetism'],
              ['current_magnetic_field'],
              ['disc_em_oersted']
            );
            opts.onSetMastery('current_magnetic_field', 'practiced');
            stage = 'done';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'Check your evidence! When the switch was OPEN, the compass pointed North. Only when current flowed did the needle deflect—and reversing current flipped the deflection!'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else {
      badgeEl.textContent = '★ DISCOVERY LOGGED';
      objEl.textContent = 'Electric current creates a directional magnetic field!';
      setDialogue(
        'patel',
        'Brilliant! You just recreated Hans Christian Ørsted’s famous discovery: electric current and magnetic fields are directly related. Ready to turn this principle into a working electromagnet?'
      );
      finishBtn.style.display = 'inline-flex';
    }
  }

  function doConnect(): void {
    if (wireConnected) return;
    wireConnected = true;
    opts.audio.playSfx('wire', 'Copper wire connected across compass station');
    if (stage === 'connect') stage = 'close_switch';
    renderDock();
  }

  function doToggleSwitch(): void {
    if (!wireConnected) return;
    switchClosed = !switchClosed;
    opts.audio.playSfx('switch', switchClosed ? 'Circuit closed — current flowing!' : 'Circuit opened — current stopped');
    if (switchClosed && polarity === 1 && !testedForward) {
      testedForward = true;
      if (stage === 'close_switch') {
        stage = 'predict_reverse';
      }
    }
    if (switchClosed && polarity === -1 && stage === 'test_reverse') {
      testedReverse = true;
    }
    renderDock();
  }

  function doReverse(): void {
    if (!wireConnected || stage === 'connect' || stage === 'close_switch') return;
    polarity = polarity === 1 ? -1 : 1;
    opts.audio.playSfx('click', polarity === 1 ? 'Battery polarity: Forward (+ → −)' : 'Battery polarity: Reversed (− ← +)');
    if (switchClosed && polarity === -1 && stage === 'test_reverse') {
      testedReverse = true;
    }
    renderDock();
  }

  connectBtn.addEventListener('click', doConnect);
  switchBtn.addEventListener('click', doToggleSwitch);
  reverseBtn.addEventListener('click', doReverse);
  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    opts.audio.playSfx('click');
    updateButtons();
    emitState();
  });
  finishBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onComplete();
  });

  // Canvas hit-testing for direct manipulation & movable compass dragging
  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    // Movable Compass region (priority so dragging compass feels responsive)
    if (Math.hypot(pt.x - compassX, pt.y - compassY) < 68) {
      draggingCompass = true;
      dragOffX = compassX - pt.x;
      dragOffY = compassY - pt.y;
      canvas.classList.add('dragging');
      canvas.setPointerCapture?.(e.pointerId);
      return;
    }
    // Switch region: (560, 420)
    if (Math.hypot(pt.x - 560, pt.y - 420) < 62) {
      doToggleSwitch();
      return;
    }
    // Battery region: (240, 290)
    if (Math.hypot(pt.x - 240, pt.y - 290) < 70) {
      doReverse();
      return;
    }
    // Open wire gap above compass: (560, 175)
    if (!wireConnected && Math.abs(pt.x - 560) < 160 && Math.abs(pt.y - 175) < 55) {
      doConnect();
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!draggingCompass) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    compassX = clamp(pt.x + dragOffX, 345, 775);
    compassY = clamp(pt.y + dragOffY, 200, 355);
  });

  const endDrag = () => {
    if (!draggingCompass) return;
    draggingCompass = false;
    canvas.classList.remove('dragging');
    emitState();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  const onKeyDown = (e: KeyboardEvent) => {
    if (!document.body.contains(canvas)) {
      window.removeEventListener('keydown', onKeyDown);
      return;
    }
    if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') {
      e.preventDefault();
      if (!wireConnected) doConnect();
      else doToggleSwitch();
    } else if (e.key === 'r' || e.key === 'R') {
      doReverse();
    } else if (e.key === 'v' || e.key === 'V') {
      scienceView = !scienceView;
      updateButtons();
      emitState();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const ro = new ResizeObserver(() => vp.resize());
  ro.observe(stageWrap);

  function renderFrame(ts: number): void {
    if (!document.body.contains(canvas)) {
      ro.disconnect();
      return;
    }
    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
    lastTs = ts;
    simTime += isReducedMotion() ? dt * 0.25 : dt;

    // Simulate magnetic field vector at movable compass relative to horizontal wire at y = 175
    // Earth's field points UP (0, -1). Wire current produces horizontal field proportional to 1/distance
    const topY = 175;
    const flowing = currentFlowing();
    const dy = Math.max(36, Math.abs(compassY - topY));
    const dxOutside = compassX < 410 ? 410 - compassX : compassX > 710 ? compassX - 710 : 0;
    const horizFactor = 1 / (1 + (dxOutside / 120) * (dxOutside / 120));
    const fieldStrength = (155 / dy) * horizFactor;
    const bEarthY = -1.0;
    const bWireX = flowing ? polarity * fieldStrength : 0;
    const targetAngle = Math.atan2(bEarthY, bWireX);

    // Spring-damped needle physics
    let diff = targetAngle - needleAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (isReducedMotion()) {
      needleAngle = targetAngle;
      needleVel = 0;
    } else {
      needleVel += diff * 48 * dt;
      needleVel *= Math.exp(-5.5 * dt);
      needleAngle += needleVel * dt;
    }

    vp.beginFrame();
    const ctx = vp.ctx;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.28);

    // Circuit loop layout
    // Left vertical: battery at (240, 290)
    // Top horizontal wire passes over movable compass
    // Right vertical: return wire down to bottom
    // Bottom horizontal: knife switch at (560, 420)
    const active = flowing;
    const dir = polarity;

    // Draw movable compass with subtle interactive ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(compassX, compassY, 72, 0, Math.PI * 2);
    ctx.strokeStyle = draggingCompass ? '#ffd27d' : 'rgba(56, 224, 245, 0.35)';
    ctx.lineWidth = draggingCompass ? 3 : 1.5;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    drawLabCompass(ctx, compassX, compassY, 64, needleAngle);

    // Compass drag label
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = draggingCompass ? '#ffd27d' : '#9ebbd4';
    ctx.textAlign = 'center';
    ctx.fillText('DRAG COMPASS • EARTH NORTH ↑', compassX, compassY + 82);

    // Compass heading readout plate (positioned clearly in top-right outside circuit loop)
    const degFromNorth = Math.round(((needleAngle + Math.PI / 2) * 180) / Math.PI);
    drawRoundRect(ctx, 900, 196, 200, 88, 10);
    ctx.fillStyle = 'rgba(7, 20, 36, 0.92)';
    ctx.fill();
    ctx.strokeStyle = active ? '#38e0f5' : 'rgba(158, 187, 212, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'left';
    ctx.fillText('COMPASS DEFLECTION', 914, 218);
    ctx.font = '700 22px "Chakra Petch", sans-serif';
    ctx.fillStyle = active ? '#ffd27d' : '#9ebbd4';
    const dirLabel = degFromNorth > 5 ? `${degFromNorth}° EAST` : degFromNorth < -5 ? `${Math.abs(degFromNorth)}° WEST` : '0° (NORTH)';
    ctx.fillText(dirLabel, 914, 248);
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ebbd4';
    const proxLabel = dy < 85 ? 'NEAR WIRE (STRONG)' : 'FARTHER (WEAKER)';
    ctx.fillText(active ? proxLabel : 'NO CURRENT', 914, 272);

    // Wire path segments
    const leftX = 240;
    const rightX = 870;
    const botY = 420;

    // Left leads to battery
    drawWireSegment(ctx, leftX, 245, leftX, topY, active, false, simTime * dir, scienceView, active ? 1 : 0);
    drawWireSegment(ctx, leftX, 335, leftX, botY, active, false, simTime * -dir, scienceView, active ? 1 : 0);
    // Top left to terminal
    drawWireSegment(ctx, leftX, topY, 410, topY, active, false, simTime * dir, scienceView, active ? 1 : 0);
    // Top right from terminal
    drawWireSegment(ctx, 710, topY, rightX, topY, active, false, simTime * dir, scienceView, active ? 1 : 0);
    // Right vertical
    drawWireSegment(ctx, rightX, topY, rightX, botY, active, false, simTime * dir, scienceView, active ? 1 : 0);
    // Bottom leads to switch
    drawWireSegment(ctx, rightX, botY, 608, botY, active, false, simTime * dir, scienceView, active ? 1 : 0);
    drawWireSegment(ctx, 512, botY, leftX, botY, active, false, simTime * dir, scienceView, active ? 1 : 0);

    // Top bridge wire directly over the compass
    if (wireConnected) {
      drawWireSegment(ctx, 410, topY, 710, topY, active, false, simTime * dir, scienceView, active ? 1 : 0);
      // Science view: circular magnetic field rings around the top wire!
      if (scienceView && active) {
        ctx.save();
        for (const rx of [465, 560, 655]) {
          ctx.beginPath();
          ctx.ellipse(rx, topY, 16, 42, 0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(56, 224, 245, 0.78)';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          // Arrowhead showing field direction
          const ay = topY + 42;
          ctx.setLineDash([]);
          ctx.fillStyle = '#38e0f5';
          ctx.beginPath();
          if (polarity === 1) {
            ctx.moveTo(rx + 6, ay);
            ctx.lineTo(rx - 4, ay - 5);
            ctx.lineTo(rx - 4, ay + 5);
          } else {
            ctx.moveTo(rx - 6, ay);
            ctx.lineTo(rx + 4, ay - 5);
            ctx.lineTo(rx + 4, ay + 5);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.font = '700 13px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#38e0f5';
        ctx.textAlign = 'center';
        ctx.fillText(
          polarity === 1 ? 'MAGNETIC FIELD AROUND WIRE (→)' : 'REVERSED MAGNETIC FIELD (←)',
          560,
          118
        );
        ctx.restore();
      }
    } else {
      // Dashed prompt to connect wire
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = '#ffb742';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(410, topY);
      ctx.lineTo(710, topY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffd27d';
      ctx.textAlign = 'center';
      ctx.fillText('CLICK TO CONNECT COPPER WIRE OVER COMPASS', 560, 152);
      ctx.restore();
    }

    drawBindingPost(ctx, 410, topY, active, !wireConnected);
    drawBindingPost(ctx, 710, topY, active, !wireConnected);

    // Battery (rotated vertically; polarity flips orientation)
    drawBattery9V(ctx, leftX, 290, polarity === 1 ? -Math.PI / 2 : Math.PI / 2, active, 9, scienceView);
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.textAlign = 'center';
    ctx.fillText(polarity === 1 ? 'CURRENT: FORWARD' : 'CURRENT: REVERSED', leftX, 372);

    // Knife Switch
    drawKnifeSwitch(ctx, 560, botY, switchClosed, 0, active, scienceView);
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = switchClosed ? '#42e89d' : '#ffb742';
    ctx.textAlign = 'center';
    ctx.fillText(switchClosed ? 'SWITCH: CLOSED' : 'SWITCH: OPEN (CLICK)', 560, 464);

    vp.endFrame();
    requestAnimationFrame(renderFrame);
  }

  renderDock();
  requestAnimationFrame(renderFrame);
}
