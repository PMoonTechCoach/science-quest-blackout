import { AudioManager } from '../audio';
import { MasteryLevel } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import { QuestionOrderCache } from '../utils/shuffle';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawRoundRect,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
  isReducedMotion,
} from '../ui/workbenchCanvas';
import {
  BarMagnetState,
  drawBarMagnet,
  drawIndustrialContainer,
  drawMagneticFieldLines,
} from './data';

export interface MagneticTransportOptions {
  audio: AudioManager;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onAllSolved: () => void;
}

interface ContainerTask {
  id: string;
  frameIdx: 0 | 1 | 2;
  code: string;
  name: string;
  material: string;
  description: string;
  targetBay: 'left' | 'right';
  targetLabel: string;
  isMagnetized: boolean;
  podLeftPole?: 'N' | 'S';
  isFerromagnetic: boolean;
  predictQuestion: string;
  predictChoices: Array<{ id: string; label: string; correct: boolean }>;
  solutionHint: string;
  solvedText: string;
}

const TASKS: ContainerTask[] = [
  {
    id: 'crate_iron',
    frameIdx: 0,
    code: 'CONTAINER A',
    name: 'Iron-Core Sensor Crate',
    material: 'Ferromagnetic Forged Iron Housing',
    description: 'Contains precision optical sensors inside a heavy iron casing.',
    targetBay: 'left',
    targetLabel: 'STORAGE BAY A (LEFT)',
    isMagnetized: false,
    isFerromagnetic: true,
    predictQuestion:
      'Predict: How will this Iron-Core Crate respond when we energize a strong magnet on the LEFT?',
    predictChoices: [
      {
        id: 'attract',
        label: 'Iron is ferromagnetic, so the magnet will ATTRACT the crate smoothly into Bay A (Left).',
        correct: true,
      },
      { id: 'repel', label: 'Iron is always repelled by magnets.', correct: false },
      { id: 'none', label: 'Iron will not respond to a magnet at all.', correct: false },
    ],
    solutionHint:
      'Position the Track Magnet on the LEFT gantry dock (click the Left dock or press Position), switch Coil Power ON, and Engage Rail!',
    solvedText:
      'Smooth delivery! Because iron is ferromagnetic, the magnetic field pulled Container A straight into Bay A without touching it!',
  },
  {
    id: 'pod_magnet',
    frameIdx: 1,
    code: 'CONTAINER B',
    name: 'Polarized Magnet Pod [N | S]',
    material: 'Permanent Magnet Core (N on Left, S on Right)',
    description:
      'Houses an internal permanent magnet whose NORTH pole faces LEFT. We need to push it into Storage Bay B on the RIGHT!',
    targetBay: 'right',
    targetLabel: 'STORAGE BAY B (RIGHT)',
    isMagnetized: true,
    podLeftPole: 'N',
    isFerromagnetic: true,
    predictQuestion:
      'Predict: If we place our Track Magnet on the LEFT, which pole must face Container B’s NORTH (N) side to PUSH it RIGHT into Bay B?',
    predictChoices: [
      {
        id: 'north',
        label: 'Face our NORTH (N) pole toward its NORTH (N) pole so LIKE poles REPEL it right!',
        correct: true,
      },
      {
        id: 'south',
        label: 'Face our SOUTH (S) pole toward its NORTH (N) pole to push it right.',
        correct: false,
      },
    ],
    solutionHint:
      'Keep the Track Magnet on the LEFT dock, rotate its RED North (N) pole to face RIGHT toward the pod’s N pole (like poles repel!), and Engage Rail!',
    solvedText:
      'Bullseye!! Matching N ↔ N created magnetic repulsion that launched Container B cleanly into Storage Bay B!',
  },
  {
    id: 'case_aluminum',
    frameIdx: 2,
    code: 'CONTAINER C',
    name: 'Aluminum Shielding Case',
    material: 'Lightweight Aluminum Metal (Non-Magnetic!)',
    description: 'Made of brushed aluminum metal. Must be moved into Storage Bay C on the LEFT.',
    targetBay: 'left',
    targetLabel: 'STORAGE BAY C (LEFT)',
    isMagnetized: false,
    isFerromagnetic: false,
    predictQuestion:
      'Predict: What will happen when we engage the Track Magnet near this Aluminum Shielding Case?',
    predictChoices: [
      {
        id: 'none',
        label:
          'Nothing! Even though aluminum is a metal, it is NOT magnetic—we will need an iron carrier platform!',
        correct: true,
      },
      {
        id: 'attract',
        label: 'Because aluminum is a shiny metal, the magnet will pull it right into Bay C.',
        correct: false,
      },
    ],
    solutionHint:
      'Test the rail first to confirm aluminum stays still—then click "Attach Iron Carrier Platform" and engage the Left Track Magnet!',
    solvedText:
      'GENIUS ENGINEERING!! Aluminum isn’t magnetic, so attaching the ferromagnetic Iron Carrier Platform let the magnetic field pull Container C right into Bay C!',
  },
];

