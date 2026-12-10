import { AudioManager } from '../audio';
import { MasteryLevel } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import { QuestionOrderCache } from '../utils/shuffle';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawBindingPost,
  drawKnifeSwitch,
  drawRoundRect,
  drawWireSegment,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
  isReducedMotion,
} from '../ui/workbenchCanvas';

export interface LiftChallengeState {
  faultInspected: boolean;
  leadRepaired: boolean;
  coreInstalled: boolean;
  coilTurns: number;
  currentLevel: 1 | 2 | 3;
  powerOn: boolean;
  craneX: number;
  hoistLen: number;
  containerX: number;
  containerY: number;
  containerAttached: boolean;
  containerDelivered: boolean;
  stage: 'inspect' | 'repair' | 'operate' | 'explain' | 'done';
}

export interface LiftChallengeOptions {
  audio: AudioManager;
  initialState?: Partial<LiftChallengeState>;
  onStateChange?: (state: LiftChallengeState) => void;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onAllSolved: () => void;
}

type CraneDrag =
  | null
  | { type: 'cable'; x: number; y: number }
  | { type: 'core'; x: number; y: number }
  | { type: 'trolley'; offX: number }
  | { type: 'hoist'; offY: number };

const CONTAINER_MASS_KG = 120;
const FLOOR_CONTAINER_Y = 398;
const TRAY_CABLE = { x: 112, y: 392 };
const TRAY_CORE = { x: 112, y: 458 };
const JUNCTION_TOP = { x: 112, y: 122 };
const JUNCTION_BOT = { x: 112, y: 210 };
const STORAGE_BAY_X = 760;

