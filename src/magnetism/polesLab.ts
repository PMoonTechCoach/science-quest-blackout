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
  isReducedMotion,
} from '../ui/workbenchCanvas';
import {
  BarMagnetState,
  computeMagnetPairForce,
  drawBarMagnet,
  drawMagneticFieldLines,
} from './data';

export interface MagneticPolesOptions {
  audio: AudioManager;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

interface PolesTrial {
  id: string;
  phase: 'GUIDED' | 'APPLY';
  prompt: string;
  angleA: number; // 0 = S-N, Math.PI = N-S
  angleB: number;
  startDist: 'close' | 'far';
  expected: 'attract' | 'repel' | 'closer_stronger';
  choices: Array<{ id: string; label: string }>;
  successMsg: string;
  speaker: 'rivera' | 'nova';
}

const TRIALS: PolesTrial[] = [
  {
    id: 'guided_opposite',
    phase: 'GUIDED',
    prompt:
      'Magnet A’s North (N) pole faces Magnet B’s South (S) pole. Predict what happens when you bring them close!',
    angleA: 0,
    angleB: 0,
    startDist: 'close',
    expected: 'attract',
    choices: [
      { id: 'attract', label: 'Opposite poles (N ↔ S) will ATTRACT and pull together.' },
      { id: 'repel', label: 'Opposite poles (N ↔ S) will REPEL and push apart.' },
    ],
    successMsg:
      'Yes! Opposite poles (North and South) pull toward each other across empty space. Try dragging either magnet or rotating them!',
    speaker: 'nova',
  },
  {
    id: 'guided_like',
    phase: 'GUIDED',
    prompt:
      'Now BOTH magnets have their North (N) poles facing each other! Predict what will happen when you bring them near.',
    angleA: 0,
    angleB: Math.PI,
    startDist: 'close',
    expected: 'repel',
    choices: [
      { id: 'attract', label: 'Like poles (N ↔ N) will ATTRACT.' },
      { id: 'repel', label: 'Like poles (N ↔ N) will REPEL and push apart.' },
    ],
    successMsg:
      'Exactly right! Like magnetic poles (N ↔ N or S ↔ S) ALWAYS push apart—repelling each other across space!',
    speaker: 'rivera',
  },
  {
    id: 'guided_distance',
    phase: 'GUIDED',
    prompt:
      'How does changing the DISTANCE between two magnets affect the strength of the magnetic force?',
    angleA: Math.PI,
    angleB: Math.PI,
    startDist: 'far',
    expected: 'closer_stronger',
    choices: [
      { id: 'closer_stronger', label: 'Magnetic force gets MUCH STRONGER as distance decreases (closer).' },
      { id: 'same', label: 'Magnetic force stays exactly the same at every distance.' },
    ],
    successMsg:
      'Bingo! Drag Magnet A from far away to close up and watch the Force Strength meter climb rapidly as the gap shrinks!',
    speaker: 'nova',
  },
  {
    id: 'indep_ss',
    phase: 'APPLY',
    prompt:
      'INDEPENDENT TEST 1: South (S) faces South (S) at close range. Predict, then drag either magnet close to verify!',
    angleA: Math.PI,
    angleB: 0,
    startDist: 'close',
    expected: 'repel',
    choices: [
      { id: 'attract', label: 'S ↔ S will ATTRACT' },
      { id: 'repel', label: 'S ↔ S will REPEL' },
    ],
    successMsg:
      'Verified by experiment! South and South are like poles, so they strongly repel!',
    speaker: 'rivera',
  },
  {
    id: 'indep_sn',
    phase: 'APPLY',
    prompt:
      'INDEPENDENT TEST 2: South (S) faces North (N). Predict the interaction, then test it hands-on on the workbench!',
    angleA: Math.PI,
    angleB: Math.PI,
    startDist: 'close',
    expected: 'attract',
    choices: [
      { id: 'attract', label: 'S ↔ N will ATTRACT' },
      { id: 'repel', label: 'S ↔ N will REPEL' },
    ],
    successMsg:
      'Mastery confirmed! You predicted and experimentally verified attraction, repulsion, and distance-dependent magnetic strength!',
    speaker: 'rivera',
  },
];

export function mountMagneticPolesLab(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: MagneticPolesOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/magnetic_workbench.png');

  let trialIdx = 0;
  let stage: 'predict' | 'test' | 'complete' = 'predict';
  let scienceView = false;
  let simTime = 0;
  let draggingWhich: 'A' | 'B' | null = null;
  let dragOffX = 0;
  let dragOffY = 0;
  let testedCurrent = false;
  let sawFarReading = false;
  let sawCloseReading = false;
  let bVx = 0;
  let bVy = 0;
  let aVx = 0;
  let aVy = 0;
  let lastTs = 0;
  const keysDown = new Set<string>();

  const magnetA: BarMagnetState = {
    x: 280,
    y: 285,
    angle: 0,
    halfLen: 92,
    halfThick: 32,
  };
  const magnetB: BarMagnetState = {
    x: 760,
    y: 285,
    angle: 0,
    halfLen: 92,
    halfThick: 32,
  };
  const anchorB = { x: 760, y: 285 };

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="mp-badge">TRIAL 1 / 5</span>
          <span id="mp-obj">Predict &amp; test magnetic pole interactions</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn sq-btn-sm" id="mp-rot-a" type="button">↻ Rotate Magnet A</button>
          <button class="sq-btn sq-btn-sm" id="mp-rot-b" type="button">↻ Rotate Magnet B</button>
          <button class="sq-btn bw-sci-toggle" id="mp-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
          <button class="sq-btn sq-btn-sm" id="mp-reset" type="button">↻ Reset</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="mp-stage-wrap">
        <canvas class="bw-canvas" id="mp-canvas" role="img" aria-label="Interactive magnetic attraction and repulsion workbench with two movable bar magnets"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-rivera" id="mp-portrait">${portraitImgHtml('rivera', 'Dr. Mateo Rivera')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-rivera" id="mp-speaker">DR. MATEO RIVERA</div>
          <p class="bw-dialogue-msg" id="mp-msg"></p>
          <div class="bw-choices-row" id="mp-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="mp-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">Drag <strong>either bar magnet</strong> freely (or use <strong>Arrow / WASD Keys</strong>) • Press <strong>Q / R</strong> to rotate magnets.</span>
    <button class="sq-btn sq-btn-primary" id="mp-finish" type="button" style="display:none;">Continue to Materials Lab ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#mp-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#mp-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#mp-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#mp-obj') as HTMLElement;
  const rotABtn = bodyEl.querySelector('#mp-rot-a') as HTMLButtonElement;
  const rotBBtn = bodyEl.querySelector('#mp-rot-b') as HTMLButtonElement;
  const sciBtn = bodyEl.querySelector('#mp-sci') as HTMLButtonElement;
  const resetBtn = bodyEl.querySelector('#mp-reset') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#mp-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#mp-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#mp-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#mp-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#mp-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#mp-finish') as HTMLButtonElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function setDialogue(speaker: 'rivera' | 'nova', text: string): void {
    const isRivera = speaker === 'rivera';
    portraitEl.className = `bw-portrait ${isRivera ? 'speaker-rivera' : 'speaker-nova'}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isRivera ? 'Dr. Mateo Rivera' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isRivera ? 'speaker-rivera' : ''}`;
    speakerEl.textContent = isRivera ? 'DR. MATEO RIVERA' : 'NOVA';
    msgEl.textContent = text;
  }