export function mountMagneticTransportChallenge(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: MagneticTransportOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/magnetic_workbench.png');
  const orderCache = new QuestionOrderCache();

  let taskIdx = 0;
  let phase: 'predict' | 'design' | 'testing' | 'solved' | 'all_done' = 'predict';
  let magnetSide: 'left' | 'right' = 'right';
  let magnetFacingPole: 'N' | 'S' = 'S';
  let ironCarrierAttached = false;
  let electromagnetBoost = true; // Introduces how electric current activates an electromagnet's field (preview of PS.9e)
  let scienceView = true;
  let simTime = 0;
  let lastTs = 0;
  let testTimer = 0;

  let containerX = 560;
  let containerVx = 0;
  let railEngaged = false;

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="mt-badge">CONTAINER 1 / 3</span>
          <span id="mt-obj">Examine the container &amp; engineer the magnetic transport solution!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn sq-btn-sm" id="mt-side" type="button">⇄ Dock: RIGHT</button>
          <button class="sq-btn sq-btn-sm" id="mt-pole" type="button">↻ Facing Pole: S</button>
          <button class="sq-btn sq-btn-sm" id="mt-coil" type="button" aria-pressed="true">⚡ Coil Current: ON</button>
          <button class="sq-btn sq-btn-sm" id="mt-tray" type="button" style="display:none;">🧲 Attach Iron Carrier</button>
          <button class="sq-btn bw-sci-toggle active" id="mt-sci" type="button" aria-pressed="true">🔬 Field View: ON</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="mt-stage-wrap">
        <canvas class="bw-canvas" id="mt-canvas" role="img" aria-label="Interactive industrial magnetic transport rail engineering challenge"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-rivera" id="mt-portrait">${portraitImgHtml('rivera', 'Dr. Mateo Rivera')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-rivera" id="mt-speaker">DR. MATEO RIVERA</div>
          <p class="bw-dialogue-msg" id="mt-msg"></p>
          <div class="bw-choices-row" id="mt-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="mt-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">Click Left/Right Dock or use controls to position &amp; rotate magnet • <strong>Space/Enter</strong> to Engage Rail</span>
    <button class="sq-btn sq-btn-success" id="mt-finish" type="button" style="display:none;">Restore Magnetic Transport System ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#mt-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#mt-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#mt-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#mt-obj') as HTMLElement;
  const sideBtn = bodyEl.querySelector('#mt-side') as HTMLButtonElement;
  const poleBtn = bodyEl.querySelector('#mt-pole') as HTMLButtonElement;
  const coilBtn = bodyEl.querySelector('#mt-coil') as HTMLButtonElement;
  const trayBtn = bodyEl.querySelector('#mt-tray') as HTMLButtonElement;
  const sciBtn = bodyEl.querySelector('#mt-sci') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#mt-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#mt-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#mt-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#mt-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#mt-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#mt-finish') as HTMLButtonElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function setDialogue(speaker: 'rivera' | 'nova', text: string): void {
    const isRivera = speaker === 'rivera';
    portraitEl.className = `bw-portrait ${isRivera ? 'speaker-rivera' : 'speaker-nova'}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isRivera ? 'Dr. Mateo Rivera' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isRivera ? 'speaker-rivera' : ''}`;
    speakerEl.textContent = isRivera ? 'DR. MATEO RIVERA' : 'NOVA';
    msgEl.textContent = text;
  }

  function getTrackMagnet(): BarMagnetState {
    const x = magnetSide === 'left' ? 196 : 924;
    let angle = 0;
    if (magnetSide === 'left') {
      angle = magnetFacingPole === 'N' ? 0 : Math.PI;
    } else {
      angle = magnetFacingPole === 'N' ? Math.PI : 0;
    }
    return { x, y: 294, angle, halfLen: 82, halfThick: 28 };
  }

  function syncToolbar(): void {
    const t = TASKS[taskIdx];
    sideBtn.textContent = `⇄ Dock: ${magnetSide.toUpperCase()}`;
    poleBtn.textContent = `↻ Facing Pole: ${magnetFacingPole}`;
    coilBtn.textContent = electromagnetBoost ? '⚡ Coil Current: ON' : '⚡ Coil Current: OFF';
    coilBtn.classList.toggle('sq-btn-primary', electromagnetBoost);
    coilBtn.setAttribute('aria-pressed', String(electromagnetBoost));
    const showTray = !t.isFerromagnetic && phase !== 'predict';
    trayBtn.style.display = showTray ? 'inline-flex' : 'none';
    trayBtn.textContent = ironCarrierAttached
      ? '✓ Iron Carrier Attached'
      : '🧲 Attach Iron Carrier';
    trayBtn.classList.toggle('sq-btn-success', ironCarrierAttached);
  }

  function loadTask(idx: number): void {
    taskIdx = idx;
    phase = 'predict';
    containerX = 560;
    containerVx = 0;
    railEngaged = false;
    ironCarrierAttached = false;
    electromagnetBoost = true;
    magnetSide = idx === 1 ? 'left' : 'right';
    magnetFacingPole = 'S';
    syncToolbar();
    renderUI();
  }

  function engageTest(): void {
    if (phase === 'testing') return;
    if (!electromagnetBoost) {
      opts.audio.playSfx('error', 'Electromagnet coil current is OFF!');
      setDialogue(
        'nova',
        'Our industrial rail uses an electromagnet coil—electric current activates its magnetic field! Switch "Coil Current: ON" first (we’ll dive deep into electromagnetism in Chapter 5!).'
      );
      return;
    }
    opts.audio.playSfx('hum', 'Engaging magnetic transport rail!');
    containerX = 560;
    containerVx = 0;
    railEngaged = true;
    testTimer = 0;
    phase = 'testing';
    renderUI();
  }

  function renderUI(): void {
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';
    syncToolbar();

    if (phase === 'all_done') {
      badgeEl.textContent = '✓ ALL 3 CONTAINERS STORED';
      objEl.textContent = 'Magnetic Transport System Ready for Full Restoration!';
      setDialogue(
        'rivera',
        'WOO-HOO!! Every research container is locked safely in its bay using pure magnetic science—attraction, repulsion, AND ferromagnetic carrier engineering! Click Restore to bring the Magnetic Research Center online!'
      );
      finishBtn.style.display = 'inline-flex';
      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'sq-btn sq-btn-success';
      doneBtn.textContent = 'Restore Magnetic Transport System ▸';
      doneBtn.addEventListener('click', () => {
        opts.audio.playSfx('click');
        opts.onAllSolved();
      });
      ctaEl.appendChild(doneBtn);
      return;
    }

    const t = TASKS[taskIdx];
    badgeEl.textContent = `${t.code} (${taskIdx + 1}/${TASKS.length})`;

    if (phase === 'predict') {
      objEl.textContent = `Target: Move ${t.name} → ${t.targetLabel}`;
      setDialogue('rivera', `${t.name} (${t.material}). ${t.predictQuestion}`);
      orderCache.getOrder(`mag_trans_${t.code}`, t.predictChoices, (c) => c.correct).forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = c.label;
        b.addEventListener('click', () => {
          opts.audio.playSfx('click');
          phase = 'design';
          renderUI();
          if (c.correct) {
            setDialogue('nova', `Spot-on reasoning! ${t.solutionHint}`);
          } else {
            setDialogue(
              'nova',
              'Let’s test that hypothesis on the rail! Position & rotate the Track Magnet, then click "Engage Magnetic Rail" to observe what really happens.'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else if (phase === 'design') {
      objEl.textContent = `Configure Track Magnet to move ${t.name} → ${t.targetLabel}`;
      const engageBtn = document.createElement('button');
      engageBtn.type = 'button';
      engageBtn.className = 'sq-btn sq-btn-primary';
      engageBtn.textContent = '⚡ Engage Magnetic Rail';
      engageBtn.addEventListener('click', () => engageTest());
      ctaEl.appendChild(engageBtn);
    } else if (phase === 'testing') {
      objEl.textContent = 'Observing magnetic transport motion...';
    } else if (phase === 'solved') {
      objEl.textContent = `${t.code} delivered safely to ${t.targetLabel}!`;
      setDialogue('rivera', t.solvedText);
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'sq-btn sq-btn-primary';
      nextBtn.textContent =
        taskIdx < TASKS.length - 1
          ? `Next Container (${taskIdx + 2}/${TASKS.length}) ▸`
          : 'Complete Engineering Challenge ▸';
      nextBtn.addEventListener('click', () => {
        opts.audio.playSfx('click');
        if (taskIdx < TASKS.length - 1) {
          loadTask(taskIdx + 1);
        } else {
          opts.onUnlockJournal(
            [],
            ['magnetic_fields_poles', 'magnetic_materials_concept', 'magnetic_field_visualization'],
            ['disc_magnetic_transport_repair']
          );
          opts.onSetMastery('magnetic_fields_poles', 'mastered');
          opts.onSetMastery('magnetic_distance_strength', 'mastered');
          opts.onSetMastery('magnetic_materials_concept', 'mastered');
          opts.onSetMastery('magnetic_field_visualization', 'mastered');
          phase = 'all_done';
          renderUI();
        }
      });
      ctaEl.appendChild(nextBtn);
    }
  }

  sideBtn.addEventListener('click', () => {
    if (phase === 'testing') return;
    opts.audio.playSfx('switch', 'Track magnet moved to opposite dock');
    magnetSide = magnetSide === 'left' ? 'right' : 'left';
    syncToolbar();
  });

  poleBtn.addEventListener('click', () => {
    if (phase === 'testing') return;
    opts.audio.playSfx('switch', 'Track magnet poles rotated');
    magnetFacingPole = magnetFacingPole === 'N' ? 'S' : 'N';
    syncToolbar();
  });

  coilBtn.addEventListener('click', () => {
    if (phase === 'testing') return;
    electromagnetBoost = !electromagnetBoost;
    opts.audio.playSfx(
      'switch',
      electromagnetBoost ? 'Electromagnet coil current ON' : 'Electromagnet coil current OFF'
    );
    syncToolbar();
  });

  trayBtn.addEventListener('click', () => {
    if (phase === 'testing') return;
    opts.audio.playSfx('wire', 'Iron carrier platform toggled');
    ironCarrierAttached = !ironCarrierAttached;
    syncToolbar();
  });

  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    opts.audio.playSfx('click');
    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Field View: ON' : '🔬 Field View: OFF';
  });

  finishBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onAllSolved();
  });

  // Direct canvas clicking: click left dock, right dock, or track magnet to configure directly!
  canvas.addEventListener('pointerdown', (e) => {
    if (phase !== 'design') return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (pt.x < 285 && pt.y > 210 && pt.y < 380) {
      if (magnetSide === 'left') {
        magnetFacingPole = magnetFacingPole === 'N' ? 'S' : 'N';
      } else {
        magnetSide = 'left';
      }
      opts.audio.playSfx('switch');
      syncToolbar();
    } else if (pt.x > 835 && pt.y > 210 && pt.y < 380) {
      if (magnetSide === 'right') {
        magnetFacingPole = magnetFacingPole === 'N' ? 'S' : 'N';
      } else {
        magnetSide = 'right';
      }
      opts.audio.playSfx('switch');
      syncToolbar();
    }
  });

  const onResize = () => vp.resize();
  window.addEventListener('resize', onResize);

  function frame(ts: number): void {
    if (!bodyEl.isConnected) {
      window.removeEventListener('resize', onResize);
      return;
    }
    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
    lastTs = ts;
    simTime += isReducedMotion() ? 0 : dt;

    const t = TASKS[taskIdx];
    const tm = getTrackMagnet();

    // Simulate magnetic transport physics when engaged
    if (phase === 'testing' && railEngaged) {
      testTimer += dt;
      let accel = 0;
      const dirToMagnet = magnetSide === 'left' ? -1 : 1;

      if (!t.isFerromagnetic && !ironCarrierAttached) {
        accel = 0;
      } else if (t.isMagnetized) {
        const podFacingPole = magnetSide === 'left' ? 'N' : 'S';
        const likePoles = podFacingPole === magnetFacingPole;
        accel = likePoles ? -dirToMagnet * 470 : dirToMagnet * 470;
      } else {
        accel = dirToMagnet * 450;
      }

      containerVx = clamp(containerVx + accel * dt, -390, 390);
      containerX = clamp(containerX + containerVx * dt, 345, 775);

      const reachedLeftBay = containerX <= 360;
      const reachedRightBay = containerX >= 760;

      if ((t.targetBay === 'left' && reachedLeftBay) || (t.targetBay === 'right' && reachedRightBay)) {
        railEngaged = false;
        phase = 'solved';
        opts.audio.playSfx('powerup', `${t.code} delivered to ${t.targetLabel}!`);
        renderUI();
      } else if (
        (t.targetBay === 'left' && reachedRightBay) ||
        (t.targetBay === 'right' && reachedLeftBay) ||
        testTimer > 1.65
      ) {
        railEngaged = false;
        phase = 'design';
        opts.audio.playSfx('error');
        renderUI();
        if (!t.isFerromagnetic && !ironCarrierAttached) {
          setDialogue(
            'nova',
            'Aha! Look at the evidence: the Aluminum Case didn’t budge because aluminum is a NON-MAGNETIC metal! Click "Attach Iron Carrier" so the magnet can pull it into Bay C!'
          );
        } else if (t.isMagnetized) {
          setDialogue(
            'nova',
            'Whoa—it moved the wrong way! Check which poles are facing each other: to PUSH Container B’s North (N) pole to the RIGHT, put the Track Magnet on the LEFT with its NORTH (N) pole facing right!'
          );
        } else {
          setDialogue(
            'nova',
            `It slid toward the ${magnetSide.toUpperCase()} dock—move the Track Magnet to the ${t.targetBay.toUpperCase()} dock to pull Container A into ${t.targetLabel}!`
          );
        }
      }
    }

    vp.beginFrame();
    const { ctx } = vp;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.22);

    // Industrial steel transport gantry bed & animated rollers
    drawRoundRect(ctx, 88, 224, 944, 144, 16);
    const bedGrad = ctx.createLinearGradient(0, 224, 0, 368);
    bedGrad.addColorStop(0, '#18324d');
    bedGrad.addColorStop(0.5, '#0b1d30');
    bedGrad.addColorStop(1, '#12273d');
    ctx.fillStyle = bedGrad;
    ctx.fill();
    ctx.strokeStyle = railEngaged ? '#38e0f5' : 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = railEngaged ? 3.2 : 2.2;
    ctx.stroke();

    // Animated conveyor guide rollers along the transport rail
    const rollerShift = railEngaged && !isReducedMotion() ? (simTime * (containerVx >= 0 ? 70 : -70)) % 36 : 0;
    ctx.strokeStyle = 'rgba(130, 185, 225, 0.22)';
    ctx.lineWidth = 3;
    for (let rx = 120 + rollerShift; rx < 1000; rx += 36) {
      ctx.beginPath();
      ctx.moveTo(rx, 240);
      ctx.lineTo(rx, 352);
      ctx.stroke();
    }

    // Left & Right Magnetic Dock Mounts (clickable!)
    const drawDock = (dx: number, side: 'left' | 'right') => {
      const active = magnetSide === side;
      drawRoundRect(ctx, dx - 96, 240, 192, 108, 12);
      ctx.fillStyle = active ? 'rgba(20, 62, 96, 0.72)' : 'rgba(10, 26, 44, 0.55)';
      ctx.fill();
      ctx.strokeStyle = active ? (electromagnetBoost ? '#38e0f5' : '#ffb742') : 'rgba(156, 238, 255, 0.25)';
      ctx.lineWidth = active ? 2.6 : 1.5;
      ctx.stroke();
      if (!active) {
        ctx.font = '700 12px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#9ebbd4';
        ctx.textAlign = 'center';
        ctx.fillText(`CLICK TO MOVE`, dx, 290);
        ctx.fillText(`MAGNET ${side.toUpperCase()}`, dx, 308);
      }
    };
    drawDock(196, 'left');
    drawDock(924, 'right');

    // Left & Right Storage Bay Zones
    const drawBay = (bx: number, label: string, isTarget: boolean) => {
      drawRoundRect(ctx, bx, 174, 152, 234, 14);
      ctx.fillStyle = isTarget ? 'rgba(20, 108, 78, 0.3)' : 'rgba(14, 34, 56, 0.36)';
      ctx.fill();
      ctx.strokeStyle = isTarget ? '#42e89d' : 'rgba(156, 238, 255, 0.22)';
      ctx.lineWidth = isTarget ? 2.8 : 1.5;
      ctx.setLineDash(isTarget ? [7, 5] : []);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.fillStyle = isTarget ? '#42e89d' : '#9ebbd4';
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + 76, 162);
      if (isTarget) {
        ctx.font = '700 12px "Chakra Petch", sans-serif';
        ctx.fillText('★ TARGET BAY', bx + 76, 426);
      }
    };
    drawBay(292, 'LEFT BAY', t.targetBay === 'left');
    drawBay(676, 'RIGHT BAY', t.targetBay === 'right');

    // Science View field lines (only when electromagnet coil current is ON!)
    if (scienceView && electromagnetBoost) {
      const fieldMags: BarMagnetState[] = [tm];
      if (t.isMagnetized) {
        fieldMags.push({ x: containerX, y: 294, angle: Math.PI, halfLen: 64, halfThick: 26 });
      }
      drawMagneticFieldLines(ctx, fieldMags, WB_VW, WB_VH, simTime, railEngaged ? 0.9 : 0.48);
    }

    // Realistic Bar Magnet on Active Track Dock
    drawBarMagnet(ctx, tm, {
      highlight: railEngaged || electromagnetBoost,
      label: electromagnetBoost ? `ELECTROMAGNET (${magnetSide.toUpperCase()})` : 'COIL POWER OFF',
      scienceView: scienceView && electromagnetBoost,
      simTime,
    });

    // Animated Industrial Transport Platform & Realistic Container Sprite
    ctx.save();
    ctx.translate(containerX, 294);

    // Optional Ferromagnetic Iron Carrier Platform underneath Aluminum Case
    if (ironCarrierAttached) {
      drawRoundRect(ctx, -80, 38, 160, 22, 6);
      ctx.fillStyle = '#4e5d6e';
      ctx.fill();
      ctx.strokeStyle = '#42e89d';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ecfff6';
      ctx.textAlign = 'center';
      ctx.fillText('IRON CARRIER PLATFORM', 0, 53);
    }

    drawIndustrialContainer(ctx, t.frameIdx, 0, -6, 148, 102);

    // Crisp material/pole tag below container
    if (t.isMagnetized) {
      drawRoundRect(ctx, -46, -64, 92, 22, 6);
      ctx.fillStyle = 'rgba(7, 21, 37, 0.9)';
      ctx.fill();
      ctx.strokeStyle = '#ffd27d';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ff8593';
      ctx.textAlign = 'center';
      ctx.fillText('N (L)  |', -16, -49);
      ctx.fillStyle = '#5bc0ff';
      ctx.fillText('S (R)', 22, -49);
    }
    ctx.restore();

    // Header info banner inside canvas
    drawRoundRect(ctx, 270, 22, 580, 62, 10);
    ctx.fillStyle = 'rgba(7, 21, 37, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 183, 66, 0.52)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.textAlign = 'center';
    ctx.fillText(`${t.code}: ${t.name.toUpperCase()}`, 560, 48);
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#cde5f7';
    ctx.fillText(`${t.material} • Goal: ${t.targetLabel}`, 560, 72);

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  loadTask(0);
  requestAnimationFrame(frame);
}
