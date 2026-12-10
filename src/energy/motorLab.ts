import { AudioManager } from '../audio';
import { MasteryLevel } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawBattery9V,
  drawKnifeSwitch,
  drawRoundRect,
  drawWireSegment,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
  isReducedMotion,
} from '../ui/workbenchCanvas';
import { QuestionOrderCache } from '../utils/shuffle';

export interface MotorLabState {
  posWireConnected: boolean;
  negWireConnected: boolean;
  switchClosed: boolean;
  voltage: number;
  scienceView: boolean;
  testedOn: boolean;
  testedOff: boolean;
  testedVoltageChange: boolean;
  stage: 'connect' | 'explore' | 'explain' | 'done';
}

export interface MotorLabOptions {
  audio: AudioManager;
  initialState?: Partial<MotorLabState>;
  onStateChange?: (state: MotorLabState) => void;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

const MOTOR_EXPLAIN_CHOICES = [
  {
    id: 'elec_to_mech',
    label:
      'An electric motor transforms ELECTRICAL energy into MECHANICAL (motion) energy using electric current interacting with a magnetic field.',
    correct: true,
  },
  {
    id: 'wind_to_chem',
    label: 'An electric motor transforms mechanical wind energy into stored chemical energy.',
    correct: false,
  },
  {
    id: 'perpetual',
    label: 'An electric motor spins forever without needing an electrical power source.',
    correct: false,
  },
];

export function mountMotorLab(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: MotorLabOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/electromagnetic_workbench.png');
  const init = opts.initialState;
  const orderCache = new QuestionOrderCache();

  let posWireConnected = init?.posWireConnected ?? false;
  let negWireConnected = init?.negWireConnected ?? false;
  let switchClosed = init?.switchClosed ?? false;
  let voltage = init?.voltage ?? 6; // 3 | 6 | 9 | 12
  let scienceView = init?.scienceView ?? false;
  let rotorAngle = 0;
  let rpm = 0;
  let testedOn = init?.testedOn ?? false;
  let testedOff = init?.testedOff ?? false;
  let testedVoltageChange = init?.testedVoltageChange ?? false;
  let stage: MotorLabState['stage'] = init?.stage ?? 'connect';
  let simTime = 0;
  let lastTs = 0;

  // Drag state for hands-on wire connection & voltage slider
  let draggingLead: 'pos' | 'neg' | null = null;
  let dragX = 0;
  let dragY = 0;
  let draggingSlider = false;

  // Key virtual coordinates
  const batX = 185;
  const batY = 205;
  const batPosTerm = { x: 236, y: 205 };
  const swX = 185;
  const swY = 365;
  const swOutTerm = { x: 230, y: 365 };
  const motorPosTerm = { x: 432, y: 222 };
  const motorNegTerm = { x: 432, y: 348 };
  const sliderRect = { x: 88, y: 268, w: 194, h: 26 };

  function emitState(): void {
    opts.onStateChange?.({
      posWireConnected,
      negWireConnected,
      switchClosed,
      voltage,
      scienceView,
      testedOn,
      testedOff,
      testedVoltageChange,
      stage,
    });
  }

  function isCircuitWired(): boolean {
    return posWireConnected && negWireConnected;
  }

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="mt-badge">STEP 1: WIRE MOTOR</span>
          <span id="mt-obj">Drag the red (+) and blue (−) leads from the power supply and switch to the motor terminals!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn bw-sci-toggle" id="mt-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="mt-stage-wrap">
        <canvas class="bw-canvas" id="mt-canvas" role="img" aria-label="Hands-on electric motor testing station with adjustable voltage power supply, knife switch, draggable wires, electric motor, and spinning fan"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-ellis" id="mt-portrait">${portraitImgHtml('ellis', 'Dr. Jordan Ellis')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-ellis" id="mt-speaker">DR. JORDAN ELLIS</div>
          <p class="bw-dialogue-msg" id="mt-msg"></p>
          <div class="bw-choices-row" id="mt-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="mt-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">Hands-On Controls: <strong>Drag Wires</strong> to Motor Posts • <strong>Click Switch</strong> to Open/Close • <strong>Slide Voltage</strong> (3V–12V) • Toggle <strong>Science View</strong></span>
    <button class="sq-btn sq-btn-success" id="mt-finish" type="button" style="display:none;">Continue to Electrical Generators ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#mt-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#mt-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#mt-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#mt-obj') as HTMLElement;
  const sciBtn = bodyEl.querySelector('#mt-sci') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#mt-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#mt-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#mt-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#mt-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#mt-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#mt-finish') as HTMLButtonElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function setDialogue(speaker: 'ellis' | 'nova', text: string): void {
    const isEllis = speaker === 'ellis';
    portraitEl.className = `bw-portrait ${isEllis ? 'speaker-ellis' : 'speaker-nova'}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isEllis ? 'Dr. Jordan Ellis' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isEllis ? 'speaker-ellis' : ''}`;
    speakerEl.textContent = isEllis ? 'DR. JORDAN ELLIS' : 'NOVA';
    msgEl.textContent = text;
  }