export function mountLiftChallenge(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: LiftChallengeOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/electromagnetic_workbench.png');
  const orderCache = new QuestionOrderCache();
  const init = opts.initialState;

  let faultInspected = init?.faultInspected ?? false;
  let leadRepaired = init?.leadRepaired ?? false;
  let coreInstalled = init?.coreInstalled ?? false;
  let coilTurns = init?.coilTurns ?? 20; // 20 | 40 | 60
  let currentLevel: 1 | 2 | 3 = init?.currentLevel ?? 1; // 1=Low, 2=Med, 3=High
  let powerOn = init?.powerOn ?? false;

  let craneX = init?.craneX ?? 340;
  let hoistLen = init?.hoistLen ?? 96; // 78 (raised) .. 212 (lowered to container)
  let containerX = init?.containerX ?? 340;
  let containerY = init?.containerY ?? FLOOR_CONTAINER_Y;
  let containerVy = 0;
  let containerAttached = init?.containerAttached ?? false;
  let containerDelivered = init?.containerDelivered ?? false;
  let stage: LiftChallengeState['stage'] = init?.stage ?? 'inspect';

  let drag: CraneDrag = null;
  let weakFeedbackTimer = 0;
  let simTime = 0;
  let lastTs = 0;
  const keysDown = new Set<string>();

  function magnetBottomY(): number {
    return 96 + hoistLen + 68;
  }

  function computeLiftCapacityKg(): number {
    if (!leadRepaired || !powerOn) return 0;
    const coreMult = coreInstalled ? 1.0 : 0.22;
    return Math.round(coilTurns * currentLevel * 1.15 * coreMult);
  }

  function emitState(): void {
    opts.onStateChange?.({
      faultInspected,
      leadRepaired,
      coreInstalled,
      coilTurns,
      currentLevel,
      powerOn,
      craneX,
      hoistLen,
      containerX,
      containerY,
      containerAttached,
      containerDelivered,
      stage,
    });
  }

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="ml-badge">STEP 1: INSPECT FAULT</span>
          <span id="ml-obj">Inspect the sparking power junction box and crane drum to diagnose why the lift is offline!</span>
        </div>
        <div class="bw-top-actions">
          <span style="font-size:13px; color:#ffd27d; font-weight:700;">LOAD: 120 kg STEEL CONTAINER</span>
        </div>
      </div>

      <div class="bw-stage-wrap" id="ml-stage-wrap">
        <canvas class="bw-canvas" id="ml-canvas" role="img" aria-label="Interactive industrial magnetic lifting crane station with repair parts, control console, overhead gantry track, and 120 kg steel research container"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-patel" id="ml-portrait">${portraitImgHtml('patel', 'Dr. Samira Patel')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-patel" id="ml-speaker">DR. SAMIRA PATEL</div>
          <p class="bw-dialogue-msg" id="ml-msg"></p>
          <div class="bw-choices-row" id="ml-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="ml-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">Drag <strong>Cable &amp; Iron Core</strong> to repair • Drag <strong>Crane Trolley</strong> (←/→) &amp; <strong>Magnet Drum</strong> (↑/↓) • Click <strong>Control Station</strong> (Turns/Current/Switch) • Keys: <strong>1</strong> Cable, <strong>2</strong> Core, <strong>Space</strong> Magnet Switch</span>
    <button class="sq-btn sq-btn-success" id="ml-finish" type="button" style="display:none;">Restore Electromagnetic Lab ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#ml-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#ml-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#ml-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#ml-obj') as HTMLElement;
  const portraitEl = bodyEl.querySelector('#ml-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#ml-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#ml-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#ml-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#ml-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#ml-finish') as HTMLButtonElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function setDialogue(speaker: 'patel' | 'nova', text: string): void {
    const isPatel = speaker === 'patel';
    portraitEl.className = `bw-portrait ${isPatel ? 'speaker-patel' : 'speaker-nova'}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isPatel ? 'Dr. Samira Patel' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isPatel ? 'speaker-patel' : ''}`;
    speakerEl.textContent = isPatel ? 'DR. SAMIRA PATEL' : 'NOVA';
    msgEl.textContent = text;
  }

  function renderDock(): void {
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';
    emitState();

    if (stage === 'inspect') {
      badgeEl.textContent = 'STEP 1: INSPECT SYSTEM';
      objEl.textContent = 'Click the sparking fault on the left power junction box to inspect the damaged system!';
      setDialogue(
        'patel',
        'Our industrial magnetic lifting crane is completely offline! First, inspect the sparking electrical junction box on the left wall to diagnose what failed during the blackout.'
      );
    } else if (stage === 'repair') {
      const doneCount = (leadRepaired ? 1 : 0) + (coreInstalled ? 1 : 0);
      badgeEl.textContent = `STEP 2: HANDS-ON REPAIR (${doneCount}/2)`;
      const todo: string[] = [];
      if (!leadRepaired) todo.push('Drag the Replacement Cable from the Parts Tray onto the broken junction gap');
      if (!coreInstalled) todo.push('Drag the Iron Core from the Parts Tray up into the crane coil drum');
      objEl.textContent = todo.join(' • ');
      setDialogue(
        'patel',
        `Diagnostic confirmed: the main power cable snapped AND the iron core was removed for service! ${todo.join(' Then ')}. (Keyboard: 1 = Cable, 2 = Iron Core.)`
      );
      if (leadRepaired && coreInstalled) {
        stage = 'operate';
        renderDock();
      }
    } else if (stage === 'operate') {
      const cap = computeLiftCapacityKg();
      badgeEl.textContent = 'STEP 3: CONFIGURE & OPERATE CRANE';
      if (containerAttached) {
        if (Math.abs(containerX - STORAGE_BAY_X) < 70) {
          objEl.textContent = 'Over the Storage Bay! Flip the physical MAGNET switch OFF to release the container!';
          setDialogue(
            'patel',
            'Right over the Target Storage Bay! Flip the physical MAGNET switch OFF on the Control Station (or press Space) to cut current and set the 120 kg container down safely!'
          );
        } else {
          objEl.textContent = 'Container lifted! Drag the overhead crane trolley right over the Target Storage Bay!';
          setDialogue(
            'nova',
            `AWESOME!! Your ${cap} kg electromagnet locked onto the 120 kg steel container! Raise the drum if needed and drag the crane trolley across the gantry rail to the Target Storage Bay on the right!`
          );
        }
      } else if (weakFeedbackTimer > 0 && powerOn && cap < CONTAINER_MASS_KG) {
        objEl.textContent = `Too weak (${cap} kg < 120 kg)! Increase Coil Turns or Current on the Control Station!`;
        setDialogue(
          'nova',
          `The electromagnet only pulled with ${cap} kg of force—the 120 kg steel container stayed on the platform! Apply what you discovered in Scene 3: increase Coil Turns or Current on the Control Station, lower the drum close to the container, and try again!`
        );
      } else {
        objEl.textContent = 'Tune Turns & Current on the Control Station, lower the drum onto the container, and flip Magnet ON!';
        setDialogue(
          'patel',
          'Hardware repaired! Now engineer the electromagnet strength on the right Control Station (Turns & Current) to exceed 120 kg, drag the magnet drum down onto the container, and flip the physical Magnet Switch ON!'
        );
      }
    } else if (stage === 'explain') {
      badgeEl.textContent = 'STEP 4: ENGINEERING EXPLANATION';
      objEl.textContent = 'Why do engineers use an electromagnet instead of a permanent magnet for this crane?';
      setDialogue(
        'patel',
        'The 120 kg steel research container is safely in the Storage Bay! Before we bring the lab back online, explain why an electromagnet is essential for this lifting system.'
      );
      const optsList = [
        {
          label:
            'An electromagnet can be switched ON to lift steel loads, engineered to sufficient strength (iron core, coil turns, current), and switched OFF to release the load.',
          correct: true,
        },
        {
          label: 'An electromagnet lifts non-magnetic plastic and wooden crates without needing electric current.',
          correct: false,
        },
        {
          label: 'An electromagnet stays permanently magnetized even after power is shut off.',
          correct: false,
        },
      ];
      orderCache.getOrder('em_lift_explain', optsList, (o) => o.correct).forEach((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = o.label;
        b.addEventListener('click', () => {
          if (o.correct) {
            opts.audio.playSfx('powerup', 'Magnetic Lift Engineering Challenge solved!');
            opts.onUnlockJournal(
              [],
              ['current_magnetic_field', 'electromagnet_strength', 'electromagnetic_induction_concept'],
              ['disc_em_lift']
            );
            opts.onSetMastery('current_magnetic_field', 'mastered');
            opts.onSetMastery('electromagnet_strength', 'mastered');
            opts.onSetMastery('electromagnetic_induction_concept', 'mastered');
            stage = 'done';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'Remember how you released the container into the Storage Bay! A permanent magnet would never let go—an electromagnet switches ON and OFF by controlling electric current!'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else {
      badgeEl.textContent = '★ MAGNETIC LIFT RESTORED';
      objEl.textContent = 'Electromagnetic Research Laboratory is ready for full power!';
      setDialogue(
        'patel',
        'Outstanding engineering! Click "Restore Electromagnetic Lab" to bring all systems online and claim your Electromagnetic Engineer badge!'
      );
      finishBtn.style.display = 'inline-flex';
    }
  }

  function tryAttachOrRelease(): void {
    const cap = computeLiftCapacityKg();
    const closeHoriz = Math.abs(craneX - containerX) < 58;
    const closeVert = Math.abs(magnetBottomY() - (containerY - 40)) < 48;

    if (powerOn && !containerAttached && !containerDelivered && closeHoriz && closeVert) {
      if (cap >= CONTAINER_MASS_KG) {
        containerAttached = true;
        opts.audio.playSfx('powerup', 'Electromagnet clamped onto 120 kg steel container!');
        renderDock();
      } else {
        weakFeedbackTimer = 4.0;
        opts.audio.playSfx('error', `Insufficient lifting force (${cap} kg < 120 kg)`);
        renderDock();
      }
    } else if (!powerOn && containerAttached) {
      containerAttached = false;
      containerVy = 30;
      opts.audio.playSfx('switch', 'Electromagnet switched OFF — releasing steel container');
      renderDock();
    }
  }

  function toggleMagnetSwitch(): void {
    if (!leadRepaired) {
      opts.audio.playSfx('error');
      setDialogue('nova', 'The power cable is broken! Repair the power cable first so electric current can reach the crane.');
      return;
    }
    powerOn = !powerOn;
    opts.audio.playSfx('switch', powerOn ? 'Crane electromagnet energized!' : 'Crane electromagnet switched OFF');
    tryAttachOrRelease();
    renderDock();
  }

  finishBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onAllSolved();
  });

  // Control station coordinates on right side of workbench
  const CTRL_X = 918;
  const CTRL_Y = 128;

  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);

    // 1. Inspect sparking fault on left junction box
    if (stage === 'inspect' && Math.hypot(pt.x - 112, pt.y - 166) < 62) {
      faultInspected = true;
      stage = 'repair';
      opts.audio.playSfx('blip', 'Fault diagnosed: broken power cable & missing iron core');
      renderDock();
      return;
    }

    // 2. Drag replacement cable from parts tray
    if (faultInspected && !leadRepaired && Math.hypot(pt.x - TRAY_CABLE.x, pt.y - TRAY_CABLE.y) < 46) {
      drag = { type: 'cable', x: pt.x, y: pt.y };
      canvas.classList.add('dragging');
      canvas.setPointerCapture?.(e.pointerId);
      return;
    }

    // 3. Drag iron core from parts tray
    if (faultInspected && !coreInstalled && Math.hypot(pt.x - TRAY_CORE.x, pt.y - TRAY_CORE.y) < 46) {
      drag = { type: 'core', x: pt.x, y: pt.y };
      canvas.classList.add('dragging');
      canvas.setPointerCapture?.(e.pointerId);
      return;
    }

    // 4. Control Station interactions (right console)
    if (stage === 'operate') {
      // Coil turns selector notches (CTRL_X + 18..154, CTRL_Y + 72..106)
      if (pt.x >= CTRL_X + 12 && pt.x <= CTRL_X + 162 && pt.y >= CTRL_Y + 66 && pt.y <= CTRL_Y + 110) {
        coilTurns = coilTurns === 20 ? 40 : coilTurns === 40 ? 60 : 20;
        opts.audio.playSfx('click', `Crane coil windings set to ${coilTurns} turns`);
        tryAttachOrRelease();
        renderDock();
        return;
      }
      // Current dial selector (CTRL_X + 12..162, CTRL_Y + 126..170)
      if (pt.x >= CTRL_X + 12 && pt.x <= CTRL_X + 162 && pt.y >= CTRL_Y + 124 && pt.y <= CTRL_Y + 168) {
        currentLevel = currentLevel === 1 ? 2 : currentLevel === 2 ? 3 : 1;
        opts.audio.playSfx('click', `Power supply current level: ${currentLevel === 1 ? 'Low' : currentLevel === 2 ? 'Med' : 'High'}`);
        tryAttachOrRelease();
        renderDock();
        return;
      }
      // Physical Magnet Knife Switch on Control Station (CTRL_X + 86, CTRL_Y + 216)
      if (Math.hypot(pt.x - (CTRL_X + 86), pt.y - (CTRL_Y + 216)) < 54) {
        toggleMagnetSwitch();
        return;
      }

      // 5. Drag Overhead Crane Trolley horizontally along gantry rail
      if (Math.abs(pt.x - craneX) < 62 && Math.abs(pt.y - 84) < 36) {
        drag = { type: 'trolley', offX: craneX - pt.x };
        canvas.classList.add('dragging');
        canvas.setPointerCapture?.(e.pointerId);
        return;
      }

      // 6. Drag Electromagnet Drum vertically (hoist) OR horizontally
      const drumCenterY = 96 + hoistLen + 34;
      if (Math.abs(pt.x - craneX) < 76 && Math.abs(pt.y - drumCenterY) < 48) {
        drag = { type: 'hoist', offY: hoistLen - pt.y };
        canvas.classList.add('dragging');
        canvas.setPointerCapture?.(e.pointerId);
        return;
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (drag.type === 'cable' || drag.type === 'core') {
      drag.x = pt.x;
      drag.y = pt.y;
    } else if (drag.type === 'trolley') {
      craneX = clamp(pt.x + drag.offX, 240, 815);
    } else if (drag.type === 'hoist') {
      hoistLen = clamp(pt.y + drag.offY, 76, 198);
      // Also allow gentle horizontal nudge while dragging drum
      craneX = clamp(craneX + (pt.x - craneX) * 0.14, 240, 815);
    }
  });

  const endDrag = () => {
    if (!drag) return;
    const drumCenterY = 96 + hoistLen + 34;
    if (drag.type === 'cable') {
      if (Math.hypot(drag.x - 112, drag.y - 166) < 75) {
        leadRepaired = true;
        opts.audio.playSfx('wire', 'Replacement heavy-gauge power cable installed!');
        renderDock();
      }
    } else if (drag.type === 'core') {
      if (Math.hypot(drag.x - craneX, drag.y - drumCenterY) < 90) {
        coreInstalled = true;
        opts.audio.playSfx('click', 'Ferromagnetic iron core locked inside crane coil!');
        renderDock();
      }
    } else if (drag.type === 'trolley' || drag.type === 'hoist') {
      tryAttachOrRelease();
      emitState();
    }
    drag = null;
    canvas.classList.remove('dragging');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // Keyboard accessibility
  const onKeyDown = (e: KeyboardEvent) => {
    if (!document.body.contains(canvas)) {
      window.removeEventListener('keydown', onKeyDown);
      return;
    }
    if (e.key === '1') {
      if (stage === 'inspect') {
        faultInspected = true;
        stage = 'repair';
      }
      if (!leadRepaired) {
        leadRepaired = true;
        opts.audio.playSfx('wire', 'Replacement power cable installed!');
        renderDock();
      }
    } else if (e.key === '2') {
      if (stage === 'inspect') {
        faultInspected = true;
        stage = 'repair';
      }
      if (!coreInstalled) {
        coreInstalled = true;
        opts.audio.playSfx('click', 'Iron core installed!');
        renderDock();
      }
    } else if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') {
      e.preventDefault();
      if (stage === 'inspect') {
        faultInspected = true;
        stage = 'repair';
        renderDock();
      } else if (stage === 'operate') {
        toggleMagnetSwitch();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysDown.add('left');
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysDown.add('right');
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysDown.add('up');
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keysDown.add('down');
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysDown.delete('left');
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysDown.delete('right');
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysDown.delete('up');
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keysDown.delete('down');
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
    if (weakFeedbackTimer > 0) weakFeedbackTimer = Math.max(0, weakFeedbackTimer - dt);

    // Keyboard crane movement
    if (stage === 'operate') {
      const moved = keysDown.size > 0;
      if (keysDown.has('left')) craneX = clamp(craneX - 240 * dt, 240, 815);
      if (keysDown.has('right')) craneX = clamp(craneX + 240 * dt, 240, 815);
      if (keysDown.has('up')) hoistLen = clamp(hoistLen - 180 * dt, 76, 198);
      if (keysDown.has('down')) hoistLen = clamp(hoistLen + 180 * dt, 76, 198);
      if (moved) tryAttachOrRelease();
    }

    // Container physics: follow magnet when attached, else fall to platform under gravity
    if (containerAttached) {
      const targetX = craneX;
      const targetY = Math.min(FLOOR_CONTAINER_Y, magnetBottomY() + 44);
      const k = isReducedMotion() ? 1 : clamp(dt * 14, 0, 1);
      containerX += (targetX - containerX) * k;
      containerY += (targetY - containerY) * k;
      containerVy = 0;
      // Update dock guidance once student moves container over storage bay
      if (stage === 'operate' && Math.abs(containerX - STORAGE_BAY_X) < 70 && !objEl.textContent?.includes('Storage Bay! Flip')) {
        renderDock();
      }
    } else if (containerY < FLOOR_CONTAINER_Y) {
      containerVy += 720 * dt;
      containerY += containerVy * dt;
      if (containerY >= FLOOR_CONTAINER_Y) {
        containerY = FLOOR_CONTAINER_Y;
        containerVy = 0;
        if (stage === 'operate' && Math.abs(containerX - STORAGE_BAY_X) < 85 && !containerDelivered) {
          containerDelivered = true;
          stage = 'explain';
          opts.audio.playSfx('powerup', '120 kg container safely delivered to Storage Bay!');
          renderDock();
        }
      }
    }

    const cap = computeLiftCapacityKg();
    const drumTopY = 96 + hoistLen;
    const drumCenterY = drumTopY + 34;

    vp.beginFrame();
    const ctx = vp.ctx;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.28);

    // Overhead Industrial Gantry I-Beam Rail
    drawRoundRect(ctx, 195, 52, 690, 26, 5);
    ctx.fillStyle = '#243c54';
    ctx.fill();
    ctx.strokeStyle = '#6585a3';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Rail rivets
    ctx.fillStyle = '#8aa8c4';
    for (let rx = 215; rx <= 865; rx += 50) {
      ctx.beginPath();
      ctx.arc(rx, 65, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Left Industrial Power Supply & Faulty Junction Box
    drawRoundRect(ctx, 36, 52, 152, 268, 12);
    ctx.fillStyle = 'rgba(11, 27, 46, 0.92)';
    ctx.fill();
    ctx.strokeStyle = leadRepaired ? '#42e89d' : '#ff6b7a';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText('CRANE POWER BUS', 112, 74);

    // Power junction terminals
    drawWireSegment(ctx, 112, 86, 112, JUNCTION_TOP.y, leadRepaired && powerOn, false, simTime, false, powerOn ? 1 : 0);
    drawWireSegment(ctx, 112, JUNCTION_BOT.y, 112, 294, leadRepaired && powerOn, false, simTime, false, powerOn ? 1 : 0);
    if (leadRepaired) {
      drawWireSegment(ctx, JUNCTION_TOP.x, JUNCTION_TOP.y, JUNCTION_BOT.x, JUNCTION_BOT.y, powerOn, false, simTime, false, powerOn ? 1 : 0);
    } else {
      drawWireSegment(ctx, JUNCTION_TOP.x, JUNCTION_TOP.y, JUNCTION_BOT.x, JUNCTION_BOT.y, false, true, simTime, false, 0);
      if (stage === 'inspect') {
        ctx.font = '700 11px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#ffd27d';
        ctx.fillText('CLICK TO INSPECT', 112, 246);
      }
    }
    drawBindingPost(ctx, JUNCTION_TOP.x, JUNCTION_TOP.y, leadRepaired && powerOn, faultInspected && !leadRepaired);
    drawBindingPost(ctx, JUNCTION_BOT.x, JUNCTION_BOT.y, leadRepaired && powerOn, faultInspected && !leadRepaired);

    // Parts Tray (Lower Left) for Replacement Cable & Iron Core
    drawRoundRect(ctx, 36, 336, 152, 162, 12);
    ctx.fillStyle = 'rgba(10, 26, 44, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.4)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.fillText('REPAIR PARTS TRAY', 112, 358);

    // Draggable Replacement Cable in tray
    if (!leadRepaired) {
      const cx = drag?.type === 'cable' ? drag.x : TRAY_CABLE.x;
      const cy = drag?.type === 'cable' ? drag.y : TRAY_CABLE.y;
      drawRoundRect(ctx, cx - 50, cy - 16, 100, 32, 8);
      ctx.fillStyle = '#183652';
      ctx.fill();
      ctx.strokeStyle = faultInspected ? '#ffd27d' : '#587996';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 38, cy);
      ctx.lineTo(cx + 38, cy);
      ctx.strokeStyle = '#ffae63';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#eef7ff';
      ctx.fillText('POWER CABLE', cx, cy + 26);
    } else {
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#42e89d';
      ctx.fillText('✓ CABLE INSTALLED', TRAY_CABLE.x, TRAY_CABLE.y + 4);
    }

    // Draggable Iron Core in tray
    if (!coreInstalled) {
      const ix = drag?.type === 'core' ? drag.x : TRAY_CORE.x;
      const iy = drag?.type === 'core' ? drag.y : TRAY_CORE.y;
      const ig = ctx.createLinearGradient(ix - 42, iy - 12, ix - 42, iy + 12);
      ig.addColorStop(0, '#d8e6f2');
      ig.addColorStop(0.5, '#7c93aa');
      ig.addColorStop(1, '#394c5e');
      drawRoundRect(ctx, ix - 42, iy - 12, 84, 24, 6);
      ctx.fillStyle = ig;
      ctx.fill();
      ctx.strokeStyle = faultInspected ? '#ffd27d' : '#9ebbd4';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#eef7ff';
      ctx.fillText('IRON CORE', ix, iy + 26);
    } else {
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#42e89d';
      ctx.fillText('✓ CORE INSTALLED', TRAY_CORE.x, TRAY_CORE.y + 4);
    }

    // Flexible power feed from Power Bus to Crane Trolley
    ctx.save();
    ctx.strokeStyle = leadRepaired ? (powerOn ? '#38e0f5' : '#42e89d') : '#ff6b7a';
    ctx.lineWidth = 3.5;
    ctx.setLineDash(leadRepaired ? [] : [6, 6]);
    ctx.beginPath();
    ctx.moveTo(188, 92);
    ctx.quadraticCurveTo((188 + craneX) * 0.5, 138, craneX - 36, drumTopY + 12);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Overhead Crane Trolley (draggable horizontally)
    drawRoundRect(ctx, craneX - 48, 72, 96, 30, 6);
    ctx.fillStyle = drag?.type === 'trolley' ? '#49739c' : '#315273';
    ctx.fill();
    ctx.strokeStyle = stage === 'operate' ? '#ffd27d' : '#7ba0c2';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Wheels
    ctx.fillStyle = '#b4cde3';
    ctx.beginPath();
    ctx.arc(craneX - 28, 76, 5, 0, Math.PI * 2);
    ctx.arc(craneX + 28, 76, 5, 0, Math.PI * 2);
    ctx.fill();

    // Steel Hoist Cables
    ctx.strokeStyle = '#9ebbd4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(craneX - 24, 102);
    ctx.lineTo(craneX - 24, drumTopY);
    ctx.moveTo(craneX + 24, 102);
    ctx.lineTo(craneX + 24, drumTopY);
    ctx.stroke();

    // Electromagnet Drum Housing (draggable vertically)
    drawRoundRect(ctx, craneX - 66, drumTopY, 132, 68, 10);
    ctx.fillStyle = coreInstalled ? '#56708a' : '#16283b';
    ctx.fill();
    ctx.strokeStyle = powerOn && leadRepaired ? '#38e0f5' : drag?.type === 'hoist' ? '#ffd27d' : '#c87338';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Copper coil windings on drum
    const visWindings = Math.round(coilTurns / 4);
    for (let i = 0; i < visWindings; i++) {
      const wy = drumTopY + 10 + (i * 48) / Math.max(1, visWindings);
      ctx.strokeStyle = powerOn && leadRepaired ? '#ffd27d' : '#c87338';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(craneX - 60, wy);
      ctx.lineTo(craneX + 60, wy);
      ctx.stroke();
    }
    if (!coreInstalled) {
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ff9aa4';
      ctx.textAlign = 'center';
      ctx.fillText('MISSING CORE', craneX, drumCenterY + 4);
    }

    // Active magnetic field glow beneath drum
    if (powerOn && leadRepaired && cap > 0) {
      const grad = ctx.createRadialGradient(craneX, drumTopY + 74, 8, craneX, drumTopY + 74, 78);
      grad.addColorStop(0, 'rgba(56, 224, 245, 0.45)');
      grad.addColorStop(1, 'rgba(56, 224, 245, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(craneX, drumTopY + 74, 78, 0, Math.PI * 2);
      ctx.fill();
    }

    // Industrial Floor & Target Storage Bay Pad
    drawRoundRect(ctx, 200, 446, 685, 28, 6);
    ctx.fillStyle = '#142b42';
    ctx.fill();
    ctx.strokeStyle = '#3b5c7d';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Target Storage Bay Pad (Right)
    drawRoundRect(ctx, STORAGE_BAY_X - 88, 434, 176, 18, 5);
    ctx.fillStyle = containerDelivered ? '#167a56' : 'rgba(255, 183, 66, 0.28)';
    ctx.fill();
    ctx.strokeStyle = containerDelivered ? '#42e89d' : '#ffb742';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = containerDelivered ? '#42e89d' : '#ffd27d';
    ctx.textAlign = 'center';
    ctx.fillText('TARGET STORAGE BAY', STORAGE_BAY_X, 492);

    // 120 kg Riveted Steel Research Container
    const shudder =
      weakFeedbackTimer > 0 && powerOn && !containerAttached && !isReducedMotion()
        ? Math.sin(simTime * 38) * 3
        : 0;
    const cxDraw = containerX + shudder;
    drawRoundRect(ctx, cxDraw - 68, containerY - 40, 136, 86, 9);
    const contG = ctx.createLinearGradient(0, containerY - 40, 0, containerY + 46);
    contG.addColorStop(0, '#365e85');
    contG.addColorStop(0.5, '#244566');
    contG.addColorStop(1, '#162d45');
    ctx.fillStyle = contG;
    ctx.fill();
    ctx.strokeStyle = containerAttached ? '#38e0f5' : '#8ea7bf';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#eef7ff';
    ctx.textAlign = 'center';
    ctx.fillText('STEEL RESEARCH', cxDraw, containerY - 8);
    ctx.fillText('CONTAINER', cxDraw, containerY + 10);
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.fillText('120 kg', cxDraw, containerY + 34);

    // Right-Side Industrial Control Station Console
    drawRoundRect(ctx, CTRL_X, CTRL_Y - 76, 174, 374, 14);
    ctx.fillStyle = 'rgba(8, 22, 38, 0.94)';
    ctx.fill();
    ctx.strokeStyle = cap >= CONTAINER_MASS_KG ? '#42e89d' : 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText('CONTROL STATION', CTRL_X + 87, CTRL_Y - 50);

    // Lift Capacity Gauge
    drawRoundRect(ctx, CTRL_X + 14, CTRL_Y - 36, 146, 68, 8);
    ctx.fillStyle = '#061220';
    ctx.fill();
    ctx.strokeStyle = cap >= CONTAINER_MASS_KG ? '#42e89d' : '#ffb742';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ebbd4';
    ctx.fillText('LIFT FORCE', CTRL_X + 87, CTRL_Y - 18);
    ctx.font = '700 22px "Chakra Petch", sans-serif';
    ctx.fillStyle = cap >= CONTAINER_MASS_KG ? '#42e89d' : '#ffd27d';
    ctx.fillText(`${cap} kg`, CTRL_X + 87, CTRL_Y + 8);
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = cap >= CONTAINER_MASS_KG ? '#42e89d' : '#ff9aa4';
    ctx.fillText(cap >= CONTAINER_MASS_KG ? '≥ 120 kg READY' : 'NEED ≥ 120 kg', CTRL_X + 87, CTRL_Y + 26);

    // Coil Turns Selector Panel
    drawRoundRect(ctx, CTRL_X + 14, CTRL_Y + 66, 146, 44, 8);
    ctx.fillStyle = '#13304d';
    ctx.fill();
    ctx.strokeStyle = stage === 'operate' ? '#38e0f5' : '#4a6885';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.fillText('COIL WINDINGS (CLICK)', CTRL_X + 87, CTRL_Y + 82);
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.fillText(`${coilTurns} TURNS`, CTRL_X + 87, CTRL_Y + 102);

    // Current Level Selector Panel
    drawRoundRect(ctx, CTRL_X + 14, CTRL_Y + 124, 146, 44, 8);
    ctx.fillStyle = '#13304d';
    ctx.fill();
    ctx.strokeStyle = stage === 'operate' ? '#38e0f5' : '#4a6885';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.fillText('POWER CURRENT (CLICK)', CTRL_X + 87, CTRL_Y + 140);
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    const currLabel = currentLevel === 1 ? 'LOW (1.5A)' : currentLevel === 2 ? 'MED (3.0A)' : 'HIGH (4.5A)';
    ctx.fillText(currLabel, CTRL_X + 87, CTRL_Y + 160);

    // Physical Magnet Switch on Control Station
    drawKnifeSwitch(ctx, CTRL_X + 87, CTRL_Y + 216, powerOn, 0, powerOn && leadRepaired, false);
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = powerOn ? '#42e89d' : '#ffb742';
    ctx.fillText(powerOn ? 'MAGNET: ON' : 'MAGNET: OFF (CLICK)', CTRL_X + 87, CTRL_Y + 252);

    vp.endFrame();
    requestAnimationFrame(renderFrame);
  }

  renderDock();
  requestAnimationFrame(renderFrame);
}
