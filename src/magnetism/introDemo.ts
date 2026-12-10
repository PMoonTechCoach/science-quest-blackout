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
} from '../ui/workbenchCanvas';
import {
  BarMagnetState,
  computeMagnetPairForce,
  drawBarMagnet,
  drawMagneticFieldLines,
} from './data';

export interface MagneticIntroOptions {
  audio: AudioManager;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

type IntroStep = 'predict' | 'test_attract' | 'test_repel' | 'explain' | 'done';

export function mountMagneticIntroDemo(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: MagneticIntroOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/magnetic_workbench.png');
  const orderCache = new QuestionOrderCache();

  let step: IntroStep = 'predict';
  let scienceView = false;
  let simTime = 0;
  let draggingA = false;
  let dragOffX = 0;
  let observedAttract = false;
  let observedRepel = false;
  let magnetAVel = 0;
  let magnetBVel = 0;
  let rafId = 0;
  let lastTs = 0;
  let audioCooldown = 0;

  // Magnet A (student-controlled on left rail) & Magnet B (free-gliding on right low-friction rail)
  const magnetA: BarMagnetState = {
    x: 270,
    y: 280,
    angle: 0, // S left, N right
    halfLen: 92,
    halfThick: 30,
  };
  const magnetB: BarMagnetState = {
    x: 770,
    y: 280,
    angle: 0, // S left, N right (so A's N faces B's S initially -> ATTRACT)
    halfLen: 92,
    halfThick: 30,
  };

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="mi-badge">STEP 1: PREDICT</span>
          <span id="mi-obj">What happens when one magnet approaches another without touching?</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn sq-btn-sm" id="mi-flip" type="button">⇄ Flip Magnet A (N↔S)</button>
          <button class="sq-btn bw-sci-toggle" id="mi-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
          <button class="sq-btn sq-btn-sm" id="mi-reset" type="button">↻ Reset</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="mi-stage-wrap">
        <canvas class="bw-canvas" id="mi-canvas" aria-label="Interactive two-magnet non-contact force demonstration"></canvas>
      </div>

      <div class="bw-dialogue-dock">
        <div class="bw-portrait speaker-rivera" id="mi-portrait">${portraitImgHtml('rivera', 'Dr. Mateo Rivera')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-rivera" id="mi-speaker">DR. MATEO RIVERA</div>
          <p class="bw-dialogue-msg" id="mi-msg"></p>
          <div class="bw-choices-row" id="mi-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="mi-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:13px; color:#9ebbd4;">Drag <strong>Magnet A</strong> (or press <strong>← / →</strong>) along the track. Press <strong>F</strong> to flip its poles.</span>
    <button class="sq-btn sq-btn-primary" id="mi-finish" type="button" style="display:none;">Continue to Poles Lab ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#mi-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#mi-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#mi-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#mi-obj') as HTMLElement;
  const flipBtn = bodyEl.querySelector('#mi-flip') as HTMLButtonElement;
  const sciBtn = bodyEl.querySelector('#mi-sci') as HTMLButtonElement;
  const resetBtn = bodyEl.querySelector('#mi-reset') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#mi-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#mi-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#mi-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#mi-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#mi-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#mi-finish') as HTMLButtonElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function setDialogue(speaker: 'rivera' | 'nova', text: string): void {
    const isRivera = speaker === 'rivera';
    portraitEl.className = `bw-portrait ${isRivera ? 'speaker-rivera' : 'speaker-nova'}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isRivera ? 'Dr. Mateo Rivera' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isRivera ? 'speaker-rivera' : ''}`;
    speakerEl.textContent = isRivera ? 'DR. MATEO RIVERA' : 'NOVA';
    msgEl.textContent = text;
  }

  function resetPositions(flipA = false): void {
    magnetA.x = 270;
    magnetA.angle = flipA ? Math.PI : 0;
    magnetB.x = 760;
    magnetB.angle = 0;
    magnetAVel = 0;
    magnetBVel = 0;
  }

  function renderStepUI(): void {
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';

    if (step === 'predict') {
      badgeEl.textContent = 'STEP 1: PREDICT';
      objEl.textContent = 'Can a magnet push or pull another magnet without touching it?';
      setDialogue(
        'rivera',
        'Before we slide Magnet A toward Magnet B on this air-cushion track, make a scientific prediction: what do you think will happen before they ever touch?'
      );
      const optsList = [
        {
          label: 'Nothing will happen until the two magnets physically bump into each other.',
          reply:
            'Let’s test that hypothesis! Slide Magnet A slowly toward Magnet B and watch closely before they touch.',
        },
        {
          label: 'Magnet B will start moving across empty space before Magnet A even touches it!',
          reply:
            'Awesome prediction! Let’s test it right now—drag Magnet A toward Magnet B and observe the invisible force in action.',
        },
      ];
      orderCache.getOrder('mag_intro_pred', optsList).forEach((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = o.label;
        b.addEventListener('click', () => {
          opts.audio.playSfx('click');
          step = 'test_attract';
          renderStepUI();
          setDialogue('rivera', o.reply);
        });
        choicesEl.appendChild(b);
      });
    } else if (step === 'test_attract') {
      badgeEl.textContent = 'STEP 2: OBSERVE ATTRACTION';
      objEl.textContent = 'Drag Magnet A toward Magnet B (opposite poles N ↔ S facing).';
      setDialogue(
        'rivera',
        'Right now Magnet A’s North (N) pole faces Magnet B’s South (S) pole. Slide Magnet A to the right and watch Magnet B respond across empty space!'
      );
      const nudgeBtn = document.createElement('button');
      nudgeBtn.type = 'button';
      nudgeBtn.className = 'sq-btn sq-btn-sm sq-btn-primary';
      nudgeBtn.textContent = 'Slide Closer →';
      nudgeBtn.addEventListener('click', () => {
        magnetA.x = clamp(magnetA.x + 70, 150, 560);
        opts.audio.playSfx('click');
      });
      ctaEl.appendChild(nudgeBtn);
    } else if (step === 'test_repel') {
      badgeEl.textContent = 'STEP 3: TEST REPULSION';
      objEl.textContent = 'Flip Magnet A so like poles face (S ↔ S), then slide it close!';
      setDialogue(
        'nova',
        'Whoa—Magnet B glided right toward Magnet A without touching! Now click "Flip Magnet A (N↔S)" so TWO SOUTH poles face each other, then slide Magnet A closer!'
      );
      const nudgeBtn = document.createElement('button');
      nudgeBtn.type = 'button';
      nudgeBtn.className = 'sq-btn sq-btn-sm sq-btn-primary';
      nudgeBtn.textContent = 'Slide Closer →';
      nudgeBtn.addEventListener('click', () => {
        magnetA.x = clamp(magnetA.x + 70, 150, 560);
        opts.audio.playSfx('click');
      });
      ctaEl.appendChild(nudgeBtn);
    } else if (step === 'explain') {
      badgeEl.textContent = 'STEP 4: EXPLAIN';
      objEl.textContent = 'Why did Magnet B move without anything touching it?';
      setDialogue(
        'rivera',
        'You saw BOTH pulling and pushing across empty space! Based on your evidence, what caused Magnet B to move?'
      );
      const answers = [
        {
          label: 'Magnets create invisible magnetic fields that exert forces at a distance depending on pole orientation.',
          correct: true,
        },
        {
          label: 'Air currents pushed the magnet, so pole direction does not matter.',
          correct: false,
        },
      ];
      orderCache.getOrder('mag_intro_explain', answers, (a) => a.correct).forEach((a) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = a.label;
        b.addEventListener('click', () => {
          if (a.correct) {
            opts.audio.playSfx('powerup', 'Magnetic fields exert forces at a distance!');
            opts.onUnlockJournal(['magnetic_field', 'magnetic_poles'], ['magnetic_fields_poles'], ['disc_magnetic_noncontact']);
            opts.onSetMastery('magnetic_fields_poles', 'introduced');
            step = 'done';
            renderStepUI();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'Wait—if it were just air pushing, flipping the magnet wouldn’t switch a pull into a push! Think about the invisible magnetic field around the poles.'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else if (step === 'done') {
      badgeEl.textContent = 'DISCOVERY LOGGED!';
      objEl.textContent = 'Magnets produce invisible magnetic fields that act at a distance!';
      setDialogue(
        'rivera',
        'Spot on! Every magnet surrounds itself with an invisible magnetic field. Opposite poles (N–S) attract and like poles (N–N or S–S) repel—even across empty space! Ready to investigate pole orientations and distance?'
      );
      finishBtn.style.display = 'inline-flex';
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'sq-btn sq-btn-primary';
      nextBtn.textContent = 'Continue to Poles Lab ▸';
      nextBtn.addEventListener('click', () => {
        opts.audio.playSfx('click');
        opts.onComplete();
      });
      ctaEl.appendChild(nextBtn);
    }
  }

  flipBtn.addEventListener('click', () => {
    opts.audio.playSfx('switch');
    magnetA.angle = Math.abs(magnetA.angle) < 0.1 ? Math.PI : 0;
    if (step === 'test_repel' && Math.abs(magnetA.angle - Math.PI) < 0.1) {
      magnetA.x = 270;
      magnetB.x = 690;
      magnetBVel = 0;
    }
  });

  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    opts.audio.playSfx('click');
    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';
  });

  resetBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    resetPositions(step === 'test_repel');
  });

  finishBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onComplete();
  });

