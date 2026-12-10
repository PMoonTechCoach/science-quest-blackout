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

export interface BuildElectromagnetState {
  wireTurns: number;
  connPwrToCoil: boolean;
  connCoilToSwitch: boolean;
  connSwitchToPwr: boolean;
  switchClosed: boolean;
  scienceView: boolean;
  magX: number;
  magY: number;
  predictionChoice: string;
  testedPickupLow: boolean;
  testedDropOff: boolean;
  testedHigherTurns: boolean;
  stage: 'wrap_wire' | 'connect_circuit' | 'predict' | 'test_magnet' | 'compare_turns' | 'explain' | 'done';
}

export interface BuildElectromagnetOptions {
  audio: AudioManager;
  initialState?: Partial<BuildElectromagnetState>;
  onStateChange?: (state: BuildElectromagnetState) => void;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

interface PaperClip {
  id: number;
  restX: number;
  restY: number;
  restAngle: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  attached: boolean;
  attachOffX: number;
  attachOffY: number;
}

type DragMode =
  | null
  | { type: 'wrap'; pointerX: number; pointerY: number; lastSide: -1 | 0 | 1; halfWraps: number }
  | { type: 'wire'; wireId: 'pwr_coil' | 'coil_sw' | 'sw_pwr'; x: number; y: number }
  | { type: 'magnet'; offX: number; offY: number };

const DEFAULT_MAG_X = 560;
const DEFAULT_MAG_Y = 200;

export function mountBuildElectromagnet(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: BuildElectromagnetOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/electromagnetic_workbench.png');
  const orderCache = new QuestionOrderCache();
  const init = opts.initialState;

  let wireTurns = init?.wireTurns ?? 0; // 0 .. 30
  let connPwrToCoil = init?.connPwrToCoil ?? false;
  let connCoilToSwitch = init?.connCoilToSwitch ?? false;
  let connSwitchToPwr = init?.connSwitchToPwr ?? false;
  let switchClosed = init?.switchClosed ?? false;
  let scienceView = init?.scienceView ?? false;
  let magX = init?.magX ?? DEFAULT_MAG_X;
  let magY = init?.magY ?? DEFAULT_MAG_Y;
  let predictionChoice = init?.predictionChoice ?? '';
  let testedPickupLow = init?.testedPickupLow ?? false;
  let testedDropOff = init?.testedDropOff ?? false;
  let testedHigherTurns = init?.testedHigherTurns ?? false;
  let stage: BuildElectromagnetState['stage'] = init?.stage ?? 'wrap_wire';

  let drag: DragMode = null;
  let simTime = 0;
  let lastTs = 0;
  let wrapFlash = 0;
  const keysDown = new Set<string>();

  // Fixed equipment anchors
  const SPOOL_X = 165;
  const SPOOL_Y = 425;
  const PWR_X = 155;
  const PWR_Y = 148;
  const PWR_POS = { x: PWR_X + 74, y: PWR_Y - 14 };
  const PWR_NEG = { x: PWR_X + 74, y: PWR_Y + 26 };
  const SW_X = 210;
  const SW_Y = 285;
  const SW_LEFT = { x: SW_X - 44, y: SW_Y };
  const SW_RIGHT = { x: SW_X + 44, y: SW_Y };

  // 18 realistic steel paper clips resting in a visible pile on the right workbench mat
  const clips: PaperClip[] = Array.from({ length: 18 }, (_, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const jitterX = ((i * 19) % 15) - 7;
    const jitterY = ((i * 11) % 11) - 5;
    const rx = 715 + col * 48 + (row % 2) * 14 + jitterX;
    const ry = 382 + row * 28 + jitterY;
    const ra = (((i * 43) % 76) - 38) * (Math.PI / 180);
    return {
      id: i,
      restX: rx,
      restY: ry,
      restAngle: ra,
      x: rx,
      y: ry,
      vx: 0,
      vy: 0,
      angle: ra,
      attached: false,
      attachOffX: ((i % 9) - 4) * 24 + (((i * 7) % 9) - 4),
      attachOffY: 28 + Math.floor(i / 9) * 18 + (i % 2) * 5,
    };
  });

  function coilLeftTerm(): { x: number; y: number } {
    return { x: magX - 115, y: magY - 18 };
  }
  function coilRightTerm(): { x: number; y: number } {
    return { x: magX + 115, y: magY + 18 };
  }

  function circuitComplete(): boolean {
    return wireTurns >= 10 && connPwrToCoil && connCoilToSwitch && connSwitchToPwr;
  }

  function isActive(): boolean {
    return circuitComplete() && switchClosed;
  }

  function maxLiftCapacity(): number {
    if (!isActive()) return 0;
    // Scientifically consistent: more turns -> stronger magnetic field -> more clips lifted
    return clamp(Math.round(wireTurns * 0.56), 0, clips.length);
  }

  function attachedCount(): number {
    return clips.reduce((acc, c) => acc + (c.attached ? 1 : 0), 0);
  }

  function emitState(): void {
    opts.onStateChange?.({
      wireTurns,
      connPwrToCoil,
      connCoilToSwitch,
      connSwitchToPwr,
      switchClosed,
      scienceView,
      magX,
      magY,
      predictionChoice,
      testedPickupLow,
      testedDropOff,
      testedHigherTurns,
      stage,
    });
  }

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="be-badge">STEP 1: WRAP COPPER WIRE</span>
          <span id="be-obj">Drag wire from the copper spool up and down around the iron core to form coils!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn bw-sci-toggle" id="be-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="be-stage-wrap">
        <canvas class="bw-canvas" id="be-canvas" role="img" aria-label="Hands-on electromagnet construction workbench with iron core, copper wire spool, power supply, knife switch, connecting wires, and pile of metal paper clips"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-patel" id="be-portrait">${portraitImgHtml('patel', 'Dr. Samira Patel')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-patel" id="be-speaker">DR. SAMIRA PATEL</div>
          <p class="bw-dialogue-msg" id="be-msg"></p>
          <div class="bw-choices-row" id="be-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="be-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">Drag <strong>Wire Spool</strong> around core • Drag <strong>Leads</strong> to terminals • Flip <strong>Switch</strong> • Drag <strong>Electromagnet</strong> to clips • Keys: <strong>W</strong> Wrap, <strong>C</strong> Connect, <strong>Space</strong> Switch, <strong>Arrows</strong> Move, <strong>V</strong> Science View</span>
    <button class="sq-btn sq-btn-success" id="be-finish" type="button" style="display:none;">Continue to Controlled Investigation ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#be-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#be-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#be-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#be-obj') as HTMLElement;
  const sciBtn = bodyEl.querySelector('#be-sci') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#be-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#be-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#be-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#be-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#be-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#be-finish') as HTMLButtonElement;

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

  function renderDock(): void {
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';
    updateSciBtn();
    emitState();

    if (stage === 'wrap_wire') {
      badgeEl.textContent = `STEP 1: WRAP WIRE (${wireTurns}/10+ TURNS)`;
      objEl.textContent = 'Grab the copper wire from the spool and drag up & down around the iron core!';
      setDialogue(
        'patel',
        wireTurns === 0
          ? 'Let’s construct a working electromagnet by hand! Grab the insulated copper wire from the spool on the lower left and drag it up and down across the iron core to wrap tight coils. (Keyboard: press W to wrap.)'
          : `Great wrapping—${wireTurns} turns so far! Keep dragging the wire over and under the iron core until you have at least 10 turns.`
      );
    } else if (stage === 'connect_circuit') {
      const count = (connPwrToCoil ? 1 : 0) + (connCoilToSwitch ? 1 : 0) + (connSwitchToPwr ? 1 : 0);
      badgeEl.textContent = `STEP 2: WIRE CIRCUIT (${count}/3)`;
      objEl.textContent = 'Drag the wire leads to snap onto the power supply, coil, and switch terminals!';
      setDialogue(
        'patel',
        `Nice tidy coil (${wireTurns} turns)! Remember: an electromagnet needs a complete conducting pathway for current to flow. Drag each glowing wire lead onto its matching terminal (${count}/3 connected). (Keyboard: press C.)`
      );
    } else if (stage === 'predict') {
      badgeEl.textContent = 'STEP 3: PREDICT';
      objEl.textContent = 'Predict what will happen when you close the switch and bring the coil near the paper clips!';
      setDialogue(
        'nova',
        'Your circuit is completely wired—but the knife switch is still OPEN so no current flows yet! Before you flip the switch, make a prediction: what will happen when you close the switch and move the electromagnet over the steel paper clips?'
      );
      const preds = [
        {
          id: 'lift_and_drop',
          label: 'Closing the switch magnetizes the iron core to attract clips; opening the switch drops them.',
        },
        {
          id: 'permanent',
          label: 'Once switched on, the iron nail will stay permanently magnetic even after the switch opens.',
        },
        {
          id: 'no_effect',
          label: 'Electric current only warms the wire and will not attract steel paper clips at all.',
        },
      ];
      orderCache.getOrder('em_build_pred', preds, (p) => p.id === 'lift_and_drop').forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = p.label;
        b.addEventListener('click', () => {
          opts.audio.playSfx('click');
          predictionChoice = p.id;
          stage = 'test_magnet';
          renderDock();
        });
        choicesEl.appendChild(b);
      });
    } else if (stage === 'test_magnet') {
      badgeEl.textContent = 'STEP 4: ACTIVATE & TEST';
      if (!switchClosed && !testedPickupLow) {
        objEl.textContent = 'Flip the physical knife switch CLOSED, then drag the electromagnet over the paper clips!';
        setDialogue(
          'patel',
          'Prediction logged! Now click the physical knife switch on the left to CLOSE the circuit (or press Space), then grab and drag your electromagnet right over the pile of steel paper clips!'
        );
      } else if (switchClosed && !testedPickupLow) {
        objEl.textContent = 'Current is flowing! Drag the electromagnet down to the pile of paper clips!';
        setDialogue(
          'nova',
          'The electromagnet is energized! Grab the iron core coil and drag it down toward the pile of steel paper clips on the right (or use Arrow keys) to test its magnetic pull!'
        );
      } else if (switchClosed && testedPickupLow) {
        objEl.textContent = 'Clips lifted! Now flip the knife switch OPEN to test what happens when current stops!';
        setDialogue(
          'nova',
          `WHOA!! You lifted ${attachedCount()} steel paper clips! Now click the physical knife switch to OPEN the circuit (or press Space) and watch what happens when current stops!`
        );
      }
    } else if (stage === 'compare_turns') {
      badgeEl.textContent = `STEP 5: COMPARE TURNS (${wireTurns}/24+)`;
      if (wireTurns < 24) {
        objEl.textContent = 'Drag more copper wire from the spool around the iron core (24+ turns), then test again!';
        setDialogue(
          'patel',
          predictionChoice === 'lift_and_drop'
            ? 'Your prediction matched the evidence! Opening the switch cut the current and dropped the clips. Now drag more wire from the spool around your iron core (to 24+ turns), close the switch, and drag it over the clips to compare!'
            : 'Look at that evidence: opening the switch stopped the current and dropped the clips! Now test a new configuration—drag more wire from the spool around your iron core (to 24+ turns), flip the switch ON, and lift clips again!'
        );
      } else if (!testedHigherTurns) {
        objEl.textContent = 'Great coil! Flip the switch ON and drag your stronger electromagnet over the paper clips!';
        setDialogue(
          'patel',
          `You wrapped ${wireTurns} turns! Flip the knife switch CLOSED and drag the electromagnet over the paper clips to see how adding more coil turns changes its lifting strength!`
        );
      } else {
        objEl.textContent = `Stronger field! With ${wireTurns} turns you lifted more clips! Ready to explain why?`;
        setDialogue(
          'patel',
          `With ${wireTurns} turns of wire, your electromagnet attracted far more steel paper clips! Toggle Science View if you want to see the aligned magnetic domains in the iron core, then explain how it works.`
        );
        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'sq-btn sq-btn-primary';
        nextBtn.textContent = 'Explain Why It Works ▸';
        nextBtn.addEventListener('click', () => {
          opts.audio.playSfx('click');
          stage = 'explain';
          renderDock();
        });
        ctaEl.appendChild(nextBtn);
      }
    } else if (stage === 'explain') {
      badgeEl.textContent = 'STEP 6: EXPLAIN';
      objEl.textContent = 'How do the wire coil, electric current, and iron core work together?';
      setDialogue(
        'patel',
        'Based on what you built and tested on the workbench, which scientific explanation accurately describes how an electromagnet works?'
      );
      const options = [
        {
          label:
            'Electric current in each copper wire loop creates a magnetic field; wrapping more loops adds their fields together, and the iron core strongly amplifies the field—which turns off when the switch opens.',
          correct: true,
        },
        {
          label: 'The iron nail is always a strong permanent magnet; the copper wire and power supply do not affect its magnetism.',
          correct: false,
        },
        {
          label: 'Adding more wire turns weakens the electromagnet because the clips are farther from the power supply.',
          correct: false,
        },
      ];
      orderCache.getOrder('em_build_explain', options, (o) => o.correct).forEach((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = o.label;
        b.addEventListener('click', () => {
          if (o.correct) {
            opts.audio.playSfx('powerup', 'Electromagnet construction mastered!');
            opts.onUnlockJournal(
              ['electromagnet', 'wire_coil_turns', 'iron_core'],
              ['electromagnet_strength'],
              ['disc_em_build']
            );
            opts.onSetMastery('electromagnet_strength', 'introduced');
            stage = 'done';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'Think back to your hands-on tests! Opening the switch dropped the paper clips immediately, and wrapping MORE wire turns around the iron core lifted MORE clips!'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else {
      badgeEl.textContent = '★ ELECTROMAGNET BUILT';
      objEl.textContent = 'You constructed and tested a working switchable electromagnet!';
      setDialogue(
        'patel',
        'Outstanding hands-on engineering! Next, let’s run a controlled fair investigation to measure exactly how wire turns, electric current, and core material affect electromagnet strength.'
      );
      finishBtn.style.display = 'inline-flex';
    }
  }

  function addTurns(amount: number): void {
    if (wireTurns >= 30) return;
    const prev = wireTurns;
    wireTurns = clamp(wireTurns + amount, 0, 30);
    if (wireTurns !== prev) {
      wrapFlash = 1.0;
      opts.audio.playSfx('wire', `Wrapped ${wireTurns} copper turns around iron core`);
      if (stage === 'wrap_wire' && wireTurns >= 10) {
        stage = 'connect_circuit';
      }
      renderDock();
    }
  }

  function checkConnectionsComplete(): void {
    if (stage === 'connect_circuit' && circuitComplete()) {
      stage = 'predict';
    }
    renderDock();
  }

  function toggleSwitch(): void {
    if (!circuitComplete()) {
      opts.audio.playSfx('error');
      setDialogue('nova', 'Finish wrapping at least 10 turns and snapping all 3 wire connections first so current has a complete conducting path!');
      return;
    }
    if (stage === 'predict') {
      opts.audio.playSfx('error');
      setDialogue('nova', 'Make your prediction in the dock below before flipping the switch!');
      return;
    }
    switchClosed = !switchClosed;
    opts.audio.playSfx('switch', switchClosed ? 'Knife switch CLOSED — electromagnet energized!' : 'Knife switch OPEN — current stopped, magnetic attraction drops!');

    if (!switchClosed) {
      // Release attached clips so they fall back to workbench
      let droppedAny = false;
      for (const c of clips) {
        if (c.attached) {
          c.attached = false;
          c.vy = 25;
          c.vx = ((c.id % 5) - 2) * 18;
          droppedAny = true;
        }
      }
      if (droppedAny && stage === 'test_magnet' && testedPickupLow) {
        testedDropOff = true;
        stage = 'compare_turns';
      }
    }
    renderDock();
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

  // Pointer interaction: Wrap wire from spool, Drag connecting leads, Flip switch, Drag electromagnet
  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);

    // 1. Physical knife switch click
    if (Math.hypot(pt.x - SW_X, pt.y - SW_Y) < 52) {
      toggleSwitch();
      return;
    }

    // 2. Copper wire spool handle OR wrapping directly on core during wrap stages
    const canWrap = wireTurns < 30 && (stage === 'wrap_wire' || stage === 'compare_turns' || stage === 'test_magnet');
    if (canWrap && Math.hypot(pt.x - SPOOL_X, pt.y - SPOOL_Y) < 62) {
      drag = { type: 'wrap', pointerX: pt.x, pointerY: pt.y, lastSide: 0, halfWraps: 0 };
      canvas.classList.add('dragging');
      canvas.setPointerCapture?.(e.pointerId);
      return;
    }

    // 3. Draggable connecting wire leads (when wireTurns >= 10)
    if (wireTurns >= 10) {
      if (!connPwrToCoil && Math.hypot(pt.x - PWR_POS.x, pt.y - PWR_POS.y) < 34) {
        drag = { type: 'wire', wireId: 'pwr_coil', x: pt.x, y: pt.y };
        canvas.classList.add('dragging');
        canvas.setPointerCapture?.(e.pointerId);
        return;
      }
      const cr = coilRightTerm();
      if (!connCoilToSwitch && Math.hypot(pt.x - cr.x, pt.y - cr.y) < 34) {
        drag = { type: 'wire', wireId: 'coil_sw', x: pt.x, y: pt.y };
        canvas.classList.add('dragging');
        canvas.setPointerCapture?.(e.pointerId);
        return;
      }
      if (!connSwitchToPwr && Math.hypot(pt.x - SW_LEFT.x, pt.y - SW_LEFT.y) < 34) {
        drag = { type: 'wire', wireId: 'sw_pwr', x: pt.x, y: pt.y };
        canvas.classList.add('dragging');
        canvas.setPointerCapture?.(e.pointerId);
        return;
      }
    }

    // 4. Dragging the iron core / electromagnet
    if (Math.abs(pt.x - magX) < 135 && Math.abs(pt.y - magY) < 46) {
      if (stage === 'wrap_wire' || (stage === 'compare_turns' && wireTurns < 24 && !switchClosed)) {
        // Allow direct wrapping stroke right across the core too!
        const side: -1 | 1 = pt.y < magY ? -1 : 1;
        drag = { type: 'wrap', pointerX: pt.x, pointerY: pt.y, lastSide: side, halfWraps: 0 };
        canvas.classList.add('dragging');
        canvas.setPointerCapture?.(e.pointerId);
        return;
      }
      if (circuitComplete()) {
        drag = { type: 'magnet', offX: magX - pt.x, offY: magY - pt.y };
        canvas.classList.add('dragging');
        canvas.setPointerCapture?.(e.pointerId);
        return;
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);

    if (drag.type === 'wrap') {
      drag.pointerX = pt.x;
      drag.pointerY = pt.y;
      // Detect physical up-and-down wrapping sweeps across the iron core horizontal zone
      if (pt.x > magX - 135 && pt.x < magX + 135 && Math.abs(pt.y - magY) < 115) {
        const currentSide: -1 | 0 | 1 = pt.y < magY - 14 ? -1 : pt.y > magY + 14 ? 1 : 0;
        if (currentSide !== 0 && drag.lastSide !== 0 && currentSide !== drag.lastSide) {
          drag.halfWraps += 1;
          drag.lastSide = currentSide;
          if (drag.halfWraps >= 2) {
            drag.halfWraps = 0;
            addTurns(2); // 1 full up-and-down wrap stroke = +2 visible coils
          }
        } else if (currentSide !== 0 && drag.lastSide === 0) {
          drag.lastSide = currentSide;
        }
      }
    } else if (drag.type === 'wire') {
      drag.x = pt.x;
      drag.y = pt.y;
    } else if (drag.type === 'magnet') {
      magX = clamp(pt.x + drag.offX, 390, 930);
      magY = clamp(pt.y + drag.offY, 130, 355);
    }
  });

  const endDrag = () => {
    if (!drag) return;
    if (drag.type === 'wire') {
      const cl = coilLeftTerm();
      if (drag.wireId === 'pwr_coil' && Math.hypot(drag.x - cl.x, drag.y - cl.y) < 55) {
        connPwrToCoil = true;
        opts.audio.playSfx('wire', 'Connected Power (+) to Coil Left terminal');
        checkConnectionsComplete();
      } else if (drag.wireId === 'coil_sw' && Math.hypot(drag.x - SW_RIGHT.x, drag.y - SW_RIGHT.y) < 55) {
        connCoilToSwitch = true;
        opts.audio.playSfx('wire', 'Connected Coil Right terminal to Knife Switch');
        checkConnectionsComplete();
      } else if (drag.wireId === 'sw_pwr' && Math.hypot(drag.x - PWR_NEG.x, drag.y - PWR_NEG.y) < 55) {
        connSwitchToPwr = true;
        opts.audio.playSfx('wire', 'Connected Knife Switch to Power (−) terminal');
        checkConnectionsComplete();
      }
    } else if (drag.type === 'magnet') {
      emitState();
    }
    drag = null;
    canvas.classList.remove('dragging');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // Keyboard accessibility for Chromebooks
  const onKeyDown = (e: KeyboardEvent) => {
    if (!document.body.contains(canvas)) {
      window.removeEventListener('keydown', onKeyDown);
      return;
    }
    if (e.key === 'w' || e.key === 'W') {
      if (wireTurns < 30) addTurns(2);
    } else if (e.key === 'c' || e.key === 'C') {
      if (wireTurns >= 10) {
        if (!connPwrToCoil) {
          connPwrToCoil = true;
          opts.audio.playSfx('wire', 'Connected Power (+) to Coil Left terminal');
          checkConnectionsComplete();
        } else if (!connCoilToSwitch) {
          connCoilToSwitch = true;
          opts.audio.playSfx('wire', 'Connected Coil Right terminal to Knife Switch');
          checkConnectionsComplete();
        } else if (!connSwitchToPwr) {
          connSwitchToPwr = true;
          opts.audio.playSfx('wire', 'Connected Knife Switch to Power (−) terminal');
          checkConnectionsComplete();
        }
      }
    } else if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') {
      e.preventDefault();
      toggleSwitch();
    } else if (e.key === 'v' || e.key === 'V') {
      scienceView = !scienceView;
      updateSciBtn();
      emitState();
    } else if (e.key === 'ArrowLeft') keysDown.add('left');
    else if (e.key === 'ArrowRight') keysDown.add('right');
    else if (e.key === 'ArrowUp') keysDown.add('up');
    else if (e.key === 'ArrowDown') keysDown.add('down');
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') keysDown.delete('left');
    else if (e.key === 'ArrowRight') keysDown.delete('right');
    else if (e.key === 'ArrowUp') keysDown.delete('up');
    else if (e.key === 'ArrowDown') keysDown.delete('down');
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const ro = new ResizeObserver(() => vp.resize());
  ro.observe(stageWrap);

  function drawCurvedLead(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    active: boolean,
    flowDir: number
  ): void {
    const mx = (x1 + x2) * 0.5;
    const sag = Math.min(75, Math.hypot(x2 - x1, y2 - y1) * 0.22 + 18);
    const my = Math.max(y1, y2) + sag * 0.45;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 4);
    ctx.quadraticCurveTo(mx, my + 6, x2, y2 + 4);
    ctx.stroke();

    ctx.lineWidth = 6.5;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.strokeStyle = active ? '#aef7ff' : 'rgba(255,255,255,0.28)';
    ctx.stroke();

    if (active && scienceView && !isReducedMotion()) {
      for (let i = 0; i < 6; i++) {
        let t = ((simTime * 0.65 * flowDir + i / 6) % 1 + 1) % 1;
        const it = 1 - t;
        const px = it * it * x1 + 2 * it * t * mx + t * t * x2;
        const py = it * it * y1 + 2 * it * t * my + t * t * y2;
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = '#38e0f5';
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawPowerSupply(ctx: CanvasRenderingContext2D, active: boolean): void {
    ctx.save();
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    drawRoundRect(ctx, PWR_X - 78, PWR_Y - 46, 164, 102, 12);
    ctx.fill();

    // Brushed steel housing
    const bodyG = ctx.createLinearGradient(PWR_X - 80, PWR_Y - 50, PWR_X - 80, PWR_Y + 50);
    bodyG.addColorStop(0, '#2a4563');
    bodyG.addColorStop(0.5, '#172d45');
    bodyG.addColorStop(1, '#0d1d30');
    drawRoundRect(ctx, PWR_X - 80, PWR_Y - 50, 160, 100, 10);
    ctx.fillStyle = bodyG;
    ctx.fill();
    ctx.strokeStyle = active ? '#38e0f5' : '#6585a3';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Recessed voltage meter window
    drawRoundRect(ctx, PWR_X - 66, PWR_Y - 36, 94, 42, 6);
    ctx.fillStyle = '#071322';
    ctx.fill();
    ctx.strokeStyle = active ? '#42e89d' : '#355473';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.fillStyle = active ? '#42e89d' : '#ffd27d';
    ctx.textAlign = 'center';
    ctx.fillText('6.0V DC', PWR_X - 19, PWR_Y - 10);

    // Status LED
    ctx.beginPath();
    ctx.arc(PWR_X - 54, PWR_Y + 24, 6, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#42e89d' : '#ffb742';
    ctx.fill();
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'left';
    ctx.fillText('POWER SUPPLY', PWR_X - 42, PWR_Y + 28);

    // + and - binding posts
    drawBindingPost(ctx, PWR_POS.x, PWR_POS.y, active, wireTurns >= 10 && !connPwrToCoil);
    drawBindingPost(ctx, PWR_NEG.x, PWR_NEG.y, active, wireTurns >= 10 && !connSwitchToPwr);
    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ff7b88';
    ctx.textAlign = 'center';
    ctx.fillText('+', PWR_POS.x - 19, PWR_POS.y + 5);
    ctx.fillStyle = '#9ceeff';
    ctx.fillText('−', PWR_NEG.x - 19, PWR_NEG.y + 5);
    ctx.restore();
  }

  function drawCopperSpool(ctx: CanvasRenderingContext2D, highlight: boolean): void {
    ctx.save();
    ctx.translate(SPOOL_X, SPOOL_Y);
    if (highlight) {
      const pulse = 0.22 + Math.sin(simTime * 5) * 0.1;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 183, 66, ${pulse})`;
      ctx.fill();
    }
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(4, 38, 48, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bottom wooden flange
    const flangeG = ctx.createLinearGradient(-44, 0, 44, 0);
    flangeG.addColorStop(0, '#5a3a1e');
    flangeG.addColorStop(0.5, '#8c5d33');
    flangeG.addColorStop(1, '#472c15');
    drawRoundRect(ctx, -44, 22, 88, 14, 5);
    ctx.fillStyle = flangeG;
    ctx.fill();
    ctx.strokeStyle = '#c9935b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Wound copper wire core
    const wireG = ctx.createLinearGradient(-34, 0, 34, 0);
    wireG.addColorStop(0, '#7d3f18');
    wireG.addColorStop(0.45, '#e8904c');
    wireG.addColorStop(0.7, '#ffb97a');
    wireG.addColorStop(1, '#6b3210');
    drawRoundRect(ctx, -34, -22, 68, 44, 4);
    ctx.fillStyle = wireG;
    ctx.fill();
    // Individual wound wire grooves
    ctx.strokeStyle = 'rgba(84, 34, 8, 0.55)';
    ctx.lineWidth = 1.4;
    for (let wy = -16; wy <= 16; wy += 5) {
      ctx.beginPath();
      ctx.moveTo(-33, wy);
      ctx.lineTo(33, wy);
      ctx.stroke();
    }

    // Top wooden flange
    drawRoundRect(ctx, -44, -36, 88, 14, 5);
    ctx.fillStyle = flangeG;
    ctx.fill();
    ctx.strokeStyle = highlight ? '#ffd27d' : '#c9935b';
    ctx.lineWidth = highlight ? 2.2 : 1.4;
    ctx.stroke();

    // Free copper wire tail handle
    ctx.beginPath();
    ctx.moveTo(32, -8);
    ctx.quadraticCurveTo(56, -18, 52, -38);
    ctx.strokeStyle = '#ffae63';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(52, -38, 7, 0, Math.PI * 2);
    ctx.fillStyle = highlight ? '#ffd27d' : '#e8904c';
    ctx.fill();
    ctx.strokeStyle = '#fff3d1';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = highlight ? '#ffd27d' : '#9ebbd4';
    ctx.textAlign = 'center';
    ctx.fillText(highlight ? 'DRAG COPPER WIRE' : 'COPPER WIRE SPOOL', 0, 56);
    ctx.restore();
  }

  function renderFrame(ts: number): void {
    if (!document.body.contains(canvas)) {
      ro.disconnect();
      window.removeEventListener('keyup', onKeyUp);
      return;
    }
    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
    lastTs = ts;
    simTime += isReducedMotion() ? dt * 0.25 : dt;
    if (wrapFlash > 0) wrapFlash = Math.max(0, wrapFlash - dt * 2.5);

    // Keyboard movement of assembled electromagnet
    if (circuitComplete()) {
      const spd = 290 * dt;
      if (keysDown.has('left')) magX = clamp(magX - spd, 390, 930);
      if (keysDown.has('right')) magX = clamp(magX + spd, 390, 930);
      if (keysDown.has('up')) magY = clamp(magY - spd, 130, 355);
      if (keysDown.has('down')) magY = clamp(magY + spd, 130, 355);
    }

    const active = isActive();
    const maxCap = maxLiftCapacity();
    let currentAttached = attachedCount();
    let stageChanged = false;

    // Physical paper clip attraction & gravity simulation
    for (const c of clips) {
      if (c.attached) {
        if (!active) {
          c.attached = false;
          c.vy = 20;
        } else {
          const tx = magX + c.attachOffX;
          const ty = magY + c.attachOffY;
          const k = isReducedMotion() ? 1 : clamp(dt * 18, 0, 1);
          c.x += (tx - c.x) * k;
          c.y += (ty - c.y) * k;
          c.angle += (Math.PI / 2 - c.angle) * k;
        }
      } else {
        const dx = magX - c.x;
        const dy = magY + 18 - c.y;
        const dist = Math.hypot(dx, dy);
        // Magnetic pickup range scales slightly with coil turns
        const pickupRange = 135 + wireTurns * 2.2;
        if (active && currentAttached < maxCap && dist < pickupRange) {
          if (dist < 46) {
            c.attached = true;
            currentAttached++;
            opts.audio.playSfx('blip');
          } else {
            const pull = (460 + wireTurns * 14) / Math.max(40, dist);
            c.vx += (dx / dist) * pull * dt * 16;
            c.vy += (dy / dist) * pull * dt * 16;
            c.vx *= 0.88;
            c.vy *= 0.88;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.angle += (Math.atan2(dy, dx) - c.angle) * clamp(dt * 8, 0, 1);
          }
        } else {
          // Settle back onto the workbench mat with gravity
          if (c.y < c.restY - 1 || Math.abs(c.x - c.restX) > 2) {
            c.vy += 680 * dt;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            if (c.y >= c.restY) {
              c.y = c.restY;
              c.vy = -c.vy * 0.18;
              if (Math.abs(c.vy) < 18) c.vy = 0;
              c.vx *= 0.65;
            }
            c.x += (c.restX - c.x) * clamp(dt * 2.4, 0, 1);
            c.angle += (c.restAngle - c.angle) * clamp(dt * 5, 0, 1);
          } else {
            c.x = c.restX;
            c.y = c.restY;
            c.vx = 0;
            c.vy = 0;
            c.angle = c.restAngle;
          }
        }
      }
    }

    // Detect milestone achievements from genuine physical testing
    if (stage === 'test_magnet' && active && currentAttached >= 3 && !testedPickupLow) {
      testedPickupLow = true;
      stageChanged = true;
    }
    if (stage === 'compare_turns' && active && wireTurns >= 24 && currentAttached >= 10 && !testedHigherTurns) {
      testedHigherTurns = true;
      stageChanged = true;
    }
    if (stageChanged) renderDock();

    vp.beginFrame();
    const ctx = vp.ctx;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.25);

    // Subtle workbench mat under paper clips (right side)
    drawRoundRect(ctx, 675, 348, 355, 134, 14);
    ctx.fillStyle = 'rgba(10, 26, 44, 0.84)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ebbd4';
    ctx.textAlign = 'center';
    ctx.fillText('STEEL PAPER CLIPS PILE (DRAG ELECTROMAGNET HERE)', 852, 472);

    // Draw Power Supply, Knife Switch, and Copper Spool
    drawPowerSupply(ctx, active);
    drawKnifeSwitch(ctx, SW_X, SW_Y, switchClosed, 0, active, scienceView);
    drawBindingPost(ctx, SW_LEFT.x, SW_LEFT.y, active, wireTurns >= 10 && !connSwitchToPwr);
    drawBindingPost(ctx, SW_RIGHT.x, SW_RIGHT.y, active, wireTurns >= 10 && !connCoilToSwitch);
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = switchClosed ? '#42e89d' : '#ffb742';
    ctx.textAlign = 'center';
    ctx.fillText(switchClosed ? 'SWITCH: CLOSED (ON)' : 'SWITCH: OPEN (CLICK)', SW_X, SW_Y + 34);

    const highlightSpool = stage === 'wrap_wire' || (stage === 'compare_turns' && wireTurns < 24);
    drawCopperSpool(ctx, highlightSpool);

    // Draw connected circuit wires (flexible curved leads so they follow the movable electromagnet!)
    const cl = coilLeftTerm();
    const cr = coilRightTerm();
    if (connPwrToCoil) {
      drawCurvedLead(ctx, PWR_POS.x, PWR_POS.y, cl.x, cl.y, '#e85868', active, 1);
    }
    if (connCoilToSwitch) {
      drawCurvedLead(ctx, cr.x, cr.y, SW_RIGHT.x, SW_RIGHT.y, '#38bdf8', active, 1);
    }
    if (connSwitchToPwr) {
      drawWireSegment(ctx, SW_LEFT.x, SW_LEFT.y, PWR_NEG.x, PWR_NEG.y, active, false, simTime, scienceView, active ? 1 : 0);
    }

    // Dashed hints for unconnected leads during Step 2
    if (wireTurns >= 10 && !circuitComplete()) {
      ctx.save();
      ctx.setLineDash([7, 6]);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.55)';
      if (!connPwrToCoil) {
        ctx.beginPath();
        ctx.moveTo(PWR_POS.x, PWR_POS.y);
        ctx.lineTo(cl.x, cl.y);
        ctx.stroke();
      }
      if (!connCoilToSwitch) {
        ctx.beginPath();
        ctx.moveTo(cr.x, cr.y);
        ctx.lineTo(SW_RIGHT.x, SW_RIGHT.y);
        ctx.stroke();
      }
      if (!connSwitchToPwr) {
        ctx.beginPath();
        ctx.moveTo(SW_LEFT.x, SW_LEFT.y);
        ctx.lineTo(PWR_NEG.x, PWR_NEG.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Active drag wire line
    if (drag?.type === 'wire') {
      const start =
        drag.wireId === 'pwr_coil' ? PWR_POS : drag.wireId === 'coil_sw' ? cr : SW_LEFT;
      const col = drag.wireId === 'pwr_coil' ? '#ff7b88' : drag.wireId === 'coil_sw' ? '#38bdf8' : '#ffd27d';
      drawCurvedLead(ctx, start.x, start.y, drag.x, drag.y, col, false, 1);
    }

    // Science View: Magnetic Field Loops around active Electromagnet
    if (scienceView && active) {
      ctx.save();
      const fieldScale = 0.75 + (wireTurns / 30) * 0.55;
      ctx.strokeStyle = 'rgba(56, 224, 245, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      for (const ry of [52 * fieldScale, 86 * fieldScale]) {
        ctx.beginPath();
        ctx.ellipse(magX, magY, 155 * fieldScale, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#38e0f5';
      ctx.textAlign = 'center';
      ctx.fillText('MAGNETIC FIELD (ALIGNED IRON DOMAINS)', magX, magY - 94 * fieldScale);
      ctx.restore();
    }

    // Back half of copper coils (drawn behind iron core for 3D depth)
    if (wireTurns > 0) {
      const visualLoops = Math.min(24, Math.max(2, Math.round(wireTurns * 0.8)));
      const startX = magX - 96;
      const span = 192;
      const step = span / Math.max(1, visualLoops);
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < visualLoops; i++) {
        const lx = startX + i * step;
        ctx.beginPath();
        ctx.moveTo(lx + step * 0.35, magY - 24);
        ctx.lineTo(lx + step * 0.8, magY + 24);
        ctx.strokeStyle = '#733814';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Detailed Iron Nail / Cylindrical Ferromagnetic Core
    ctx.save();
    // Subtle drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    drawRoundRect(ctx, magX - 122, magY - 14, 248, 38, 10);
    ctx.fill();

    // Iron cylindrical shaft
    const coreGrad = ctx.createLinearGradient(0, magY - 22, 0, magY + 22);
    coreGrad.addColorStop(0, '#dde7f2');
    coreGrad.addColorStop(0.28, '#95abbf');
    coreGrad.addColorStop(0.68, '#556b82');
    coreGrad.addColorStop(1, '#2b3a4a');
    drawRoundRect(ctx, magX - 124, magY - 20, 248, 40, 8);
    ctx.fillStyle = coreGrad;
    ctx.fill();
    ctx.strokeStyle = active ? '#38e0f5' : wrapFlash > 0 ? '#ffd27d' : '#9ebbd4';
    ctx.lineWidth = active ? 2.8 : 1.6;
    ctx.stroke();

    // Forged nail head on left
    const headGrad = ctx.createLinearGradient(0, magY - 32, 0, magY + 32);
    headGrad.addColorStop(0, '#eef5fc');
    headGrad.addColorStop(0.5, '#7e95ab');
    headGrad.addColorStop(1, '#36495c');
    drawRoundRect(ctx, magX - 138, magY - 31, 18, 62, 5);
    ctx.fillStyle = headGrad;
    ctx.fill();
    ctx.strokeStyle = '#9ebbd4';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Tapered iron tip on right
    ctx.beginPath();
    ctx.moveTo(magX + 122, magY - 19);
    ctx.lineTo(magX + 146, magY);
    ctx.lineTo(magX + 122, magY + 19);
    ctx.closePath();
    ctx.fillStyle = coreGrad;
    ctx.fill();
    ctx.stroke();

    // Science View: aligned domain arrows inside iron core when active
    if (scienceView && active) {
      ctx.fillStyle = '#38e0f5';
      ctx.font = '700 15px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('→  →  →  →  →', magX, magY + 5);
    }

    // Pole labels when active
    if (active) {
      ctx.font = '700 16px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff6b7a';
      ctx.fillText('N', magX - 110, magY + 6);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('S', magX + 112, magY + 6);
    }
    ctx.restore();

    // Front half of wrapped insulated copper wire coils
    if (wireTurns > 0) {
      const visualLoops = Math.min(24, Math.max(2, Math.round(wireTurns * 0.8)));
      const startX = magX - 96;
      const span = 192;
      const step = span / Math.max(1, visualLoops);
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < visualLoops; i++) {
        const lx = startX + i * step;
        ctx.beginPath();
        ctx.moveTo(lx, magY - 23);
        ctx.lineTo(lx + step * 0.42, magY + 23);
        ctx.strokeStyle = active ? '#ffbe73' : '#cf7638';
        ctx.lineWidth = 5.5;
        ctx.stroke();
        ctx.strokeStyle = active ? '#fff0c7' : '#f2ad74';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();

      // Coil terminal posts
      drawBindingPost(ctx, cl.x, cl.y, active, wireTurns >= 10 && !connPwrToCoil);
      drawBindingPost(ctx, cr.x, cr.y, active, wireTurns >= 10 && !connCoilToSwitch);
    }

    // Visual wrapping guidance arrow during initial turns (< 6 turns)
    if (stage === 'wrap_wire' && wireTurns < 6) {
      ctx.save();
      const pulse = 0.65 + Math.sin(simTime * 5) * 0.25;
      ctx.strokeStyle = `rgba(255, 210, 125, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.ellipse(magX, magY, 26, 60, 0, -Math.PI * 0.75, Math.PI * 0.75);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffd27d';
      ctx.textAlign = 'center';
      ctx.fillText('DRAG WIRE UP & DOWN AROUND CORE', magX, magY - 72);
      ctx.restore();
    } else if (circuitComplete()) {
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = drag?.type === 'magnet' ? '#ffd27d' : '#9ceeff';
      ctx.textAlign = 'center';
      ctx.fillText('DRAG ELECTROMAGNET TO PAPER CLIPS', magX, magY - 38);
    }

    // Active wrapping wire line from spool to cursor
    if (drag?.type === 'wrap') {
      drawCurvedLead(ctx, SPOOL_X + 52, SPOOL_Y - 38, drag.pointerX, drag.pointerY, '#f09a54', false, 1);
    }

    // Draw all 18 physical paper clips
    for (const c of clips) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle + (c.attached && !isReducedMotion() ? Math.sin(simTime * 5 + c.id) * 0.04 : 0));
      // Subtle shadow when resting
      if (!c.attached) {
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.roundRect(-12, -3, 24, 10, 5);
        ctx.stroke();
      }
      ctx.strokeStyle = c.attached ? '#f2f9ff' : '#b2c7db';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(-12, -5, 24, 10, 5);
      ctx.stroke();
      ctx.strokeStyle = c.attached ? '#38e0f5' : '#859eb5';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-8, -3, 15, 6, 3);
      ctx.stroke();
      ctx.restore();
    }

    // Compact telemetry readout card (top-right)
    drawRoundRect(ctx, 835, 34, 248, 152, 12);
    ctx.fillStyle = 'rgba(7, 20, 36, 0.92)';
    ctx.fill();
    ctx.strokeStyle = active ? '#42e89d' : 'rgba(56, 224, 245, 0.42)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'left';
    ctx.fillText('ELECTROMAGNET BENCH', 852, 58);
    ctx.font = '700 15px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#eef7ff';
    ctx.fillText(`Copper Turns: ${wireTurns}`, 852, 86);
    ctx.fillText(`Circuit: ${circuitComplete() ? 'COMPLETE' : 'INCOMPLETE'}`, 852, 110);
    ctx.fillText(`Current: ${active ? 'FLOWING (ON)' : 'OFF (0 A)'}`, 852, 134);
    ctx.font = '700 20px "Chakra Petch", sans-serif';
    ctx.fillStyle = currentAttached > 0 ? '#42e89d' : '#ffd27d';
    ctx.fillText(`Clips Attached: ${currentAttached}`, 852, 168);

    vp.endFrame();
    requestAnimationFrame(renderFrame);
  }

  renderDock();
  requestAnimationFrame(renderFrame);
}