  function setupTrial(idx: number): void {
    const t = TRIALS[idx];
    stage = 'predict';
    testedCurrent = false;
    sawFarReading = false;
    sawCloseReading = false;
    magnetA.x = t.startDist === 'far' ? 190 : 320;
    magnetA.y = 285;
    magnetA.angle = t.angleA;
    magnetB.x = anchorB.x;
    magnetB.y = anchorB.y;
    magnetB.angle = t.angleB;
    aVx = 0;
    aVy = 0;
    bVx = 0;
    bVy = 0;
    renderUI();
  }

  function renderUI(): void {
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';

    if (stage === 'complete') {
      badgeEl.textContent = '✓ FREE EXPLORE';
      objEl.textContent = 'Attraction, Repulsion & Distance Logged! Experiment freely or continue!';
      setDialogue(
        'rivera',
        'Outstanding investigation! You proved that opposite poles attract, like poles repel, and magnetic force grows much stronger as distance decreases. Drag or rotate either magnet to explore freely, or continue to the Materials Lab!'
      );
      finishBtn.style.display = 'inline-flex';
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'sq-btn sq-btn-success';
      nextBtn.textContent = 'Continue to Materials Lab ▸';
      nextBtn.addEventListener('click', () => {
        opts.audio.playSfx('click');
        opts.onComplete();
      });
      ctaEl.appendChild(nextBtn);
      return;
    }

    const t = TRIALS[trialIdx];
    badgeEl.textContent = `${t.phase} ${trialIdx + 1} / ${TRIALS.length}`;

    if (stage === 'predict') {
      objEl.textContent = 'Step 1: Make a prediction before moving the magnets.';
      setDialogue(t.speaker, t.prompt);
      t.choices.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = c.label;
        b.addEventListener('click', () => {
          opts.audio.playSfx('click');
          stage = 'test';
          renderUI();
          if (c.id === t.expected) {
            setDialogue(
              t.speaker,
              'Great prediction! Now test it hands-on: drag Magnet A (or Magnet B) closer and observe the dynamic magnetic force!'
            );
          } else {
            setDialogue(
              'nova',
              'Interesting hypothesis! Scientists always test predictions with real evidence—drag Magnet A close to Magnet B and see what actually happens!'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else if (stage === 'test') {
      objEl.textContent =
        t.expected === 'closer_stronger'
          ? 'Drag Magnet A FAR away, then CLOSE to Magnet B to compare the Force Strength meter!'
          : 'Drag Magnet A close to Magnet B to test your prediction!';
      if (testedCurrent) {
        setDialogue(t.speaker, t.successMsg);
        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'sq-btn sq-btn-primary';
        nextBtn.textContent =
          trialIdx < TRIALS.length - 1
            ? `Next Arrangement (${trialIdx + 2}/${TRIALS.length}) ▸`
            : 'Complete Investigation ▸';
        nextBtn.addEventListener('click', () => {
          opts.audio.playSfx('click');
          if (trialIdx < TRIALS.length - 1) {
            trialIdx++;
            setupTrial(trialIdx);
          } else {
            opts.onUnlockJournal(
              ['magnetic_attraction', 'magnetic_repulsion', 'magnetic_distance'],
              ['magnetic_fields_poles', 'magnetic_distance_strength'],
              ['disc_magnetic_poles_distance']
            );
            opts.onSetMastery('magnetic_fields_poles', 'practiced');
            opts.onSetMastery('magnetic_distance_strength', 'practiced');
            stage = 'complete';
            renderUI();
          }
        });
        ctaEl.appendChild(nextBtn);
      } else {
        const testBtn = document.createElement('button');
        testBtn.type = 'button';
        testBtn.className = 'sq-btn sq-btn-sm sq-btn-primary';
        testBtn.textContent = 'Move Closer →';
        testBtn.addEventListener('click', () => {
          magnetA.x = clamp(magnetA.x + 85, 130, 560);
          opts.audio.playSfx('click');
        });
        ctaEl.appendChild(testBtn);
      }
    }
  }

  rotABtn.addEventListener('click', () => {
    opts.audio.playSfx('switch', 'Magnet A rotated 90 degrees');
    magnetA.angle = (magnetA.angle + Math.PI / 2) % (Math.PI * 2);
  });
  rotBBtn.addEventListener('click', () => {
    opts.audio.playSfx('switch', 'Magnet B rotated 90 degrees');
    magnetB.angle = (magnetB.angle + Math.PI / 2) % (Math.PI * 2);
  });
  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    opts.audio.playSfx('click', scienceView ? 'Science View enabled' : 'Science View hidden');
    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';
  });
  resetBtn.addEventListener('click', () => {
    opts.audio.playSfx('click', 'Magnets reset');
    if (stage !== 'complete') {
      const t = TRIALS[trialIdx];
      magnetA.x = t.startDist === 'far' ? 190 : 320;
      magnetA.y = 285;
      magnetA.angle = t.angleA;
      magnetB.x = anchorB.x;
      magnetB.y = anchorB.y;
      magnetB.angle = t.angleB;
    } else {
      magnetA.x = 310;
      magnetA.y = 285;
      magnetA.angle = 0;
      magnetB.x = 760;
      magnetB.y = 285;
      magnetB.angle = 0;
    }
    aVx = 0;
    aVy = 0;
    bVx = 0;
    bVy = 0;
  });
  finishBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onComplete();
  });

  function onPointerDown(e: PointerEvent): void {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (Math.hypot(pt.x - magnetA.x, pt.y - magnetA.y) <= magnetA.halfLen + 20) {
      draggingWhich = 'A';
      dragOffX = pt.x - magnetA.x;
      dragOffY = pt.y - magnetA.y;
      canvas.classList.add('dragging');
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }
    if (Math.hypot(pt.x - magnetB.x, pt.y - magnetB.y) <= magnetB.halfLen + 20) {
      draggingWhich = 'B';
      dragOffX = pt.x - magnetB.x;
      dragOffY = pt.y - magnetB.y;
      canvas.classList.add('dragging');
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  }

  function onPointerMove(e: PointerEvent): void {
    if (!draggingWhich) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    const target = draggingWhich === 'A' ? magnetA : magnetB;
    target.x = clamp(pt.x - dragOffX, 125, WB_VW - 125);
    target.y = clamp(pt.y - dragOffY, 125, WB_VH - 95);
  }

  function onPointerUp(e: PointerEvent): void {
    if (draggingWhich) {
      draggingWhich = null;
      canvas.classList.remove('dragging');
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (!bodyEl.isConnected) return;
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's'].includes(k)) {
      keysDown.add(k);
      if (k.startsWith('arrow')) e.preventDefault();
    } else if (k === 'r') {
      rotABtn.click();
    } else if (k === 'q') {
      rotBBtn.click();
    } else if (k === 'v') {
      sciBtn.click();
    }
  }

  function onKeyUp(e: KeyboardEvent): void {
    keysDown.delete(e.key.toLowerCase());
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  const onResize = () => vp.resize();
  window.addEventListener('resize', onResize);

  function frame(ts: number): void {
    if (!bodyEl.isConnected) {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      return;
    }
    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
    lastTs = ts;
    simTime += isReducedMotion() ? 0 : dt;

    // Smooth keyboard movement for Magnet A
    let kx = 0;
    let ky = 0;
    if (keysDown.has('arrowleft') || keysDown.has('a')) kx -= 1;
    if (keysDown.has('arrowright') || keysDown.has('d')) kx += 1;
    if (keysDown.has('arrowup') || keysDown.has('w')) ky -= 1;
    if (keysDown.has('arrowdown') || keysDown.has('s')) ky += 1;
    if (kx !== 0 || ky !== 0) {
      const m = Math.hypot(kx, ky) || 1;
      magnetA.x = clamp(magnetA.x + (kx / m) * 280 * dt, 125, WB_VW - 125);
      magnetA.y = clamp(magnetA.y + (ky / m) * 240 * dt, 125, WB_VH - 95);
    }

    // Dynamic physics: whichever magnet is NOT being held responds to the other's magnetic force!
    const force = computeMagnetPairForce(magnetA, magnetB);
    if (draggingWhich !== 'B') {
      const springK = stage === 'complete' ? 0.6 : 2.8;
      const fxTotal = clamp(force.fx * 22, -520, 520) + (anchorB.x - magnetB.x) * springK;
      const fyTotal = clamp(force.fy * 22, -360, 360) + (anchorB.y - magnetB.y) * springK;
      bVx = (bVx + fxTotal * dt) * Math.pow(0.08, dt);
      bVy = (bVy + fyTotal * dt) * Math.pow(0.08, dt);
      magnetB.x = clamp(magnetB.x + bVx * dt, 130, WB_VW - 130);
      magnetB.y = clamp(magnetB.y + bVy * dt, 130, WB_VH - 95);
    }
    if (draggingWhich === 'B') {
      const fxA = clamp(-force.fx * 22, -520, 520);
      const fyA = clamp(-force.fy * 22, -360, 360);
      aVx = (aVx + fxA * dt) * Math.pow(0.08, dt);
      aVy = (aVy + fyA * dt) * Math.pow(0.08, dt);
      magnetA.x = clamp(magnetA.x + aVx * dt, 130, WB_VW - 130);
      magnetA.y = clamp(magnetA.y + aVy * dt, 130, WB_VH - 95);
    }

    // Prevent overlap while allowing realistic contact snap
    const dx = magnetB.x - magnetA.x;
    const dy = magnetB.y - magnetA.y;
    const centerDist = Math.hypot(dx, dy) || 1;
    const minDist = magnetA.halfLen + magnetB.halfLen - 4;
    if (centerDist < minDist) {
      const push = minDist - centerDist;
      if (draggingWhich === 'B') {
        magnetA.x = clamp(magnetA.x - (dx / centerDist) * push, 130, WB_VW - 130);
        magnetA.y = clamp(magnetA.y - (dy / centerDist) * push, 130, WB_VH - 95);
      } else {
        magnetB.x = clamp(magnetB.x + (dx / centerDist) * push, 130, WB_VW - 130);
        magnetB.y = clamp(magnetB.y + (dy / centerDist) * push, 130, WB_VH - 95);
      }
    }

    const edgeGap = Math.max(0, Math.round(centerDist - (magnetA.halfLen + magnetB.halfLen)));
    const forcePct = clamp(Math.round((force.strength / 20) * 100), 0, 100);

    // Check trial verification
    if (stage === 'test' && !testedCurrent) {
      const t = TRIALS[trialIdx];
      if (t.expected === 'closer_stronger') {
        if (edgeGap > 240) sawFarReading = true;
        if (edgeGap < 115 && forcePct >= 30) sawCloseReading = true;
        if (sawFarReading && sawCloseReading) {
          testedCurrent = true;
          opts.audio.playSfx('powerup', 'Force strength increased sharply at closer distance!');
          renderUI();
        }
      } else if (edgeGap < 140 && force.mode === t.expected) {
        testedCurrent = true;
        opts.audio.playSfx('hum', `Observed ${t.expected}!`);
        renderUI();
      }
    }

    // Render scene
    vp.beginFrame();
    const { ctx } = vp;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.18);

    // Subtle precision workbench grid
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 80; gx < WB_VW - 60; gx += 48) {
      ctx.beginPath();
      ctx.moveTo(gx, 96);
      ctx.lineTo(gx, 470);
      ctx.stroke();
    }
    for (let gy = 110; gy < 470; gy += 48) {
      ctx.beginPath();
      ctx.moveTo(80, gy);
      ctx.lineTo(WB_VW - 60, gy);
      ctx.stroke();
    }

    // Distance line & live force vector indicator between magnets
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle =
      force.mode === 'attract'
        ? 'rgba(66, 232, 157, 0.75)'
        : force.mode === 'repel'
        ? 'rgba(255, 183, 66, 0.75)'
        : 'rgba(156, 238, 255, 0.35)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(magnetA.x, magnetA.y);
    ctx.lineTo(magnetB.x, magnetB.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    if (scienceView) {
      drawMagneticFieldLines(ctx, [magnetA, magnetB], WB_VW, WB_VH, simTime, 0.78);
    }

    drawBarMagnet(ctx, magnetA, {
      highlight: draggingWhich === 'A' || stage === 'test',
      label: 'MAGNET A (DRAG / ROTATE)',
      scienceView,
      simTime,
    });
    drawBarMagnet(ctx, magnetB, {
      highlight: draggingWhich === 'B' || forcePct > 25,
      label: 'MAGNET B (DRAG / ROTATE)',
      scienceView,
      simTime,
    });

    // Live Force & Distance Telemetry Bar
    drawRoundRect(ctx, 64, 24, 420, 64, 10);
    ctx.fillStyle = 'rgba(7, 21, 37, 0.92)';
    ctx.fill();
    ctx.strokeStyle =
      force.mode === 'attract'
        ? '#42e89d'
        : force.mode === 'repel'
        ? '#ffb742'
        : 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 15px "Chakra Petch", sans-serif';
    ctx.fillStyle =
      force.mode === 'attract' ? '#42e89d' : force.mode === 'repel' ? '#ffd27d' : '#9ceeff';
    ctx.textAlign = 'left';
    ctx.fillText(`FORCE: ${force.mode.toUpperCase()} • STRENGTH: ${forcePct}%`, 82, 48);

    drawRoundRect(ctx, 82, 58, 384, 16, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    if (forcePct > 0) {
      drawRoundRect(ctx, 82, 58, Math.max(12, (384 * forcePct) / 100), 16, 8);
      ctx.fillStyle = force.mode === 'attract' ? '#42e89d' : '#ffb742';
      ctx.fill();
    }

    // Distance meter on top right
    drawRoundRect(ctx, 790, 24, 266, 64, 10);
    ctx.fillStyle = 'rgba(7, 21, 37, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.font = '700 15px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.fillText(`DISTANCE: ${(edgeGap / 28).toFixed(1)} cm`, 810, 49);
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#cde5f7';
    ctx.fillText(
      edgeGap < 100 ? 'Close range → Strong force' : edgeGap > 220 ? 'Far range → Weak force' : 'Medium range',
      810,
      72
    );

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  setupTrial(0);
  requestAnimationFrame(frame);
}
