import { AudioManager } from '../audio';
import { MasteryLevel } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawAnalogAmmeter,
  drawKnifeSwitch,
  drawLightBulb,
  drawRoundRect,
  drawWireSegment,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
  isReducedMotion,
} from '../ui/workbenchCanvas';
import { QuestionOrderCache } from '../utils/shuffle';

export interface PowerStationState {
  stage: 'inspect' | 'repair_bus' | 'spin_turbine' | 'test_load' | 'explain' | 'done';
  inspectedGenerator: boolean;
  busRepaired: boolean;
  turbineValve: number;
  breakerClosed: boolean;
}

export interface PowerStationChallengeOptions {
  audio: AudioManager;
  initialState?: Partial<PowerStationState>;
  onStateChange?: (state: PowerStationState) => void;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onAllSolved: () => void;
}

const INSPECT_CHOICES = [
  {
    id: 'mech_rotation',
    label: 'Mechanical rotation from the pressurized hydro-turbine spinning the generator’s coil inside a magnetic field.',
    correct: true,
  },
  {
    id: 'still_turbine',
    label: 'Holding the turbine completely still so the magnets do not move.',
    correct: false,
  },
  {
    id: 'disconnect_wires',
    label: 'Removing all conducting wires so electricity can jump through the air.',
    correct: false,
  },
];

const CABLE_CHOICES = [
  {
    id: 'insulated_copper',
    label: 'Insulated Copper Bus Cable (Conductive Copper Core + Rubber Insulating Sheath)',
    correct: true,
  },
  {
    id: 'solid_rubber',
    label: 'Solid Rubber Rod (Insulator only)',
    correct: false,
  },
  {
    id: 'glass_tubing',
    label: 'Bare Uninsulated Glass Tubing',
    correct: false,
  },
];

const CHAIN_CHOICES = [
  {
    id: 'full_chain_correct',
    label:
      'Moving Water / Turbine Mechanical Energy → Generator Electrical Energy → Light & Thermal Energy (lights) + Mechanical Energy (cooling motor).',
    correct: true,
  },
  {
    id: 'reverse_light',
    label: 'Light Energy from the bulbs spins the generator backwards to create moving water.',
    correct: false,
  },
  {
    id: 'no_transform',
    label: 'Energy never changes form—the water flows directly through the electrical wires into the bulbs.',
    correct: false,
  },
];