  function onPointerDown(e: PointerEvent): void {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (
      Math.abs(pt.x - magnetA.x) <= magnetA.halfLen + 18 &&
      Math.abs(pt.y - magnetA.y) <= magnetA.halfThick + 22
    ) {
      draggingA = true;
      dragOffX = pt.x - magnetA.x;
      canvas.classList.add('dragging');
      canvas.setPointerCapture(e.pointerId);
    }
  }

  function onPointerMove(e: PointerEvent): void {
    if (!draggingA) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    const maxA = magnetB.x - magnetA.halfLen - magnetB.halfLen - 8;
    magnetA.x = clamp(pt.x - dragOffX, 150, Math.max(200, maxA));
  }

  function onPointerUp(e: PointerEvent): void {
    if (draggingA) {
      draggingA = false;
      canvas.classList.remove('dragging');
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    }
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (!bodyEl.isConnected) return;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      const maxA = magnetB.x - magnetA.halfLen - magnetB.halfLen - 8;
      magnetA.x = clamp(magnetA.x + 28, 150, Math.max(200, maxA));
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      magnetA.x = clamp(magnetA.x - 28, 150, 880);
    } else if (e.key === 'f' || e.key === 'F') {
      flipBtn.click();
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  const onResize = () => vp.resize();
  window.addEventListener('resize', onResize);

  function frame(ts: number): void {
    if (!bodyEl.isConnected) {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      return;
    }
    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
    lastTs = ts;
    simTime += dt;
    if (audioCooldown > 0) audioCooldown -= dt;

    // Physics for free-gliding Magnet B on low-friction air track
    const force = computeMagnetPairForce(magnetA, magnetB);
    const accelB = clamp(force.fx * 18, -520, 520);
    magnetBVel = (magnetBVel + accelB * dt) * Math.pow(0.18, dt);
    magnetB.x += magnetBVel * dt;

    // Keep magnets from overlapping & keep B within right track bounds
    const minSep = magnetA.halfLen + magnetB.halfLen + 6;
    if (magnetB.x - magnetA.x < minSep) {
      magnetB.x = magnetA.x + minSep;
      if (magnetBVel < 0) magnetBVel = 0;
    }
    if (magnetB.x > 965) {
      magnetB.x = 965;
      magnetBVel = 0;
    }
    if (magnetB.x < 340) {
      magnetB.x = 340;
    }
    void magnetAVel;

    // Detect learning milestones
    const gapPx = Math.max(0, Math.round(magnetB.x - magnetA.x - (magnetA.halfLen + magnetB.halfLen)));
    if (step === 'test_attract' && force.mode === 'attract' && gapPx < 150 && magnetBVel < -18) {
      if (!observedAttract) {
        observedAttract = true;
        if (audioCooldown <= 0) {
          opts.audio.playSfx('hum', 'Opposite poles attract across empty space!');
          audioCooldown = 0.8;
        }
        setTimeout(() => {
          if (step === 'test_attract' && bodyEl.isConnected) {
            step = 'test_repel';
            renderStepUI();
          }
        }, 900);
      }
    }

    const facingLike = Math.abs(magnetA.angle - Math.PI) < 0.1;
    if (step === 'test_repel' && facingLike && force.mode === 'repel' && magnetBVel > 24) {
      if (!observedRepel) {
        observedRepel = true;
        if (audioCooldown <= 0) {
          opts.audio.playSfx('switch', 'Like poles repel across empty space!');
          audioCooldown = 0.8;
        }
        setTimeout(() => {
          if (step === 'test_repel' && bodyEl.isConnected) {
            step = 'explain';
            renderStepUI();
          }
        }, 900);
      }
    }

    // Draw frame
    vp.beginFrame();
    const { ctx } = vp;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.2);

    // Low-friction air-cushion track
    drawRoundRect(ctx, 76, 224, 968, 112, 16);
    ctx.fillStyle = 'rgba(10, 28, 48, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Ruler ticks along track
    ctx.strokeStyle = 'rgba(156, 238, 255, 0.25)';
    ctx.lineWidth = 1.5;
    for (let tx = 110; tx <= 1010; tx += 30) {
      const tall = (tx - 110) % 90 === 0;
      ctx.beginPath();
      ctx.moveTo(tx, 336);
      ctx.lineTo(tx, 336 - (tall ? 14 : 7));
      ctx.stroke();
    }

    // Optional Science View magnetic field lines
    if (scienceView) {
      drawMagneticFieldLines(ctx, [magnetA, magnetB], WB_VW, WB_VH, simTime, 0.78);
    }

    // Force indicator arrows between poles
    if (force.mode !== 'neutral' && gapPx < 360) {
      const midX = (magnetA.x + magnetA.halfLen + magnetB.x - magnetB.halfLen) * 0.5;
      const isAttract = force.mode === 'attract';
      const col = isAttract ? '#42e89d' : '#ffb742';
      ctx.save();
      ctx.font = '700 16px "Chakra Petch", sans-serif';
      ctx.fillStyle = col;
      ctx.textAlign = 'center';
      ctx.fillText(isAttract ? '→  ATTRACTING  ←' : '←  REPELLING  →', midX, 206);
      ctx.restore();
    }

    // Draw Magnets
    drawBarMagnet(ctx, magnetA, {
      highlight: draggingA || step === 'test_attract' || step === 'test_repel',
      label: 'MAGNET A (DRAG ME)',
      scienceView,
      simTime,
    });
    drawBarMagnet(ctx, magnetB, {
      highlight: Math.abs(magnetBVel) > 15,
      label: 'MAGNET B (FREE GLIDER)',
      scienceView,
      simTime,
    });

    // Top telemetry HUD pill inside canvas
    drawRoundRect(ctx, 76, 36, 350, 62, 10);
    ctx.fillStyle = 'rgba(7, 21, 37, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    const pct = clamp(Math.round((force.strength / 18) * 100), 0, 100);
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'left';
    ctx.fillText(`NON-CONTACT FORCE: ${force.mode.toUpperCase()} (${pct}%)`, 94, 60);

    drawRoundRect(ctx, 94, 70, 312, 14, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    if (pct > 0) {
      drawRoundRect(ctx, 94, 70, Math.max(12, (312 * pct) / 100), 14, 7);
      ctx.fillStyle = force.mode === 'attract' ? '#42e89d' : '#ffb742';
      ctx.fill();
    }

    // Gap distance readout
    drawRoundRect(ctx, 780, 36, 264, 62, 10);
    ctx.fillStyle = 'rgba(7, 21, 37, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 183, 66, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.textAlign = 'left';
    ctx.fillText(`GAP DISTANCE: ${(gapPx / 28).toFixed(1)} cm`, 798, 62);
    ctx.font = '400 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#cde5f7';
    ctx.fillText(
      `Facing Poles: ${Math.abs(magnetA.angle) < 0.1 ? 'N' : 'S'} ↔ S`,
      798,
      84
    );

    vp.endFrame();
    rafId = requestAnimationFrame(frame);
  }

  renderStepUI();
  rafId = requestAnimationFrame(frame);
  void rafId;
}