  function updateControls(): void {
    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';
  }

  function renderDock(): void {
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';
    updateControls();
    emitState();

    if (stage === 'connect') {
      const wiredCount = (posWireConnected ? 1 : 0) + (negWireConnected ? 1 : 0);
      badgeEl.textContent = `STEP 1: WIRE MOTOR (${wiredCount}/2)`;
      objEl.textContent = 'Drag both leads from the battery (+) and switch (−) to the motor binding posts!';
      setDialogue(
        'ellis',
        'Meet our benchtop electric motor and cooling fan! Drag the red (+) wire from the battery to the motor’s (+) terminal, and drag the return wire from the switch to the motor’s (−) terminal.'
      );
    } else if (stage === 'explore') {
      const doneCount = (testedOn ? 1 : 0) + (testedOff ? 1 : 0) + (testedVoltageChange ? 1 : 0);
      badgeEl.textContent = `MOTOR TESTS: ${doneCount} / 3`;
      const todo: string[] = [];
      if (!testedOn) todo.push('Close the Knife Switch on the bench');
      if (!testedVoltageChange) todo.push('Slide the Voltage Control (3V–12V)');
      if (!testedOff) todo.push('Open the Switch (or disconnect a wire) to watch the fan coast down');
      objEl.textContent = todo.length > 0 ? `Try: ${todo[0]}` : 'All motor tests observed! Ready to explain!';
      setDialogue(
        'ellis',
        todo.length > 0
          ? `Operate the equipment directly! ${todo.join(' • ')}. Turn on Science View to inspect how electric current and magnetic fields drive the motor!`
          : 'Notice how electrical energy drives rotational motion of the fan—and opening the circuit cuts power so the fan slows down! Click "Explain Electric Motors" when ready.'
      );
      if (doneCount >= 3) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sq-btn sq-btn-primary';
        btn.textContent = 'Explain Electric Motors ▸';
        btn.addEventListener('click', () => {
          opts.audio.playSfx('click');
          stage = 'explain';
          renderDock();
        });
        ctaEl.appendChild(btn);
      }
    } else if (stage === 'explain') {
      badgeEl.textContent = 'STEP 3: ENERGY TRANSFORMATION';
      objEl.textContent = 'What energy transformation does an electric motor perform?';
      setDialogue(
        'ellis',
        'Based on what you observed—wiring the motor, adjusting voltage, and opening the circuit—how does an electric motor transform energy?'
      );
      const shuffled = orderCache.getOrder('motor_explain', MOTOR_EXPLAIN_CHOICES, (c) => c.correct);
      shuffled.forEach((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.dataset.choiceId = o.id;
        b.textContent = o.label;
        b.addEventListener('click', () => {
          if (o.correct) {
            opts.audio.playSfx('powerup', 'Electric motor concept mastered!');
            opts.onUnlockJournal(
              ['electric_motor'],
              ['electric_motors_concept'],
              ['disc_energy_motor']
            );
            opts.onSetMastery('electric_motors_concept', 'practiced');
            stage = 'done';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'Look at what happened when you opened the switch or disconnected a wire: the fan coasted to a stop! Electrical energy went IN and spinning mechanical motion came OUT!'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else {
      badgeEl.textContent = '★ ELECTRIC MOTOR MASTERED';
      objEl.textContent = 'ELECTRICAL ENERGY → MECHANICAL ENERGY!';
      setDialogue(
        'ellis',
        'You nailed it! You can keep experimenting with the switch, wires, and voltage slider, or continue to Electrical Generators!'
      );
      finishBtn.style.display = 'inline-flex';
    }
  }

  function setVoltageFromX(vx: number): void {
    const t = clamp((vx - sliderRect.x) / sliderRect.w, 0, 1);
    const steps = [3, 6, 9, 12];
    const idx = Math.round(t * (steps.length - 1));
    const nextV = steps[idx];
    if (nextV !== voltage) {
      voltage = nextV;
      if (isCircuitWired()) {
        testedVoltageChange = true;
      }
      opts.audio.playSfx('click', `Voltage supply set to ${voltage}V`);
      renderDock();
    }
  }

  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    opts.audio.playSfx('click');
    updateControls();
    emitState();
  });

  finishBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onComplete();
  });

  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);