export function mountPowerStationChallenge(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: PowerStationChallengeOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/electromagnetic_workbench.png');
  const init = opts.initialState;
  const orderCache = new QuestionOrderCache();

  let stage: PowerStationState['stage'] = init?.stage ?? 'inspect';
  let inspectedGenerator = init?.inspectedGenerator ?? false;
  let busRepaired = init?.busRepaired ?? false;
  let turbineValve = init?.turbineValve ?? 0; // 0..100%
  let breakerClosed = init?.breakerClosed ?? false;

  let turbineRpm = 0;
  let turbineAngle = 0;
  let motorRpm = 0;
  let motorAngle = 0;
  let draggingValve = false;
  let simTime = 0;
  let lastTs = 0;

  // Interactive canvas coordinates
  const genInspectZone = { x: 205, y: 270, r: 105 };
  const valveTrack = { x: 86, yTop: 158, yBot: 342 };
  const breakerPos = { x: 742, y: 315 };

  function emitState(): void {
    opts.onStateChange?.({
      stage,
      inspectedGenerator,
      busRepaired,
      turbineValve,
      breakerClosed,
    });
  }

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="ps-badge">STEP 1: INSPECT STATION</span>
          <span id="ps-obj">Click the offline Turbine-Generator unit on the schematic to inspect its status!</span>
        </div>
        <div class="bw-top-actions">
          <span id="ps-status-pill" class="status-pill status-fault">STATION OFFLINE</span>
        </div>
      </div>

      <div class="bw-stage-wrap" id="ps-stage-wrap">
        <canvas class="bw-canvas" id="ps-canvas" role="img" aria-label="Hands-on Main Power Station Generator restoration challenge with hydro turbine intake gate, generator, output busbar, breaker switch, lab lights, and cooling motor"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-ellis" id="ps-portrait">${portraitImgHtml('ellis', 'Dr. Jordan Ellis')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-ellis" id="ps-speaker">DR. JORDAN ELLIS</div>
          <p class="bw-dialogue-msg" id="ps-msg"></p>
          <div class="bw-choices-row" id="ps-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="ps-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">Hands-On Restoration: <strong>Click Generator</strong> to Inspect • <strong>Repair Bus</strong> • <strong>Drag Water Intake Lever</strong> • <strong>Flip Breaker Switch</strong></span>
    <button class="sq-btn sq-btn-success" id="ps-finish" type="button" style="display:none;">Bring Energy Center Online ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#ps-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#ps-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#ps-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#ps-obj') as HTMLElement;
  const statusPill = bodyEl.querySelector('#ps-status-pill') as HTMLElement;
  const portraitEl = bodyEl.querySelector('#ps-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#ps-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#ps-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#ps-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#ps-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#ps-finish') as HTMLButtonElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function setDialogue(speaker: 'ellis' | 'nova', text: string): void {
    const isEllis = speaker === 'ellis';
    portraitEl.className = `bw-portrait ${isEllis ? 'speaker-ellis' : 'speaker-nova'}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isEllis ? 'Dr. Jordan Ellis' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isEllis ? 'speaker-ellis' : ''}`;
    speakerEl.textContent = isEllis ? 'DR. JORDAN ELLIS' : 'NOVA';
    msgEl.textContent = text;
  }

  function updateStatusPill(): void {
    if (busRepaired && turbineValve >= 75 && breakerClosed) {
      statusPill.className = 'status-pill status-closed';
      statusPill.textContent = 'STATION ONLINE (100%)';
    } else if (busRepaired && turbineValve >= 75) {
      statusPill.className = 'status-pill status-open';
      statusPill.textContent = 'GENERATOR READY — BREAKER OPEN';
    } else {
      statusPill.className = 'status-pill status-fault';
      statusPill.textContent = busRepaired ? 'TURBINE LOW FLOW' : 'BUS FAULT — OFFLINE';
    }
  }

  function renderDock(): void {
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';
    updateStatusPill();
    emitState();

    if (stage === 'inspect') {
      if (!inspectedGenerator) {
        badgeEl.textContent = 'STEP 1: INSPECT GENERATOR';
        objEl.textContent = 'Click directly on the Hydro-Turbine Generator unit on the left to run a diagnostic!';
        setDialogue(
          'ellis',
          'Our Main Power Station is dark! Click on the Hydro-Turbine & Generator housing on the schematic to inspect its status and identify what mechanical energy source drives it.'
        );
      } else {
        badgeEl.textContent = 'STEP 1: IDENTIFY ENERGY SOURCE';
        objEl.textContent = 'What mechanical energy source drives our Main Generator?';
        setDialogue(
          'ellis',
          'Diagnostic complete: the water intake gate is at 0% and the output busbar is broken. First, confirm what mechanical energy source spins our generator!'
        );
        const shuffled = orderCache.getOrder('ps_inspect', INSPECT_CHOICES, (c) => c.correct);
        shuffled.forEach((o) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'bw-choice-btn';
          b.dataset.choiceId = o.id;
          b.textContent = o.label;
          b.addEventListener('click', () => {
            if (o.correct) {
              opts.audio.playSfx('powerup');
              stage = 'repair_bus';
              renderDock();
            } else {
              opts.audio.playSfx('error');
              setDialogue(
                'nova',
                'Remember electromagnetic induction (Ch. 5)! A stationary magnet or coil induces ZERO current—pressurized moving water must rotate the turbine and generator coil!'
              );
            }
          });
          choicesEl.appendChild(b);
        });
      }
    } else if (stage === 'repair_bus') {
      badgeEl.textContent = 'STEP 2: REPAIR ELECTRICAL BUS';
      objEl.textContent = 'Select the safe replacement cable to repair the red FAULT on the output busbar!';
      setDialogue(
        'ellis',
        'Look at the red FAULT gap on the upper output busbar! Applying Chapters 1 & 2, choose the safe replacement cable to bridge that connection.'
      );
      const shuffled = orderCache.getOrder('ps_cable', CABLE_CHOICES, (c) => c.correct);
      shuffled.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.dataset.choiceId = c.id;
        b.textContent = c.label;
        b.addEventListener('click', () => {
          if (c.correct) {
            busRepaired = true;
            opts.audio.playSfx('wire', 'Insulated copper bus cable installed!');
            stage = 'spin_turbine';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'Rubber and glass are electrical insulators—current cannot flow through them! We need a conductive metal core wrapped in an insulating safety sheath.'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else if (stage === 'spin_turbine') {
      badgeEl.textContent = `STEP 3: RESTORE ROTATION (${turbineValve}%)`;
      objEl.textContent = 'Drag the orange WATER INTAKE LEVER on the left upward to at least 75%!';
      setDialogue(
        'ellis',
        'Output busbar repaired! Now physically drag the Water Intake Gate lever upward on the left side of the turbine to release water and bring the Generator Output meter to at least 75%!'
      );
      if (turbineValve >= 75) {
        stage = 'test_load';
        renderDock();
      }
    } else if (stage === 'test_load') {
      badgeEl.textContent = 'STEP 4: TEST CONNECTED EQUIPMENT';
      objEl.textContent = 'Click the Main Distribution Breaker Switch on the bench to power the Lab Lights & Cooling Motor!';
      setDialogue(
        'ellis',
        'Generator output is strong and steady! Click the physical Main Breaker knife switch between the meter and the lab systems to close the distribution circuit and test the connected equipment!'
      );
    } else if (stage === 'explain') {
      badgeEl.textContent = 'STEP 5: EXPLAIN ENERGY CHAIN';
      objEl.textContent = 'Trace the complete energy transformation across the Power Station!';
      setDialogue(
        'ellis',
        'BOTH the lab lighting and the cooling fan motor are running smoothly! Explain the complete energy transformation chain we just restored.'
      );
      const shuffled = orderCache.getOrder('ps_chain', CHAIN_CHOICES, (c) => c.correct);
      shuffled.forEach((a) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.dataset.choiceId = a.id;
        b.textContent = a.label;
        b.addEventListener('click', () => {
          if (a.correct) {
            opts.audio.playSfx('powerup', 'Main Power Station restored!');
            opts.onUnlockJournal(
              ['electric_motor', 'electric_generator', 'turbine', 'energy_machine_transform'],
              ['electric_motors_concept', 'electric_generators_concept', 'motors_vs_generators'],
              ['disc_energy_station']
            );
            opts.onSetMastery('electric_motors_concept', 'mastered');
            opts.onSetMastery('electric_generators_concept', 'mastered');
            opts.onSetMastery('motors_vs_generators', 'mastered');
            stage = 'done';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'Trace from left to right: Moving water spins the turbine (Mechanical) → Generator induces current (Electrical) → Lights (Light & Thermal) and Cooling Fan Motor (Mechanical)!'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else {
      badgeEl.textContent = '★ POWER STATION ONLINE';
      objEl.textContent = 'Main Generator & Distribution Grid verified!';
      setDialogue(
        'ellis',
        'INCREDIBLE!! Click "Bring Energy Center Online" to activate the facility and claim your Energy Systems Engineer Research Badge!'
      );
      finishBtn.style.display = 'inline-flex';
    }
  }

  function setValveFromY(vy: number): void {
    const frac = clamp((valveTrack.yBot - vy) / (valveTrack.yBot - valveTrack.yTop), 0, 1);
    const nextVal = Math.round(frac * 100);
    if (nextVal !== turbineValve) {
      turbineValve = nextVal;
      if (stage === 'spin_turbine' && turbineValve >= 75) {
        opts.audio.playSfx('powerup', `Turbine intake at ${turbineValve}% — generator at operating output!`);
        stage = 'test_load';
        renderDock();
      } else {
        updateStatusPill();
        if (stage === 'spin_turbine') {
          badgeEl.textContent = `STEP 3: RESTORE ROTATION (${turbineValve}%)`;
        }
        emitState();
      }
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);

    // 1. Inspect Generator click in Step 1
    if (stage === 'inspect' && !inspectedGenerator) {
      if (Math.hypot(pt.x - genInspectZone.x, pt.y - genInspectZone.y) < genInspectZone.r + 35) {
        inspectedGenerator = true;
        opts.audio.playSfx('blip', 'Main Turbine-Generator inspected');
        renderDock();
        return;
      }
    }

    // 2. Drag Water Intake Lever (allowed from Step 3 onward!)
    if (
      (stage === 'spin_turbine' || stage === 'test_load' || stage === 'explain' || stage === 'done') &&
      Math.abs(pt.x - valveTrack.x) < 58 &&
      pt.y >= valveTrack.yTop - 32 &&
      pt.y <= valveTrack.yBot + 32
    ) {
      draggingValve = true;
      canvas.classList.add('dragging');
      canvas.setPointerCapture(e.pointerId);
      setValveFromY(pt.y);
      return;
    }

    // 3. Flip Physical Main Distribution Breaker Switch
    if (Math.hypot(pt.x - breakerPos.x, pt.y - breakerPos.y) < 58) {
      if (!busRepaired) {
        opts.audio.playSfx('error');
        setDialogue('nova', 'Repair the damaged output busbar first before closing the Main Breaker!');
        return;
      }
      if (turbineValve < 75) {
        opts.audio.playSfx('error');
        setDialogue('nova', 'Raise the Water Intake Gate to at least 75% so the generator has enough output first!');
        return;
      }
      breakerClosed = !breakerClosed;
      opts.audio.playSfx(
        breakerClosed ? 'powerup' : 'switch',
        breakerClosed
          ? 'Main distribution breaker closed — lab lights and cooling motor online!'
          : 'Main breaker opened — lab loads disconnected'
      );
      if (breakerClosed && stage === 'test_load') {
        stage = 'explain';
      }
      renderDock();
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!draggingValve) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    setValveFromY(pt.y);
  });

  canvas.addEventListener('pointerup', () => {
    draggingValve = false;
    canvas.classList.remove('dragging');
  });

  finishBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onAllSolved();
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
    const motionScale = isReducedMotion() ? 0.25 : 1;
    simTime += dt * motionScale;

    const targetTurbineRpm = turbineValve * 18;
    turbineRpm += (targetTurbineRpm - turbineRpm) * clamp(dt * 3, 0, 1);
    turbineAngle += (turbineRpm / 60) * Math.PI * 0.4 * dt * motionScale;

    const outputPct = busRepaired ? clamp((turbineRpm / 1800) * 100, 0, 100) : 0;
    const outputReady = busRepaired && outputPct >= 70;
    const loadPowered = outputReady && breakerClosed;

    const targetMotorRpm = loadPowered ? 1200 : 0;
    motorRpm += (targetMotorRpm - motorRpm) * clamp(dt * (loadPowered ? 3.5 : 1.6), 0, 1);
    motorAngle += (motorRpm / 60) * Math.PI * 0.55 * dt * motionScale;

    vp.beginFrame();
    const ctx = vp.ctx;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.28);

    // Top Energy Transformation Status Banner
    drawRoundRect(ctx, 56, 20, 1008, 46, 10);
    ctx.fillStyle = 'rgba(7, 20, 36, 0.94)';
    ctx.fill();
    ctx.strokeStyle = loadPowered ? '#42e89d' : 'rgba(56, 224, 245, 0.38)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 13.5px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = turbineValve > 0 ? '#38bdf8' : '#9ebbd4';
    ctx.fillText('🌊 HYDRO TURBINE (MECH)', 192, 48);
    ctx.fillStyle = '#ffd27d';
    ctx.fillText('━━▶', 332, 48);
    ctx.fillStyle = outputReady ? '#fde047' : '#9ebbd4';
    ctx.fillText('⚡ MAIN GENERATOR (ELEC)', 480, 48);
    ctx.fillStyle = '#ffd27d';
    ctx.fillText('━━▶', 632, 48);
    ctx.fillStyle = loadPowered ? '#42e89d' : '#9ebbd4';
    ctx.fillText('💡 LIGHTS (LIGHT/THERMAL) + ⚙ MOTOR (MECH)', 846, 48);

    // 1. WATER INTAKE LEVER (Far Left)
    drawRoundRect(ctx, 42, 114, 88, 290, 12);
    ctx.fillStyle = 'rgba(9, 25, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = stage === 'spin_turbine' ? '#ffd27d' : 'rgba(56, 224, 245, 0.35)';
    ctx.lineWidth = stage === 'spin_turbine' ? 3 : 2;
    ctx.stroke();

    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#7dd3fc';
    ctx.textAlign = 'center';
    ctx.fillText('WATER', 86, 134);
    ctx.fillText('INTAKE', 86, 148);

    // Track
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(valveTrack.x, valveTrack.yTop);
    ctx.lineTo(valveTrack.x, valveTrack.yBot);
    ctx.stroke();

    // Fill level
    const leverY = valveTrack.yBot - (turbineValve / 100) * (valveTrack.yBot - valveTrack.yTop);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(valveTrack.x, valveTrack.yBot);
    ctx.lineTo(valveTrack.x, leverY);
    ctx.stroke();

    // Draggable handle
    drawRoundRect(ctx, valveTrack.x - 32, leverY - 15, 64, 30, 8);
    ctx.fillStyle = draggingValve ? '#42e89d' : stage === 'spin_turbine' ? '#ffb742' : '#64748b';
    ctx.fill();
    ctx.strokeStyle = '#fff6d6';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#091826';
    ctx.fillText(`${turbineValve}%`, valveTrack.x, leverY + 4);

    ctx.font = '700 10px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.fillText('↕ DRAG', 86, 392);

    // 2. HYDRO TURBINE + MAIN GENERATOR HOUSING
    drawRoundRect(ctx, 144, 114, 212, 290, 16);
    ctx.fillStyle = 'rgba(10, 28, 48, 0.94)';
    ctx.fill();
    const inspectPulse = stage === 'inspect' && !inspectedGenerator ? 1 + Math.sin(simTime * 5) * 0.5 : 0;
    ctx.strokeStyle = turbineValve >= 75 ? '#42e89d' : stage === 'inspect' ? '#ffd27d' : '#ffb742';
    ctx.lineWidth = 2.6 + inspectPulse;
    ctx.stroke();

    // Water jet hitting turbine when valve > 0
    if (turbineValve > 3) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4 + (turbineValve / 100) * 14;
      ctx.beginPath();
      ctx.moveTo(130, 260);
      ctx.lineTo(192, 260);
      ctx.stroke();
    }

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText('HYDRO TURBINE + GENERATOR', 250, 142);

    // Spinning Turbine Wheel inside housing
    ctx.save();
    ctx.translate(250, 258);
    ctx.rotate(turbineAngle);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.ellipse(0, -44, 11, 36, 0, 0, Math.PI * 2);
      ctx.fillStyle = turbineValve > 0 ? 'rgba(56, 224, 245, 0.88)' : 'rgba(130, 165, 195, 0.52)';
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fillStyle = '#fde047';
    ctx.fill();
    ctx.restore();

    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.fillStyle = turbineValve >= 75 ? '#42e89d' : '#ffd27d';
    ctx.fillText(`${Math.round(turbineRpm)} RPM`, 250, 360);
    if (stage === 'inspect' && !inspectedGenerator) {
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffd27d';
      ctx.fillText('▶ CLICK TO INSPECT ◀', 250, 386);
    }

    // 3. OUTPUT BUSBAR (Shows red FAULT until repaired!)
    drawWireSegment(ctx, 356, 224, 512, 224, outputReady, !busRepaired, simTime, false, 1.2);
    drawWireSegment(ctx, 356, 315, 512, 315, outputReady, false, simTime, false, 1.2);
    if (!busRepaired) {
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ff6b7a';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ DAMAGED BUSBAR', 434, 206);
    }

    // 4. GENERATOR OUTPUT METER (Center)
    drawAnalogAmmeter(ctx, 596, 224, outputPct, 'GENERATOR OUTPUT');

    // 5. PHYSICAL MAIN DISTRIBUTION BREAKER SWITCH
    drawWireSegment(ctx, 680, 224, 845, 200, loadPowered, false, simTime, false, 1.2);
    drawWireSegment(ctx, 512, 315, 698, 315, outputReady, false, simTime, false, 1.2);
    drawKnifeSwitch(ctx, breakerPos.x, breakerPos.y, breakerClosed, 0, loadPowered, false);
    drawWireSegment(ctx, 786, 315, 845, 340, loadPowered, false, simTime, false, 1.2);

    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = breakerClosed ? '#42e89d' : stage === 'test_load' ? '#ffd27d' : '#9ebbd4';
    ctx.textAlign = 'center';
    ctx.fillText(
      breakerClosed ? 'MAIN BREAKER: CLOSED' : stage === 'test_load' ? '▶ CLICK BREAKER TO CLOSE' : 'MAIN BREAKER: OPEN',
      breakerPos.x,
      breakerPos.y + 48
    );

    // 6. CONNECTED LAB EQUIPMENT (Right: Lights + Cooling Fan Motor)
    drawRoundRect(ctx, 845, 98, 225, 336, 14);
    ctx.fillStyle = 'rgba(10, 28, 48, 0.93)';
    ctx.fill();
    ctx.strokeStyle = loadPowered ? '#42e89d' : 'rgba(56, 224, 245, 0.35)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.fillText('CONNECTED LAB SYSTEMS', 957, 124);

    drawLightBulb(ctx, 957, 198, loadPowered ? 1.2 : 0, simTime, loadPowered, loadPowered ? 'LAB LIGHTS: ON' : 'LAB LIGHTS: OFF');

    // Cooling Fan Motor
    ctx.save();
    ctx.translate(957, 344);
    ctx.rotate(motorAngle);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.ellipse(0, -26, 9, 22, 0, 0, Math.PI * 2);
      ctx.fillStyle = motorRpm > 10 ? '#42e89d' : '#6585a3';
      ctx.fill();
      ctx.strokeStyle = '#eef7ff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd27d';
    ctx.fill();
    ctx.restore();

    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = motorRpm > 10 ? '#42e89d' : '#9ebbd4';
    ctx.fillText(motorRpm > 10 ? `COOLING MOTOR (${Math.round(motorRpm)} RPM)` : 'COOLING MOTOR: OFF', 957, 412);

    vp.endFrame();
    requestAnimationFrame(renderFrame);
  }

  renderDock();
  requestAnimationFrame(renderFrame);
}
