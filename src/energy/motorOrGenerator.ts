import { AudioManager } from '../audio';
import { MasteryLevel } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawAnalogAmmeter,
  drawBattery9V,
  drawKnifeSwitch,
  drawLightBulb,
  drawRoundRect,
  drawWireSegment,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
  isReducedMotion,
} from '../ui/workbenchCanvas';
import { QuestionOrderCache } from '../utils/shuffle';

export interface MotorOrGeneratorState {
  currentIdx: number;
  solvedIds: string[];
  phase: 'machines' | 'apply' | 'done';
  // Active machine hands-on controls
  fanSwitchClosed: boolean;
  waterFlow: number; // 0..100
  windSpeed: number; // 0..100
  blenderLevel: number; // 0 | 1 | 2
  testedIds: string[];
}

export interface MotorOrGeneratorOptions {
  audio: AudioManager;
  initialState?: Partial<MotorOrGeneratorState>;
  onStateChange?: (state: MotorOrGeneratorState) => void;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

interface MachineDemo {
  id: 'battery_fan' | 'hydro_gen' | 'wind_gen' | 'blender_motor';
  label: string;
  shortLabel: string;
  correctType: 'motor' | 'generator';
  operatePrompt: string;
  transformChain: string;
  explanationHint: string;
}

const MACHINE_DEMOS: MachineDemo[] = [
  {
    id: 'battery_fan',
    label: 'Example A: Battery-Powered Electric Fan',
    shortLabel: 'A. Battery Fan',
    correctType: 'motor',
    operatePrompt: 'Click the Knife Switch on the bench to close the battery circuit and watch what happens!',
    transformChain: 'Battery provides electrical energy → Motor converts electrical energy → Fan blades move',
    explanationHint: 'Electrical energy from the battery went IN through wires, and spinning fan motion came OUT!',
  },
  {
    id: 'hydro_gen',
    label: 'Example B: Hydroelectric Dam Generator',
    shortLabel: 'B. Hydro Dam',
    correctType: 'generator',
    operatePrompt: 'Drag the Sluice Gate handle up/down to release moving water onto the turbine blades!',
    transformChain: 'MOVING WATER → MECHANICAL ENERGY → ELECTRICAL ENERGY → LIGHT',
    explanationHint: 'Moving water spun the turbine blades (mechanical energy IN), and the generator produced electricity to light the bulb (electrical energy OUT)!',
  },
  {
    id: 'wind_gen',
    label: 'Example C: Wind Turbine Generator',
    shortLabel: 'C. Wind Turbine',
    correctType: 'generator',
    operatePrompt: 'Drag the Wind Speed slider on the control panel to blow moving air across the turbine blades!',
    transformChain: 'MOVING WIND → MECHANICAL ENERGY → ELECTRICAL ENERGY → LIGHT',
    explanationHint: 'Moving wind provided mechanical rotation to spin the turbine shaft, inducing electrical energy to power the outpost lights!',
  },
  {
    id: 'blender_motor',
    label: 'Example D: Countertop Electric Blender',
    shortLabel: 'D. Electric Blender',
    correctType: 'motor',
    operatePrompt: 'Click the Power Dial on the blender base (LOW / HIGH) to send wall-outlet electricity to the base unit!',
    transformChain: 'ELECTRICAL ENERGY (Outlet) → ELECTRIC MOTOR → SPINNING BLADES (Mechanical)',
    explanationHint: 'Electricity from the wall outlet went IN through the cord, and rapidly spinning mixing blades came OUT!',
  },
];

const CLASSIFY_CHOICES = [
  {
    id: 'motor',
    type: 'motor' as const,
    label: 'Electric Motor — Transforms Electrical Energy → Mechanical Energy',
  },
  {
    id: 'generator',
    type: 'generator' as const,
    label: 'Electrical Generator — Transforms Mechanical Energy → Electrical Energy',
  },
];

const ENGINEERING_APP_CHOICES = [
  {
    id: 'hydro_generator_correct',
    label:
      'Install a Hydroelectric Generator in the river: moving water provides mechanical energy to spin the turbine and induce electrical energy for the station.',
    correct: true,
  },
  {
    id: 'electric_motor_wrong',
    label:
      'Place a battery-powered electric motor in the river: motors create electricity out of nothing without needing motion.',
    correct: false,
  },
  {
    id: 'stationary_magnet_wrong',
    label:
      'Mount a stationary magnet next to the river without a turbine: water flowing past a still wire creates electricity by itself.',
    correct: false,
  },
];

export function mountMotorOrGeneratorLab(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: MotorOrGeneratorOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/electromagnetic_workbench.png');
  const init = opts.initialState;
  const orderCache = new QuestionOrderCache();

  let currentIdx = init?.currentIdx ?? 0;
  const solved = new Set<string>(init?.solvedIds ?? []);
  const tested = new Set<string>(init?.testedIds ?? []);
  let phase: MotorOrGeneratorState['phase'] = init?.phase ?? 'machines';

  // Hands-on machine states
  let fanSwitchClosed = init?.fanSwitchClosed ?? false;
  let fanRpm = 0;
  let fanAngle = 0;

  let waterFlow = init?.waterFlow ?? 0; // 0..100
  let hydroRpm = 0;
  let hydroAngle = 0;
  let draggingGate = false;

  let windSpeed = init?.windSpeed ?? 0; // 0..100
  let windRpm = 0;
  let windAngle = 0;
  let draggingWindSlider = false;

  let blenderLevel = init?.blenderLevel ?? 0; // 0 | 1 | 2
  let blenderRpm = 0;
  let blenderAngle = 0;

  let simTime = 0;
  let lastTs = 0;

  // Interactive control coordinates per machine
  const fanSwitchPos = { x: 245, y: 356 };
  const gateTrack = { x: 258, yTop: 172, yBot: 302 };
  const windSlider = { x: 86, y: 368, w: 224, h: 24 };
  const blenderDial = { x: 520, y: 365, r: 34 };

  function emitState(): void {
    opts.onStateChange?.({
      currentIdx,
      solvedIds: Array.from(solved),
      phase,
      fanSwitchClosed,
      waterFlow,
      windSpeed,
      blenderLevel,
      testedIds: Array.from(tested),
    });
  }

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="mg-badge">MACHINE 1 / 4</span>
          <span id="mg-obj">Operate the machine directly on the bench to observe its energy input and output!</span>
        </div>
        <div class="bw-top-actions" id="mg-tabs" style="display:flex; gap:6px; flex-wrap:wrap;"></div>
      </div>

      <div class="bw-stage-wrap" id="mg-stage-wrap">
        <canvas class="bw-canvas" id="mg-canvas" role="img" aria-label="Interactive real-world energy machine demonstrations comparing battery electric fan, hydroelectric dam generator, wind turbine generator, and electric blender"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-ellis" id="mg-portrait">${portraitImgHtml('ellis', 'Dr. Jordan Ellis')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-ellis" id="mg-speaker">DR. JORDAN ELLIS</div>
          <p class="bw-dialogue-msg" id="mg-msg"></p>
          <div class="bw-choices-row" id="mg-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="mg-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">Operate each real-world machine hands-on, trace its <strong>Energy Input → Output</strong>, then apply what you discovered!</span>
    <button class="sq-btn sq-btn-success" id="mg-finish" type="button" style="display:none;">Continue to Power Station Challenge ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#mg-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#mg-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#mg-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#mg-obj') as HTMLElement;
  const tabsEl = bodyEl.querySelector('#mg-tabs') as HTMLElement;
  const portraitEl = bodyEl.querySelector('#mg-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#mg-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#mg-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#mg-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#mg-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#mg-finish') as HTMLButtonElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function setDialogue(speaker: 'ellis' | 'nova', text: string): void {
    const isEllis = speaker === 'ellis';
    portraitEl.className = `bw-portrait ${isEllis ? 'speaker-ellis' : 'speaker-nova'}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isEllis ? 'Dr. Jordan Ellis' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isEllis ? 'speaker-ellis' : ''}`;
    speakerEl.textContent = isEllis ? 'DR. JORDAN ELLIS' : 'NOVA';
    msgEl.textContent = text;
  }

  function renderTabs(): void {
    tabsEl.innerHTML = MACHINE_DEMOS.map((m, idx) => {
      const done = solved.has(m.id);
      const active = phase === 'machines' && idx === currentIdx;
      return `<button type="button" class="sq-btn sq-btn-sm" data-mgtab="${idx}"
        style="padding:5px 10px; font-size:12px; border-color:${done ? '#42e89d' : active ? '#ffd27d' : 'rgba(56,224,245,0.35)'};
               background:${done ? 'rgba(22,122,86,0.45)' : active ? 'rgba(224,141,31,0.28)' : 'rgba(10,28,48,0.88)'};">
        ${done ? '✓ ' : ''}${m.shortLabel}
      </button>`;
    }).join('');

    tabsEl.querySelectorAll<HTMLButtonElement>('[data-mgtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (phase === 'done') return;
        currentIdx = Number(btn.dataset.mgtab);
        phase = 'machines';
        opts.audio.playSfx('click');
        renderDock();
      });
    });
  }

  function renderDock(): void {
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';
    renderTabs();
    emitState();

    if (phase === 'done') {
      badgeEl.textContent = '★ MOTOR VS. GENERATOR MASTERED';
      objEl.textContent = 'All 4 machines investigated & engineering design justified!';
      setDialogue(
        'ellis',
        'Outstanding engineering work! You operated four distinct energy machines, traced each transformation, and selected the right technology for an off-grid weather station. Ready for the Main Power Station Challenge?'
      );
      finishBtn.style.display = 'inline-flex';
      return;
    }

    if (phase === 'apply') {
      badgeEl.textContent = 'ENGINEERING APPLICATION';
      objEl.textContent = 'Choose the right device for the mountain weather station and explain WHY!';
      setDialogue(
        'ellis',
        'New engineering challenge: A remote mountain weather station sits beside a fast-flowing river and needs continuous electrical power for its radio and cooling fan. Which device should engineers install in the river, and why?'
      );
      const shuffled = orderCache.getOrder(
        'mg_engineering_app',
        ENGINEERING_APP_CHOICES,
        (c) => c.correct
      );
      shuffled.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.dataset.choiceId = c.id;
        b.textContent = c.label;
        b.addEventListener('click', () => {
          if (c.correct) {
            opts.audio.playSfx('powerup', 'Engineering application solved!');
            opts.onUnlockJournal(
              ['turbine', 'energy_machine_transform'],
              ['motors_vs_generators'],
              ['disc_energy_classify']
            );
            opts.onSetMastery('motors_vs_generators', 'practiced');
            phase = 'done';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'Think back to Example B (the Hydroelectric Dam)! Moving river water supplies MECHANICAL energy—which machine converts mechanical energy into ELECTRICAL energy?'
            );
          }
        });
        choicesEl.appendChild(b);
      });
      return;
    }

    // Machine investigation phase
    const m = MACHINE_DEMOS[currentIdx];
    const isTested = tested.has(m.id);
    const isSolved = solved.has(m.id);
    badgeEl.textContent = `${m.shortLabel.toUpperCase()} (${solved.size}/4)`;

    if (isSolved) {
      objEl.textContent = `✓ ${m.label} classified! ${solved.size < 4 ? 'Select the next machine tab or click Continue.' : 'Ready for the Engineering Challenge!'}`;
      setDialogue('ellis', `Spot on! ${m.explanationHint}`);
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'sq-btn sq-btn-primary';
      const nextUnsolved = MACHINE_DEMOS.findIndex((x) => !solved.has(x.id));
      nextBtn.textContent =
        nextUnsolved >= 0 ? `Next: ${MACHINE_DEMOS[nextUnsolved].shortLabel} ▸` : 'Engineering Challenge ▸';
      nextBtn.addEventListener('click', () => {
        opts.audio.playSfx('click');
        if (nextUnsolved >= 0) {
          currentIdx = nextUnsolved;
        } else {
          phase = 'apply';
        }
        renderDock();
      });
      ctaEl.appendChild(nextBtn);
    } else if (!isTested) {
      objEl.textContent = m.operatePrompt;
      setDialogue(
        'ellis',
        `Investigate ${m.label}! ${m.operatePrompt} Watch carefully where the energy comes from and what energy is produced.`
      );
    } else {
      objEl.textContent = `Observed! Based on the energy flow, is ${m.label} a Motor or a Generator?`;
      setDialogue(
        'ellis',
        `You operated ${m.label} and observed: ${m.transformChain}. Is this machine an Electric Motor or an Electrical Generator?`
      );
      const shuffled = orderCache.getOrder(
        `classify_${m.id}`,
        CLASSIFY_CHOICES,
        (c) => c.type === m.correctType
      );
      shuffled.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.dataset.choiceId = c.id;
        b.textContent = c.label;
        b.addEventListener('click', () => {
          if (c.type === m.correctType) {
            opts.audio.playSfx('powerup', `${m.label} correctly classified!`);
            solved.add(m.id);
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue('nova', `Look closely at the energy arrows on screen! ${m.explanationHint}`);
          }
        });
        choicesEl.appendChild(b);
      });
    }
  }

  finishBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onComplete();
  });

  function setWaterFlowFromY(vy: number): void {
    // Dragging handle UP opens the sluice gate (0% at bottom, 100% at top)
    const frac = clamp((gateTrack.yBot - vy) / (gateTrack.yBot - gateTrack.yTop), 0, 1);
    const nextFlow = Math.round(frac * 100);
    if (Math.abs(nextFlow - waterFlow) >= 1) {
      waterFlow = nextFlow;
      if (waterFlow >= 25 && !tested.has('hydro_gen')) {
        tested.add('hydro_gen');
        opts.audio.playSfx('hum', 'Water rushing through sluice gate — turbine spinning!');
        renderDock();
      }
      emitState();
    }
  }

  function setWindFromX(vx: number): void {
    const frac = clamp((vx - windSlider.x) / windSlider.w, 0, 1);
    const nextWind = Math.round(frac * 100);
    if (Math.abs(nextWind - windSpeed) >= 1) {
      windSpeed = nextWind;
      if (windSpeed >= 25 && !tested.has('wind_gen')) {
        tested.add('wind_gen');
        opts.audio.playSfx('hum', 'Wind pushing turbine blades — electricity generated!');
        renderDock();
      }
      emitState();
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (phase !== 'machines') return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    const m = MACHINE_DEMOS[currentIdx];

    if (m.id === 'battery_fan') {
      if (Math.hypot(pt.x - fanSwitchPos.x, pt.y - fanSwitchPos.y) < 62) {
        fanSwitchClosed = !fanSwitchClosed;
        opts.audio.playSfx('switch', fanSwitchClosed ? 'Battery circuit closed — fan spinning!' : 'Circuit opened — fan slowing');
        if (fanSwitchClosed && !tested.has('battery_fan')) {
          tested.add('battery_fan');
        }
        renderDock();
      }
    } else if (m.id === 'hydro_gen') {
      if (Math.abs(pt.x - gateTrack.x) < 64 && pt.y >= gateTrack.yTop - 36 && pt.y <= gateTrack.yBot + 36) {
        draggingGate = true;
        canvas.classList.add('dragging');
        canvas.setPointerCapture(e.pointerId);
        setWaterFlowFromY(pt.y);
      }
    } else if (m.id === 'wind_gen') {
      if (
        pt.x >= windSlider.x - 18 &&
        pt.x <= windSlider.x + windSlider.w + 18 &&
        pt.y >= windSlider.y - 24 &&
        pt.y <= windSlider.y + windSlider.h + 24
      ) {
        draggingWindSlider = true;
        canvas.classList.add('dragging');
        canvas.setPointerCapture(e.pointerId);
        setWindFromX(pt.x);
      }
    } else if (m.id === 'blender_motor') {
      if (Math.hypot(pt.x - blenderDial.x, pt.y - blenderDial.y) < 58) {
        blenderLevel = (blenderLevel + 1) % 3;
        opts.audio.playSfx(
          blenderLevel > 0 ? 'hum' : 'switch',
          blenderLevel === 0 ? 'Blender turned OFF' : blenderLevel === 1 ? 'Blender set to LOW' : 'Blender set to HIGH'
        );
        if (blenderLevel > 0 && !tested.has('blender_motor')) {
          tested.add('blender_motor');
        }
        renderDock();
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (draggingGate) setWaterFlowFromY(pt.y);
    if (draggingWindSlider) setWindFromX(pt.x);
  });

  canvas.addEventListener('pointerup', () => {
    draggingGate = false;
    draggingWindSlider = false;
    canvas.classList.remove('dragging');
  });

  const ro = new ResizeObserver(() => vp.resize());
  ro.observe(stageWrap);

  // =====================================================
  // DISTINCT REALISTIC RENDERERS FOR EACH MACHINE
  // =====================================================

  function drawBanner(ctx: CanvasRenderingContext2D, text: string, active: boolean, accent: string): void {
    drawRoundRect(ctx, 56, 22, 1008, 48, 10);
    ctx.fillStyle = 'rgba(7, 20, 36, 0.94)';
    ctx.fill();
    ctx.strokeStyle = active ? accent : 'rgba(56, 224, 245, 0.38)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.fillStyle = active ? accent : '#cde5f7';
    ctx.textAlign = 'center';
    ctx.fillText(text, WB_VW / 2, 51);
  }

  function drawBatteryFanScene(ctx: CanvasRenderingContext2D): void {
    const active = fanSwitchClosed;
    drawBanner(
      ctx,
      '⚡ BATTERY (ELECTRICAL ENERGY)  ━━▶  ELECTRIC MOTOR  ━━▶  ⚙ FAN BLADES MOVE (MECHANICAL)',
      active,
      '#42e89d'
    );

    // Battery on left
    drawBattery9V(ctx, 200, 210, 0, active, 9, false);
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#38e0f5';
    ctx.textAlign = 'center';
    ctx.fillText('1. ENERGY SOURCE: 9V BATTERY', 200, 146);

    // Knife switch
    drawKnifeSwitch(ctx, fanSwitchPos.x, fanSwitchPos.y, fanSwitchClosed, 0, active, false);
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = active ? '#42e89d' : '#ffd27d';
    ctx.fillText(active ? 'SWITCH CLOSED (CLICK TO OPEN)' : 'CLICK SWITCH TO COMPLETE CIRCUIT', fanSwitchPos.x, fanSwitchPos.y + 46);

    // Wires completing loop
    drawWireSegment(ctx, 250, 210, 468, 210, active, false, simTime, false, 1.1);
    drawWireSegment(ctx, 150, 210, 118, 210, active, false, simTime, false, 1.1);
    drawWireSegment(ctx, 118, 210, 118, 356, active, false, simTime, false, 1.1);
    drawWireSegment(ctx, 118, 356, 201, 356, active, false, simTime, false, 1.1);
    drawWireSegment(ctx, 289, 356, 468, 356, active, false, simTime, false, 1.1);

    // Electric Motor Housing
    drawRoundRect(ctx, 468, 194, 178, 178, 16);
    ctx.fillStyle = '#14304d';
    ctx.fill();
    ctx.strokeStyle = active ? '#38e0f5' : '#6585a3';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.textAlign = 'center';
    ctx.fillText('2. ELECTRIC', 557, 274);
    ctx.fillText('MOTOR', 557, 294);
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = active ? '#42e89d' : '#9ebbd4';
    ctx.fillText(active ? 'CURRENT FLOWING' : 'NO CURRENT', 557, 326);

    // Drive Shaft to Desk Fan
    ctx.fillStyle = '#9bb8d3';
    ctx.fillRect(646, 274, 154, 18);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.strokeRect(646, 274, 154, 18);

    // Desk Fan Pedestal & Guard
    const fx = 835;
    const fy = 283;
    ctx.fillStyle = '#243f5c';
    ctx.fillRect(fx - 18, fy + 24, 36, 98);
    drawRoundRect(ctx, fx - 64, fy + 114, 128, 20, 8);
    ctx.fillStyle = '#315273';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(fx, fy, 102, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 22, 38, 0.6)';
    ctx.fill();
    ctx.strokeStyle = fanRpm > 10 ? '#42e89d' : '#6485a3';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Spinning 4-blade Fan
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(fanAngle);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.ellipse(0, -48, 20, 44, 0.2, 0, Math.PI * 2);
      ctx.fillStyle = fanRpm > 10 ? '#38e0f5' : '#6f8ea8';
      ctx.fill();
      ctx.strokeStyle = '#eef7ff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd27d';
    ctx.fill();
    ctx.restore();

    // Airflow ribbons when spinning
    if (fanRpm > 15) {
      ctx.strokeStyle = 'rgba(156, 238, 255, 0.85)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const wy = fy - 58 + i * 38;
        const p = (simTime * 150 + i * 35) % 95;
        ctx.beginPath();
        ctx.moveTo(fx + 108 + p * 0.55, wy);
        ctx.lineTo(fx + 148 + p * 0.55, wy);
        ctx.stroke();
      }
    }

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = fanRpm > 10 ? '#42e89d' : '#9ebbd4';
    ctx.textAlign = 'center';
    ctx.fillText(`3. OUTPUT: FAN BLADES (${Math.round(fanRpm)} RPM)`, fx, 146);
  }

  function drawHydroelectricScene(ctx: CanvasRenderingContext2D): void {
    const outputPct = clamp((hydroRpm / 1200) * 100, 0, 100);
    const active = outputPct > 4;
    drawBanner(
      ctx,
      '🌊 MOVING WATER  ━━▶  ⚙ MECHANICAL ENERGY (TURBINE)  ━━▶  ⚡ ELECTRICAL ENERGY  ━━▶  💡 LIGHT',
      active,
      '#38e0f5'
    );

    // 1. WATER RESERVOIR (Left)
    drawRoundRect(ctx, 44, 118, 206, 278, 10);
    ctx.fillStyle = '#0c233b';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Reservoir water fill with animated wave top
    ctx.save();
    ctx.beginPath();
    ctx.rect(46, 144, 202, 250);
    ctx.clip();
    const resGrad = ctx.createLinearGradient(0, 144, 0, 394);
    resGrad.addColorStop(0, '#0ea5e9');
    resGrad.addColorStop(0.5, '#0369a1');
    resGrad.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = resGrad;
    ctx.beginPath();
    ctx.moveTo(46, 394);
    for (let wx = 46; wx <= 250; wx += 14) {
      const wy = 160 + Math.sin(simTime * 3 + wx * 0.05) * 4;
      ctx.lineTo(wx, wy);
    }
    ctx.lineTo(250, 394);
    ctx.closePath();
    ctx.fill();

    // Water shimmer lines
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 4; row++) {
      const ly = 190 + row * 46;
      const shift = (simTime * 22 + row * 31) % 60;
      ctx.beginPath();
      ctx.moveTo(62 + shift * 0.4, ly);
      ctx.lineTo(148 + shift * 0.4, ly);
      ctx.stroke();
    }
    ctx.restore();

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.fillText('1. WATER RESERVOIR', 147, 138);

    // Concrete Dam Wall & Penstock Channel
    ctx.fillStyle = '#475569';
    ctx.fillRect(242, 118, 32, 278);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(242, 118, 32, 278);

    // Water channel chute leading down to turbine blades
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(274, 240);
    ctx.lineTo(418, 258);
    ctx.lineTo(418, 312);
    ctx.lineTo(274, 294);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Realistic Flowing Water through channel & splashing onto turbine!
    if (waterFlow > 3) {
      const streamThick = 6 + (waterFlow / 100) * 34;
      const waterGrad = ctx.createLinearGradient(258, 268, 450, 320);
      waterGrad.addColorStop(0, '#38bdf8');
      waterGrad.addColorStop(0.6, '#7dd3fc');
      waterGrad.addColorStop(1, '#e0f2fe');
      ctx.strokeStyle = waterGrad;
      ctx.lineWidth = streamThick;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(256, 268);
      ctx.quadraticCurveTo(355, 276, 434, 304);
      ctx.stroke();

      // Animated white foam streaks & water droplets pushing the blades
      const flowSpeed = 90 + waterFlow * 2.4;
      ctx.fillStyle = '#f0f9ff';
      for (let i = 0; i < 9; i++) {
        const t = ((simTime * (flowSpeed / 180) + i / 9) % 1);
        const px = 264 + t * 176;
        const py = 268 + t * t * 34 + Math.sin(i * 2.1) * (streamThick * 0.28);
        ctx.beginPath();
        ctx.arc(px, py, 2.5 + (waterFlow / 40), 0, Math.PI * 2);
        ctx.fill();
      }

      // Splash tailrace water below turbine
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.fillRect(370, 392, 165, 26);
      for (let s = 0; s < 6; s++) {
        const sp = (simTime * 5 + s * 1.1) % 1;
        const sx = 438 + Math.cos(s * 1.2) * (18 + sp * 28);
        const sy = 335 + sp * 54;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.5 * (1 - sp * 0.5), 0, Math.PI * 2);
        ctx.fillStyle = '#bae6fd';
        ctx.fill();
      }
    }

    // DRAGGABLE SLUICE GATE HANDLE
    const handleY = gateTrack.yBot - (waterFlow / 100) * (gateTrack.yBot - gateTrack.yTop);
    // Gate track
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(gateTrack.x, gateTrack.yTop);
    ctx.lineTo(gateTrack.x, gateTrack.yBot);
    ctx.stroke();

    // Sliding steel gate plate blocking channel when closed
    const plateH = 54 * (1 - waterFlow / 100);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(gateTrack.x - 9, 240, 18, plateH);

    // Draggable lever knob
    drawRoundRect(ctx, gateTrack.x - 36, handleY - 16, 72, 32, 8);
    ctx.fillStyle = draggingGate ? '#42e89d' : '#ffb742';
    ctx.fill();
    ctx.strokeStyle = '#fff6d6';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#091826';
    ctx.textAlign = 'center';
    ctx.fillText(`GATE ${waterFlow}%`, gateTrack.x, handleY + 4);

    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.fillText('↕ DRAG GATE', gateTrack.x, gateTrack.yTop - 12);

    // 2. HYDRO TURBINE (Multi-bucket Pelton waterwheel)
    const tx = 456;
    const ty = 324;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(hydroAngle);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      // Spoke
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -56);
      ctx.stroke();
      // Curved water bucket blade
      ctx.beginPath();
      ctx.arc(0, -60, 13, 0.2, Math.PI - 0.2);
      ctx.fillStyle = active ? '#38e0f5' : '#64748b';
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#fde047';
    ctx.fill();
    ctx.restore();

    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText(`2. WATER TURBINE`, tx, 232);
    ctx.fillStyle = active ? '#42e89d' : '#9ebbd4';
    ctx.fillText(`${Math.round(hydroRpm)} RPM`, tx, 248);

    // Connecting Drive Shaft from Turbine to Generator
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(tx + 16, ty - 8, 128, 16);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx + 16, ty - 8, 128, 16);

    // 3. ELECTRICAL GENERATOR
    const gx = 655;
    const gy = 324;
    drawRoundRect(ctx, gx - 65, gy - 68, 130, 136, 14);
    ctx.fillStyle = '#0e253e';
    ctx.fill();
    ctx.strokeStyle = active ? '#fde047' : '#64748b';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // N / S magnets
    ctx.fillStyle = '#d93248';
    ctx.fillRect(gx - 56, gy - 44, 20, 88);
    ctx.fillStyle = '#1f74c7';
    ctx.fillRect(gx + 36, gy - 44, 20, 88);
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('N', gx - 46, gy + 5);
    ctx.fillText('S', gx + 46, gy + 5);
    // Spinning coil
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(hydroAngle * 1.5);
    drawRoundRect(ctx, -22, -22, 44, 44, 6);
    ctx.strokeStyle = active ? '#ffb742' : '#c87338';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.fillText('3. GENERATOR', gx, gy - 80);

    // 4. ELECTRICAL WIRES -> OUTPUT METER & LIGHT BULB
    const flowStr = clamp(outputPct / 60, 0, 1.5);
    drawWireSegment(ctx, gx + 65, 286, 838, 286, active, false, simTime, false, flowStr);
    drawWireSegment(ctx, 838, 286, 976, 286, active, false, simTime, false, flowStr);
    drawWireSegment(ctx, 976, 286, 976, 316, active, false, simTime, false, flowStr);
    drawWireSegment(ctx, 976, 368, 976, 392, active, false, simTime, false, flowStr);
    drawWireSegment(ctx, 976, 392, gx + 65, 392, active, false, simTime, false, flowStr);

    drawAnalogAmmeter(ctx, 838, 204, outputPct, 'ELECTRICAL OUTPUT');
    drawLightBulb(
      ctx,
      976,
      334,
      clamp(outputPct / 75, 0, 1.3),
      simTime,
      active,
      active ? `${(outputPct * 0.12).toFixed(1)} V` : '0.0 V'
    );
  }

  function drawWindTurbineScene(ctx: CanvasRenderingContext2D): void {
    const outputPct = clamp((windRpm / 900) * 100, 0, 100);
    const active = outputPct > 4;
    drawBanner(
      ctx,
      '💨 MOVING AIR (WIND)  ━━▶  ⚙ TURBINE BLADES (MECHANICAL)  ━━▶  ⚡ GENERATOR (ELECTRICAL)  ━━▶  💡 LIGHT',
      active,
      '#38e0f5'
    );

    // Sky & Rolling Hills backdrop inside stage
    const skyGrad = ctx.createLinearGradient(0, 82, 0, 420);
    skyGrad.addColorStop(0, '#0c2744');
    skyGrad.addColorStop(1, '#123859');
    drawRoundRect(ctx, 48, 84, 1024, 342, 14);
    ctx.fillStyle = skyGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Green-teal hill ground
    ctx.fillStyle = '#0f3b3e';
    ctx.beginPath();
    ctx.moveTo(48, 426);
    ctx.lineTo(48, 362);
    ctx.quadraticCurveTo(380, 326, 680, 366);
    ctx.quadraticCurveTo(880, 388, 1072, 348);
    ctx.lineTo(1072, 426);
    ctx.closePath();
    ctx.fill();

    // Animated Wind Streamlines blowing from left to right
    if (windSpeed > 4) {
      ctx.save();
      ctx.strokeStyle = `rgba(186, 230, 253, ${clamp(windSpeed / 100, 0.25, 0.85)})`;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const wy = 122 + i * 36;
        const speed = 80 + windSpeed * 3.2;
        const wx = 66 + ((simTime * speed + i * 95) % 440);
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 35, wy - 7, wx + 72, wy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Wind Control Panel (Left)
    drawRoundRect(ctx, 68, 306, 260, 106, 12);
    ctx.fillStyle = 'rgba(7, 20, 36, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#38e0f5';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.textAlign = 'center';
    ctx.fillText(`WIND SPEED CONTROL: ${Math.round(windSpeed * 0.35)} MPH`, 198, 334);

    drawRoundRect(ctx, windSlider.x, windSlider.y + 6, windSlider.w, 12, 6);
    ctx.fillStyle = '#15324e';
    ctx.fill();
    drawRoundRect(ctx, windSlider.x, windSlider.y + 6, Math.max(10, windSlider.w * (windSpeed / 100)), 12, 6);
    ctx.fillStyle = '#38e0f5';
    ctx.fill();
    const wxKnob = windSlider.x + windSlider.w * (windSpeed / 100);
    ctx.beginPath();
    ctx.arc(wxKnob, windSlider.y + 12, 13, 0, Math.PI * 2);
    ctx.fillStyle = draggingWindSlider ? '#42e89d' : '#ffb742';
    ctx.fill();
    ctx.strokeStyle = '#fff6d6';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.fillText('← DRAG TO ADJUST WIND →', 198, 400);

    // Tall Wind Turbine Tower + Nacelle Generator (Center)
    const hubX = 520;
    const hubY = 205;
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(hubX - 16, 366);
    ctx.lineTo(hubX - 7, hubY);
    ctx.lineTo(hubX + 7, hubY);
    ctx.lineTo(hubX + 16, 366);
    ctx.closePath();
    ctx.fill();

    // Nacelle housing (contains generator)
    drawRoundRect(ctx, hubX - 18, hubY - 16, 62, 32, 8);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.strokeStyle = active ? '#fde047' : '#64748b';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.font = '700 9px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText('GEN', hubX + 18, hubY + 4);

    // 3 Aerodynamic Wind Turbine Blades
    ctx.save();
    ctx.translate(hubX, hubY);
    ctx.rotate(windAngle);
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(14, -44, 4, -104);
      ctx.quadraticCurveTo(-8, -50, 0, 0);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb742';
    ctx.fill();
    ctx.restore();

    // Power lines running from tower base to Research Outpost & Meter
    const flowStr = clamp(outputPct / 60, 0, 1.5);
    drawWireSegment(ctx, hubX + 12, 355, 760, 355, active, false, simTime, false, flowStr);
    drawWireSegment(ctx, 760, 355, 920, 355, active, false, simTime, false, flowStr);

    drawAnalogAmmeter(ctx, 760, 215, outputPct, 'GRID OUTPUT');

    // Research Outpost Cabin with glowing windows when powered!
    const hx = 885;
    const hy = 278;
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(hx, hy, 126, 86);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(hx, hy, 126, 86);
    // Roof
    ctx.beginPath();
    ctx.moveTo(hx - 12, hy);
    ctx.lineTo(hx + 63, hy - 42);
    ctx.lineTo(hx + 138, hy);
    ctx.closePath();
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.stroke();
    // Glowing Windows
    const glow = clamp(outputPct / 75, 0, 1);
    ctx.fillStyle = active ? `rgba(255, 224, 102, ${0.35 + glow * 0.65})` : '#0f172a';
    ctx.fillRect(hx + 18, hy + 22, 34, 30);
    ctx.fillRect(hx + 74, hy + 22, 34, 30);
    ctx.strokeStyle = active ? '#fde047' : '#475569';
    ctx.strokeRect(hx + 18, hy + 22, 34, 30);
    ctx.strokeRect(hx + 74, hy + 22, 34, 30);
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = active ? '#fde047' : '#9ebbd4';
    ctx.textAlign = 'center';
    ctx.fillText(active ? 'OUTPOST LIGHTS: ON' : 'OUTPOST LIGHTS: OFF', hx + 63, hy + 106);
  }

  function drawBlenderScene(ctx: CanvasRenderingContext2D): void {
    const active = blenderLevel > 0;
    drawBanner(
      ctx,
      '⚡ WALL OUTLET (120V ELECTRICAL)  ━━▶  BASE ELECTRIC MOTOR  ━━▶  ⚙ SPINNING BLADES (MECHANICAL)',
      active,
      '#42e89d'
    );

    // Wall Electrical Outlet (Left)
    drawRoundRect(ctx, 118, 220, 120, 152, 12);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.strokeStyle = active ? '#38e0f5' : '#64748b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(156, 260, 10, 26);
    ctx.fillRect(190, 260, 10, 26);
    ctx.beginPath();
    ctx.arc(178, 308, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText('1. 120V WALL OUTLET', 178, 204);
    ctx.fillStyle = '#38e0f5';
    ctx.fillText('ELECTRICAL INPUT', 178, 394);

    // Power Cord from Outlet to Blender Base
    drawWireSegment(ctx, 238, 296, 434, 365, active, false, simTime, false, blenderLevel * 0.7);

    // Blender Base (Motor Housing)
    const bx = 520;
    drawRoundRect(ctx, bx - 88, 306, 176, 104, 18);
    ctx.fillStyle = '#1e3a5f';
    ctx.fill();
    ctx.strokeStyle = active ? '#42e89d' : '#6485a3';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Clickable Speed Dial on Blender Base
    ctx.beginPath();
    ctx.arc(blenderDial.x, blenderDial.y, blenderDial.r, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#155e75' : '#0f243b';
    ctx.fill();
    ctx.strokeStyle = active ? '#42e89d' : '#ffb742';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(blenderLevel === 0 ? 'OFF' : blenderLevel === 1 ? 'LOW' : 'HIGH', blenderDial.x, blenderDial.y + 5);
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.fillText('CLICK DIAL TO RUN MOTOR', bx, 428);

    // Glass Pitcher above Base
    ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
    ctx.beginPath();
    ctx.moveTo(bx - 64, 306);
    ctx.lineTo(bx - 84, 134);
    ctx.lineTo(bx + 84, 134);
    ctx.lineTo(bx + 64, 306);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9ceeff';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Lid
    drawRoundRect(ctx, bx - 92, 118, 184, 18, 6);
    ctx.fillStyle = '#334155';
    ctx.fill();

    // Swirling Liquid inside Pitcher
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bx - 60, 302);
    ctx.lineTo(bx - 74, 186);
    ctx.lineTo(bx + 74, 186);
    ctx.lineTo(bx + 60, 302);
    ctx.closePath();
    ctx.clip();
    const vortexDrop = active ? 18 * blenderLevel : 0;
    ctx.fillStyle = active ? 'rgba(56, 224, 245, 0.45)' : 'rgba(56, 189, 248, 0.3)';
    ctx.beginPath();
    ctx.moveTo(bx - 80, 304);
    ctx.lineTo(bx - 80, 198);
    ctx.quadraticCurveTo(bx, 198 + vortexDrop + Math.sin(simTime * 10) * (active ? 6 : 0), bx + 80, 198);
    ctx.lineTo(bx + 80, 304);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Spinning Stainless Mixing Blades at bottom of pitcher
    ctx.save();
    ctx.translate(bx, 282);
    const bladeScale = Math.cos(blenderAngle);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-44 * Math.abs(bladeScale) - 6, -5, (44 * Math.abs(bladeScale) + 6) * 2, 10);
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd27d';
    ctx.fill();
    ctx.restore();

    // Right Telemetry Card
    drawRoundRect(ctx, 730, 148, 300, 220, 14);
    ctx.fillStyle = 'rgba(7, 20, 36, 0.92)';
    ctx.fill();
    ctx.strokeStyle = active ? '#42e89d' : 'rgba(56, 224, 245, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText('BLENDER TELEMETRY', 880, 182);
    ctx.font = '700 28px "Chakra Petch", sans-serif';
    ctx.fillStyle = active ? '#42e89d' : '#9ebbd4';
    ctx.fillText(`${Math.round(blenderRpm)} RPM`, 880, 232);
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.fillText(`POWER INPUT: ${blenderLevel === 0 ? '0 W' : blenderLevel === 1 ? '250 W' : '500 W'}`, 880, 278);
    ctx.fillStyle = '#cde5f7';
    ctx.fillText(active ? 'MECHANICAL MIXING ACTIVE' : 'MOTOR STOPPED', 880, 320);
  }

  function drawApplyScene(ctx: CanvasRenderingContext2D): void {
    drawBanner(
      ctx,
      'ENGINEERING DESIGN SCENARIO: OFF-GRID MOUNTAIN WEATHER STATION BESIDE A FAST RIVER',
      true,
      '#ffd27d'
    );
    // Clean visual schematic of the river + weather station
    drawRoundRect(ctx, 84, 102, 952, 314, 16);
    ctx.fillStyle = 'rgba(9, 25, 42, 0.93)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Fast River on Left
    drawRoundRect(ctx, 118, 148, 250, 220, 12);
    ctx.fillStyle = '#0c4a6e';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.fillText('FAST-FLOWING RIVER', 243, 188);
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('Available Energy Source:', 243, 226);
    ctx.fillStyle = '#42e89d';
    ctx.fillText('MOVING WATER', 243, 252);
    ctx.fillText('(MECHANICAL MOTION)', 243, 274);

    // Mystery Device Slot in Center
    drawRoundRect(ctx, 434, 174, 252, 168, 14);
    ctx.fillStyle = 'rgba(255, 183, 66, 0.14)';
    ctx.fill();
    ctx.strokeStyle = '#ffd27d';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.fillText('? ENERGY MACHINE ?', 560, 246);
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#eef7ff';
    ctx.fillText('Choose device below', 560, 278);

    // Weather Station on Right
    drawRoundRect(ctx, 752, 148, 250, 220, 12);
    ctx.fillStyle = '#15324e';
    ctx.fill();
    ctx.strokeStyle = '#42e89d';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.fillText('WEATHER STATION', 877, 188);
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#cde5f7';
    ctx.fillText('Needs Electrical Power for:', 877, 226);
    ctx.fillStyle = '#38e0f5';
    ctx.fillText('• Radio Transmitter', 877, 256);
    ctx.fillText('• Sensor Cooling Fan', 877, 282);
    ctx.fillText('• Station Lights', 877, 308);
  }

  function renderFrame(ts: number): void {
    if (!document.body.contains(canvas)) {
      ro.disconnect();
      return;
    }
    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
    lastTs = ts;
    const motionScale = isReducedMotion() ? 0.25 : 1;
    simTime += dt * motionScale;

    // Physics update for all 4 machines (smooth spin-up & coast-down!)
    const targetFanRpm = fanSwitchClosed ? 1100 : 0;
    fanRpm += (targetFanRpm - fanRpm) * clamp(dt * (fanSwitchClosed ? 4 : 1.6), 0, 1);
    if (fanRpm < 3 && !fanSwitchClosed) fanRpm = 0;
    fanAngle += (fanRpm / 60) * Math.PI * 0.55 * dt * motionScale;

    const targetHydroRpm = waterFlow * 12;
    hydroRpm += (targetHydroRpm - hydroRpm) * clamp(dt * (waterFlow > 0 ? 2.8 : 1.2), 0, 1);
    if (hydroRpm < 3 && waterFlow === 0) hydroRpm = 0;
    hydroAngle += (hydroRpm / 60) * Math.PI * 0.45 * dt * motionScale;

    const targetWindRpm = windSpeed * 9;
    windRpm += (targetWindRpm - windRpm) * clamp(dt * (windSpeed > 0 ? 2.2 : 1.1), 0, 1);
    if (windRpm < 3 && windSpeed === 0) windRpm = 0;
    windAngle += (windRpm / 60) * Math.PI * 0.45 * dt * motionScale;

    const targetBlenderRpm = blenderLevel === 0 ? 0 : blenderLevel === 1 ? 1400 : 2800;
    blenderRpm += (targetBlenderRpm - blenderRpm) * clamp(dt * (blenderLevel > 0 ? 5 : 2.2), 0, 1);
    if (blenderRpm < 5 && blenderLevel === 0) blenderRpm = 0;
    blenderAngle += (blenderRpm / 60) * Math.PI * 0.7 * dt * motionScale;

    vp.beginFrame();
    const ctx = vp.ctx;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.28);

    if (phase === 'apply' || phase === 'done') {
      drawApplyScene(ctx);
    } else {
      const m = MACHINE_DEMOS[currentIdx];
      if (m.id === 'battery_fan') drawBatteryFanScene(ctx);
      else if (m.id === 'hydro_gen') drawHydroelectricScene(ctx);
      else if (m.id === 'wind_gen') drawWindTurbineScene(ctx);
      else drawBlenderScene(ctx);
    }

    vp.endFrame();
    requestAnimationFrame(renderFrame);
  }

  renderDock();
  requestAnimationFrame(renderFrame);
}