    // 1. Voltage slider on Power Supply
    if (
      pt.x >= sliderRect.x - 14 &&
      pt.x <= sliderRect.x + sliderRect.w + 14 &&
      pt.y >= sliderRect.y - 16 &&
      pt.y <= sliderRect.y + sliderRect.h + 16
    ) {
      draggingSlider = true;
      canvas.setPointerCapture(e.pointerId);
      setVoltageFromX(pt.x);
      return;
    }

    // 2. Click on connected motor terminal to disconnect that wire (hands-on disconnect!)
    if (posWireConnected && Math.hypot(pt.x - motorPosTerm.x, pt.y - motorPosTerm.y) < 28) {
      posWireConnected = false;
      if (testedOn) testedOff = true;
      opts.audio.playSfx('wire', 'Positive wire disconnected — circuit open!');
      renderDock();
      return;
    }
    if (negWireConnected && Math.hypot(pt.x - motorNegTerm.x, pt.y - motorNegTerm.y) < 28) {
      negWireConnected = false;
      if (testedOn) testedOff = true;
      opts.audio.playSfx('wire', 'Return wire disconnected — circuit open!');
      renderDock();
      return;
    }

    // 3. Drag Positive (+) wire from battery terminal
    if (!posWireConnected && Math.hypot(pt.x - batPosTerm.x, pt.y - batPosTerm.y) < 38) {
      draggingLead = 'pos';
      dragX = pt.x;
      dragY = pt.y;
      canvas.classList.add('dragging');
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    // 4. Drag Negative (−) wire from switch output terminal
    if (!negWireConnected && Math.hypot(pt.x - swOutTerm.x, pt.y - swOutTerm.y) < 38) {
      draggingLead = 'neg';
      dragX = pt.x;
      dragY = pt.y;
      canvas.classList.add('dragging');
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    // 5. Direct click on Motor (+) or (−) post also snaps the matching loose lead for easy touch/click accessibility
    if (!posWireConnected && Math.hypot(pt.x - motorPosTerm.x, pt.y - motorPosTerm.y) < 34) {
      posWireConnected = true;
      opts.audio.playSfx('wire', 'Positive (+) lead connected to motor!');
      if (isCircuitWired() && stage === 'connect') stage = 'explore';
      renderDock();
      return;
    }
    if (!negWireConnected && Math.hypot(pt.x - motorNegTerm.x, pt.y - motorNegTerm.y) < 34) {
      negWireConnected = true;
      opts.audio.playSfx('wire', 'Return (−) lead connected to motor!');
      if (isCircuitWired() && stage === 'connect') stage = 'explore';
      renderDock();
      return;
    }

    // 6. Physical Knife Switch toggle at (swX, swY)
    if (Math.hypot(pt.x - swX, pt.y - swY) < 56) {
      switchClosed = !switchClosed;
      if (isCircuitWired()) {
        if (switchClosed) testedOn = true;
        else if (testedOn) testedOff = true;
      }
      opts.audio.playSfx(
        'switch',
        switchClosed
          ? isCircuitWired()
            ? 'Switch closed — motor energized and fan spinning!'
            : 'Switch closed — connect both motor wires to complete the circuit!'
          : 'Switch opened — electrical power cut, fan coasting down'
      );
      renderDock();
      return;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (draggingSlider) {
      setVoltageFromX(pt.x);
      return;
    }
    if (draggingLead) {
      dragX = pt.x;
      dragY = pt.y;
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (draggingSlider) {
      draggingSlider = false;
      return;
    }
    if (!draggingLead) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (draggingLead === 'pos' && Math.hypot(pt.x - motorPosTerm.x, pt.y - motorPosTerm.y) < 62) {
      posWireConnected = true;
      opts.audio.playSfx('wire', 'Positive (+) lead attached to motor!');
      if (isCircuitWired() && stage === 'connect') stage = 'explore';
      if (isCircuitWired() && switchClosed) testedOn = true;
      renderDock();
    } else if (draggingLead === 'neg' && Math.hypot(pt.x - motorNegTerm.x, pt.y - motorNegTerm.y) < 62) {
      negWireConnected = true;
      opts.audio.playSfx('wire', 'Return (−) lead attached to motor!');
      if (isCircuitWired() && stage === 'connect') stage = 'explore';
      if (isCircuitWired() && switchClosed) testedOn = true;
      renderDock();
    }
    draggingLead = null;
    canvas.classList.remove('dragging');
  });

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

    const powered = isCircuitWired() && switchClosed;
    const targetRpm = powered ? voltage * 180 : 0;
    // Gradual coast-down when circuit opens, crisp spin-up when powered
    const accelRate = powered ? 3.8 : 1.5;
    rpm += (targetRpm - rpm) * clamp(dt * accelRate, 0, 1);
    if (rpm < 3 && !powered) rpm = 0;
    rotorAngle += (rpm / 60) * Math.PI * 0.65 * dt * (isReducedMotion() ? 0.2 : 1);

    vp.beginFrame();
    const ctx = vp.ctx;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.28);

    // Top Energy Transformation Banner
    drawRoundRect(ctx, 130, 26, 860, 52, 10);
    ctx.fillStyle = 'rgba(7, 20, 36, 0.93)';
    ctx.fill();
    ctx.strokeStyle = powered ? '#42e89d' : 'rgba(56, 224, 245, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 15px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = powered ? '#38e0f5' : '#9ebbd4';
    ctx.fillText(`⚡ ELECTRICAL ENERGY (${voltage}V)`, 295, 57);
    ctx.fillStyle = powered ? '#ffd27d' : '#6585a3';
    ctx.fillText('━━▶', 485, 57);
    ctx.fillStyle = powered ? '#ffd27d' : '#9ebbd4';
    ctx.fillText('ELECTRIC MOTOR', 590, 57);
    ctx.fillStyle = powered ? '#42e89d' : '#6585a3';
    ctx.fillText('━━▶', 698, 57);
    ctx.fillStyle = rpm > 10 ? '#42e89d' : '#9ebbd4';
    ctx.fillText(`⚙ MECHANICAL ENERGY (${Math.round(rpm)} RPM)`, 860, 57);

    // Left Power Supply Panel + Adjustable Voltage Slider + Knife Switch
    drawRoundRect(ctx, 64, 114, 244, 310, 14);
    ctx.fillStyle = 'rgba(10, 27, 46, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText('VARIABLE DC POWER STATION', 186, 138);

    // Battery unit
    drawBattery9V(ctx, batX, batY, 0, powered, voltage, scienceView);

    // Interactive Voltage Slider (3V, 6V, 9V, 12V)
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.textAlign = 'left';
    ctx.fillText('VOLTAGE INPUT:', sliderRect.x, sliderRect.y - 6);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#38e0f5';
    ctx.fillText(`${voltage} V`, sliderRect.x + sliderRect.w, sliderRect.y - 6);

    drawRoundRect(ctx, sliderRect.x, sliderRect.y + 8, sliderRect.w, 10, 5);
    ctx.fillStyle = '#132d48';
    ctx.fill();
    const frac = (voltage - 3) / 9;
    drawRoundRect(ctx, sliderRect.x, sliderRect.y + 8, Math.max(12, sliderRect.w * frac), 10, 5);
    ctx.fillStyle = '#38e0f5';
    ctx.fill();

    const knobX = sliderRect.x + sliderRect.w * frac;
    ctx.beginPath();
    ctx.arc(knobX, sliderRect.y + 13, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb742';
    ctx.fill();
    ctx.strokeStyle = '#fff6d6';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.font = '700 10px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ebbd4';
    ctx.textAlign = 'center';
    [3, 6, 9, 12].forEach((v, i) => {
      const tx = sliderRect.x + (i / 3) * sliderRect.w;
      ctx.fillText(`${v}V`, tx, sliderRect.y + 36);
    });

    // Fixed internal return wire from Battery (−) to Switch left terminal
    const flowStrength = voltage / 6;
    drawWireSegment(ctx, batX - 50, batY, 78, batY, powered, false, simTime, scienceView, flowStrength);
    drawWireSegment(ctx, 78, batY, 78, swY, powered, false, simTime, scienceView, flowStrength);
    drawWireSegment(ctx, 78, swY, swX - 44, swY, powered, false, simTime, scienceView, flowStrength);

    // Knife Switch (clickable on canvas)
    drawKnifeSwitch(ctx, swX, swY, switchClosed, 0, powered, scienceView);
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = switchClosed ? '#42e89d' : '#ffd27d';
    ctx.textAlign = 'center';
    ctx.fillText(switchClosed ? 'SWITCH: CLOSED (CLICK TO OPEN)' : 'SWITCH: OPEN (CLICK TO CLOSE)', swX, swY + 46);

    // Draggable Positive (+) Lead
    if (posWireConnected) {
      drawWireSegment(ctx, batPosTerm.x, batPosTerm.y, motorPosTerm.x, motorPosTerm.y, powered, false, simTime, scienceView, flowStrength);
    } else {
      const endX = draggingLead === 'pos' ? dragX : batPosTerm.x + 56;
      const endY = draggingLead === 'pos' ? dragY : batPosTerm.y + 12;
      ctx.strokeStyle = '#ff6b7a';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(batPosTerm.x, batPosTerm.y);
      ctx.quadraticCurveTo((batPosTerm.x + endX) / 2, batPosTerm.y - 26, endX, endY);
      ctx.stroke();

      // Pulsing drag handle
      const pulse = 1 + Math.sin(simTime * 5) * 0.14;
      ctx.beginPath();
      ctx.arc(endX, endY, 13 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = '#ff6b7a';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffd27d';
      ctx.textAlign = 'center';
      ctx.fillText('DRAG + LEAD →', endX, endY - 18);
    }

    // Draggable Return (−) Lead
    if (negWireConnected) {
      drawWireSegment(ctx, swOutTerm.x, swOutTerm.y, motorNegTerm.x, motorNegTerm.y, powered, false, simTime, scienceView, flowStrength);
    } else {
      const endX = draggingLead === 'neg' ? dragX : swOutTerm.x + 56;
      const endY = draggingLead === 'neg' ? dragY : swOutTerm.y - 10;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(swOutTerm.x, swOutTerm.y);
      ctx.quadraticCurveTo((swOutTerm.x + endX) / 2, swOutTerm.y + 26, endX, endY);
      ctx.stroke();

      const pulse = 1 + Math.sin(simTime * 5 + 1.5) * 0.14;
      ctx.beginPath();
      ctx.arc(endX, endY, 13 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#9ceeff';
      ctx.textAlign = 'center';
      ctx.fillText('DRAG − LEAD →', endX, endY + 26);
    }

    // =====================================================
    // CENTER-RIGHT: RECOGNIZABLE ELECTRIC MOTOR + FAN RIG
    // =====================================================
    const mx = 565;
    const my = 285;

    // Heavy bench mounting plate under motor & fan
    drawRoundRect(ctx, 415, 396, 560, 26, 6);
    ctx.fillStyle = '#1b3047';
    ctx.fill();
    ctx.strokeStyle = '#4e6f8f';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Motor Binding Posts (+ and −) on left face of motor
    const drawPost = (pt: { x: number; y: number }, label: string, color: string, connected: boolean) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = connected ? color : 'rgba(15, 38, 64, 0.95)';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(label, pt.x, pt.y + 5);
    };
    drawPost(motorPosTerm, '+', '#ff6b7a', posWireConnected);
    drawPost(motorNegTerm, '−', '#38bdf8', negWireConnected);

    // Motor Housing (Cutaway if Science View ON, solid industrial finned housing if OFF)
    drawRoundRect(ctx, mx - 125, my - 102, 250, 204, 20);
    const motorGrad = ctx.createLinearGradient(mx - 125, my - 102, mx - 125, my + 102);
    motorGrad.addColorStop(0, '#1e3c5a');
    motorGrad.addColorStop(0.5, '#0f243b');
    motorGrad.addColorStop(1, '#1a3652');
    ctx.fillStyle = scienceView ? 'rgba(9, 24, 42, 0.95)' : motorGrad;
    ctx.fill();
    ctx.strokeStyle = powered ? '#38e0f5' : '#6a89a8';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (!scienceView) {
      // Industrial cooling fins & nameplate
      ctx.strokeStyle = 'rgba(130, 175, 215, 0.25)';
      ctx.lineWidth = 3;
      for (let fy = my - 72; fy <= my + 72; fy += 18) {
        ctx.beginPath();
        ctx.moveTo(mx - 105, fy);
        ctx.lineTo(mx + 105, fy);
        ctx.stroke();
      }
      drawRoundRect(ctx, mx - 76, my - 34, 152, 68, 8);
      ctx.fillStyle = '#091a2c';
      ctx.fill();
      ctx.strokeStyle = powered ? '#42e89d' : '#ffd27d';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffd27d';
      ctx.textAlign = 'center';
      ctx.fillText('DC ELECTRIC MOTOR', mx, my - 8);
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = powered ? '#42e89d' : '#9ebbd4';
      ctx.fillText(powered ? 'ENERGIZED' : 'UNPOWERED', mx, my + 16);
    } else {
      // SCIENCE VIEW CUTAWAY: Stator N/S Magnets + Magnetic Field + Armature Coil + Torque Arrows
      drawRoundRect(ctx, mx - 110, my - 70, 38, 140, 8);
      ctx.fillStyle = '#d93248';
      ctx.fill();
      ctx.font = '700 22px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText('N', mx - 91, my + 8);

      drawRoundRect(ctx, mx + 72, my - 70, 38, 140, 8);
      ctx.fillStyle = '#1f74c7';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText('S', mx + 91, my + 8);

      // Magnetic field lines N -> S
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 224, 245, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      for (const dy of [-46, 0, 46]) {
        ctx.beginPath();
        ctx.moveTo(mx - 68, my + dy);
        ctx.lineTo(mx + 68, my + dy);
        ctx.stroke();
        // Arrowhead pointing right
        ctx.setLineDash([]);
        ctx.fillStyle = '#38e0f5';
        ctx.beginPath();
        ctx.moveTo(mx + 14, my + dy);
        ctx.lineTo(mx + 4, my + dy - 5);
        ctx.lineTo(mx + 4, my + dy + 5);
        ctx.closePath();
        ctx.fill();
        ctx.setLineDash([6, 4]);
      }
      ctx.setLineDash([]);
      ctx.restore();

      // Spinning Copper Armature Coil inside motor
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(rotorAngle);
      drawRoundRect(ctx, -40, -40, 80, 80, 12);
      ctx.fillStyle = powered ? 'rgba(255, 183, 66, 0.25)' : 'rgba(200, 115, 56, 0.14)';
      ctx.fill();
      ctx.strokeStyle = powered ? '#ffb742' : '#c87338';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();

      // Rotational Force (Torque) indicator when powered
      if (powered) {
        ctx.save();
        ctx.strokeStyle = '#42e89d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(mx, my, 56, -Math.PI * 0.75, -Math.PI * 0.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(mx, my, 56, Math.PI * 0.25, Math.PI * 0.75);
        ctx.stroke();
        ctx.restore();
      }

      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffd27d';
      ctx.textAlign = 'center';
      ctx.fillText('CURRENT × MAGNETIC FIELD → ROTATIONAL FORCE', mx, my - 114);
    }

    // Steel Drive Shaft connecting Motor to Mechanical Fan
    const shaftX1 = mx + 125;
    const fanX = 848;
    const fanY = my;
    ctx.fillStyle = '#9bb8d3';
    ctx.fillRect(shaftX1, fanY - 10, fanX - shaftX1, 20);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.strokeRect(shaftX1, fanY - 10, fanX - shaftX1, 20);
    // Rotating stripe on shaft to show mechanical rotation
    const stripeOffset = ((rotorAngle * 14) % 20 + 20) % 20;
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 3;
    for (let sx = shaftX1 + 10; sx < fanX - 24; sx += 28) {
      ctx.beginPath();
      ctx.moveTo(sx, fanY - 9 + stripeOffset * 0.45);
      ctx.lineTo(sx + 10, fanY - 9 + ((stripeOffset + 8) % 18));
      ctx.stroke();
    }

    // Fan Stand Pedestal
    ctx.fillStyle = '#2d4a68';
    ctx.fillRect(fanX - 16, fanY + 20, 32, 92);
    ctx.strokeStyle = '#5c7e9e';
    ctx.lineWidth = 2;
    ctx.strokeRect(fanX - 16, fanY + 20, 32, 92);

    // Fan Protective Ring Cage
    ctx.beginPath();
    ctx.arc(fanX, fanY, 108, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(9, 25, 42, 0.55)';
    ctx.fill();
    ctx.strokeStyle = rpm > 10 ? '#42e89d' : '#6485a3';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Spinning 4-Blade Mechanical Fan
    ctx.save();
    ctx.translate(fanX, fanY);
    ctx.rotate(rotorAngle);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.ellipse(0, -52, 22, 46, 0.22, 0, Math.PI * 2);
      const bladeGrad = ctx.createLinearGradient(-20, -90, 20, -10);
      bladeGrad.addColorStop(0, rpm > 10 ? '#38e0f5' : '#7a9ab8');
      bladeGrad.addColorStop(1, rpm > 10 ? '#1484a3' : '#4a6682');
      ctx.fillStyle = bladeGrad;
      ctx.fill();
      ctx.strokeStyle = '#e0f7ff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd27d';
    ctx.fill();
    ctx.strokeStyle = '#091826';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Animated Airflow Streaks blowing out to the right when fan spins!
    if (rpm > 20) {
      const windAlpha = clamp(rpm / 1400, 0.2, 0.9);
      ctx.save();
      ctx.strokeStyle = `rgba(156, 238, 255, ${windAlpha})`;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const wy = fanY - 62 + i * 42;
        const speed = 70 + (rpm / 10);
        const phase = ((simTime * speed + i * 47) % 110);
        const wx1 = fanX + 114 + phase * 0.65;
        const wx2 = wx1 + 36 + (rpm / 60);
        ctx.beginPath();
        ctx.moveTo(wx1, wy);
        ctx.quadraticCurveTo((wx1 + wx2) / 2, wy + Math.sin(simTime * 8 + i) * 5, wx2, wy);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText('ELECTRIC MOTOR', mx, my + 124);
    ctx.fillStyle = rpm > 10 ? '#42e89d' : '#9ebbd4';
    ctx.fillText(rpm > 10 ? `MECHANICAL FAN (${Math.round(rpm)} RPM)` : 'MECHANICAL FAN (STOPPED)', fanX, fanY + 132);

    // Subtle status badge on bottom-right
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ebbd4';
    ctx.textAlign = 'right';
    ctx.fillText(
      isCircuitWired()
        ? 'Click motor +/− posts to disconnect • Click switch to toggle'
        : 'Drag red (+) and blue (−) leads to the motor posts',
      1068,
      450
    );

    vp.endFrame();
    requestAnimationFrame(renderFrame);
  }

  renderDock();
  requestAnimationFrame(renderFrame);
}
