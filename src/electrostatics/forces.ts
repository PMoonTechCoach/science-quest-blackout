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
import { FORCE_SCENARIOS, ForcePairDef } from './data';

export interface ForcesCallbacks {
  audio: AudioManager;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

type ChargeSign = 'positive' | 'negative';
type ObjectKind = 'sphere' | 'balloon' | 'wool' | 'glass_rod' | 'comb';

function getScenarioKinds(sc: ForcePairDef): { left: ObjectKind; right: ObjectKind } {
  if (sc.id === 'ind_two_balloons') return { left: 'balloon', right: 'balloon' };
  if (sc.id === 'ind_balloon_wool') return { left: 'balloon', right: 'wool' };
  if (sc.id === 'ind_two_glass') return { left: 'glass_rod', right: 'glass_rod' };
  if (sc.id === 'ind_comb_strip') return { left: 'comb', right: 'glass_rod' };
  return { left: 'sphere', right: 'sphere' };
}

export function mountForcesExperiment(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  callbacks: ForcesCallbacks
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/balloon_workbench.png');
  const sphereImg = getWorkbenchImage('assets/sprites/charged_pith_sphere.png');
  const balloonImg = getWorkbenchImage('assets/sprites/balloon_lab.png');
  const woolImg = getWorkbenchImage('assets/sprites/wool_cloth.png');
  const glassRodImg = getWorkbenchImage('assets/sprites/charged_glass_rod.png');
  const combImg = getWorkbenchImage('assets/sprites/plastic_comb.png');

  const guidedList = FORCE_SCENARIOS.filter((s) => s.phase === 'guided');
  const indepList = FORCE_SCENARIOS.filter((s) => s.phase === 'independent');

  let mode: 'guided' | 'independent' | 'sandbox' = 'guided';
  let idx = 0;
  let prediction: 'attract' | 'repel' | null = null;
  let tested = false;
  let scienceView = false;
  let showMovePad = false;
  const guidedDone = new Set<string>();
  const indepCorrect = new Set<string>();
  let masteryVerified = false;
  let speaker: 'brooks' | 'nova' = 'brooks';
  let feedback =
    'Welcome to the Electrostatic Forces Station! Predict whether these two charged objects will ATTRACT or REPEL, then drag the left object closer or farther to observe how distance and charge affect the force!';

  // Sandbox custom charges
  let sandboxLeft: ChargeSign = 'positive';
  let sandboxRight: ChargeSign = 'negative';

  // Free 2D movable left object + damped pendulum right object
  let leftX = 270;
  let leftY = 290;
  let draggingLeft = false;
  let dragOffX = 0;
  let dragOffY = 0;

  let rightAngle = 0;
  let rightAngVel = 0;
  let simTime = 0;

  // Keyboard & accessible D-pad
  const keysDown = new Set<string>();
  const padDir = { dx: 0, dy: 0 };

  function currentScenario(): ForcePairDef {
    if (mode === 'sandbox') {
      const outcome: 'attract' | 'repel' = sandboxLeft === sandboxRight ? 'repel' : 'attract';
      return {
        id: 'sandbox_custom',
        title: 'Free Explore: Custom Charge Pair',
        leftCharge: sandboxLeft,
        rightCharge: sandboxRight,
        leftLabel: `Test Sphere A (${sandboxLeft === 'positive' ? '+' : '−'})`,
        rightLabel: `Suspended Sphere B (${sandboxRight === 'positive' ? '+' : '−'})`,
        outcome,
        phase: 'guided',
        context: 'Experiment freely with charge combinations and distance!',
        explanation:
          outcome === 'attract'
            ? 'Opposite charges (+ and −) attract each other across empty space, and the pull grows much stronger as distance shrinks!'
            : 'Like charges repel each other across empty space, and the push grows much stronger as distance shrinks!',
      };
    }
    return mode === 'guided' ? guidedList[idx] : indepList[idx];
  }

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="fo-badge">1. PREDICT</span>
          <span id="fo-obj">Predict Attract or Repel below, then drag the charged object closer to test!</span>
        </div>
        <div class="bw-top-actions" id="fo-top-actions">
          <button class="sq-btn sq-btn-sm" id="fo-flip-l" type="button" style="display:none;">Flip Left (+ / −)</button>
          <button class="sq-btn sq-btn-sm" id="fo-flip-r" type="button" style="display:none;">Flip Right (+ / −)</button>
          <button class="sq-btn bw-sci-toggle" id="fo-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="fo-stage">
        <canvas class="bw-canvas" id="fo-canvas" role="img" aria-label="Interactive electrostatic attraction and repulsion testing station"></canvas>
        <div class="bw-kbd-pad" id="fo-kbd-pad" aria-label="Accessible object movement controls">
          <button class="sq-btn bw-dpad-btn" data-fpad="left" type="button" aria-label="Move object left">◀</button>
          <div style="display:flex; flex-direction:column; gap:4px;">
            <button class="sq-btn bw-dpad-btn" data-fpad="up" type="button" aria-label="Move object up">▲</button>
            <button class="sq-btn bw-dpad-btn" data-fpad="down" type="button" aria-label="Move object down">▼</button>
          </div>
          <button class="sq-btn bw-dpad-btn" data-fpad="right" type="button" aria-label="Move object right">▶</button>
          <div class="bw-kbd-hint">Drag freely or use Arrow / WASD keys to test distance!</div>
        </div>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-brooks" id="fo-portrait">${portraitImgHtml('brooks', 'Dr. Amara Brooks')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-brooks" id="fo-speaker">Dr. Amara Brooks</div>
          <p class="bw-dialogue-msg" id="fo-msg"></p>
          <div class="bw-choices-row" id="fo-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="fo-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
      <button class="sq-btn sq-btn-primary sq-btn-sm" id="fo-slide-btn" type="button" disabled>⚡ Move Closer</button>
      <button class="sq-btn sq-btn-sm" id="fo-kbd-toggle" type="button" aria-pressed="false">⌨️ Move Controls</button>
      <button class="sq-btn sq-btn-sm" id="fo-sandbox-btn" type="button">🧪 Free Explore Charges</button>
      <button class="sq-btn sq-btn-sm" id="fo-restart" type="button">↻ Restart Lab</button>
    </div>
    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;" id="fo-foot-right"></div>
  `;

  const stageWrap = bodyEl.querySelector('#fo-stage') as HTMLElement;
  const canvas = bodyEl.querySelector('#fo-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#fo-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#fo-obj') as HTMLElement;
  const flipLBtn = bodyEl.querySelector('#fo-flip-l') as HTMLButtonElement;
  const flipRBtn = bodyEl.querySelector('#fo-flip-r') as HTMLButtonElement;
  const sciBtn = bodyEl.querySelector('#fo-sci') as HTMLButtonElement;
  const kbdPadEl = bodyEl.querySelector('#fo-kbd-pad') as HTMLElement;
  const portraitEl = bodyEl.querySelector('#fo-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#fo-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#fo-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#fo-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#fo-cta') as HTMLElement;
  const slideBtn = footerEl.querySelector('#fo-slide-btn') as HTMLButtonElement;
  const kbdToggleBtn = footerEl.querySelector('#fo-kbd-toggle') as HTMLButtonElement;
  const sandboxBtn = footerEl.querySelector('#fo-sandbox-btn') as HTMLButtonElement;
  const footRight = footerEl.querySelector('#fo-foot-right') as HTMLElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function evaluateOutcome(): void {
    if (mode === 'sandbox' || tested || !prediction) return;
    tested = true;
    const sc = currentScenario();
    const correct = prediction === sc.outcome;
    callbacks.audio.playSfx(
      sc.outcome === 'repel' ? 'spark' : 'hum',
      sc.outcome === 'repel' ? 'Like charges repelled across space!' : 'Opposite charges attracted across space!'
    );

    if (mode === 'guided') {
      guidedDone.add(sc.id);
      callbacks.onUnlockJournal(['attraction_repulsion_vocab'], ['attraction_repulsion'], []);
      callbacks.onSetMastery('attraction_repulsion', 'practiced');
      speaker = correct ? 'brooks' : 'nova';
      feedback = correct
        ? `Spot-on! ${sc.explanation} Try sliding it closer and farther to see how distance changes the force!`
        : `Look closely at the motion! ${sc.explanation} Drag closer and farther to observe how distance affects the force.`;
    } else {
      if (correct) {
        indepCorrect.add(sc.id);
        speaker = 'brooks';
        feedback = `Excellent independent prediction! ${sc.explanation}`;
        if (indepCorrect.size >= indepList.length) {
          masteryVerified = true;
          callbacks.onUnlockJournal(
            ['attraction_repulsion_vocab'],
            ['attraction_repulsion'],
            ['disc_electrostatic_forces']
          );
          callbacks.onSetMastery('attraction_repulsion', 'mastered');
          feedback =
            'Outstanding mastery! You accurately predicted and tested attraction and repulsion across every pair! Feel free to explore custom charge combinations or continue to the Discharge Lab!';
        }
      } else {
        indepCorrect.delete(sc.id);
        speaker = 'nova';
        feedback = `Not quite! ${sc.explanation} Let’s test it again on the next round to prove mastery!`;
      }
    }
    syncUi();
  }

  function syncUi(): void {
    const sc = currentScenario();
    const allGuided = guidedDone.size >= guidedList.length;

    flipLBtn.style.display = mode === 'sandbox' ? 'inline-flex' : 'none';
    flipRBtn.style.display = mode === 'sandbox' ? 'inline-flex' : 'none';
    flipLBtn.textContent = `Left Charge: ${sandboxLeft === 'positive' ? '+ POS' : '− NEG'}`;
    flipRBtn.textContent = `Right Charge: ${sandboxRight === 'positive' ? '+ POS' : '− NEG'}`;
    sandboxBtn.textContent =
      mode === 'sandbox' ? '← Return to Lab Trials' : '🧪 Free Explore Charges';

    if (mode === 'sandbox') {
      badgeEl.textContent = 'FREE EXPLORE';
      objEl.textContent =
        'Drag the left sphere anywhere & flip charges (+ / −) to compare attraction, repulsion, and distance!';
    } else {
      badgeEl.textContent =
        mode === 'guided'
          ? `GUIDED (${guidedDone.size}/${guidedList.length})`
          : `APPLY (${indepCorrect.size}/${indepList.length})`;
      objEl.textContent = !prediction
        ? `${sc.title}: ${sc.context} Make your prediction first!`
        : !tested
        ? 'Drag the left charged object closer to the suspended object to test the electrical force!'
        : `Observed: ${sc.outcome === 'attract' ? 'OPPOSITE CHARGES ATTRACT' : 'LIKE CHARGES REPEL'}! Test different distances!`;
    }

    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';

    const isBrooks = speaker === 'brooks';
    portraitEl.className = `bw-portrait ${isBrooks ? 'speaker-brooks' : ''}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isBrooks ? 'Dr. Amara Brooks' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isBrooks ? 'speaker-brooks' : ''}`;
    speakerEl.textContent = isBrooks ? 'Dr. Amara Brooks' : 'NOVA';
    msgEl.textContent = feedback;

    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';

    if (mode === 'sandbox') {
      if (masteryVerified) {
        ctaEl.innerHTML = `<button class="sq-btn sq-btn-success" id="fo-finish-sb" type="button">Continue to Discharge Lab ▸</button>`;
        ctaEl.querySelector('#fo-finish-sb')?.addEventListener('click', () => callbacks.onComplete());
      }
    } else if (!prediction) {
      choicesEl.innerHTML = `
        <button class="bw-choice-btn" data-fp="attract" type="button">→ ← Predict: Attract (Pull Together)</button>
        <button class="bw-choice-btn" data-fp="repel" type="button">← → Predict: Repel (Push Apart)</button>
      `;
      choicesEl.querySelectorAll<HTMLButtonElement>('[data-fp]').forEach((b) => {
        b.addEventListener('click', () => {
          prediction = b.dataset.fp as 'attract' | 'repel';
          callbacks.audio.playSfx('click');
          speaker = 'nova';
          feedback = `Prediction locked (${prediction.toUpperCase()}). Now drag the left object closer to the suspended object and watch how it responds!`;
          syncUi();
        });
      });
    } else if (!tested) {
      ctaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="fo-cta-slide" type="button">⚡ Move Closer</button>`;
      ctaEl.querySelector('#fo-cta-slide')?.addEventListener('click', () => {
        leftX = 505;
        leftY = 290;
        evaluateOutcome();
      });
    } else if (masteryVerified) {
      ctaEl.innerHTML = `<button class="sq-btn sq-btn-success" id="fo-finish" type="button">Investigate Static Discharge ▸</button>`;
      ctaEl.querySelector('#fo-finish')?.addEventListener('click', () => callbacks.onComplete());
    } else if (mode === 'guided' && allGuided) {
      ctaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="fo-to-indep" type="button">Start Real-World Challenge ▸</button>`;
      ctaEl.querySelector('#fo-to-indep')?.addEventListener('click', () => {
        mode = 'independent';
        idx = 0;
        prediction = null;
        tested = false;
        leftX = 270;
        leftY = 290;
        rightAngle = 0;
        speaker = 'brooks';
        feedback =
          'Now apply what you discovered to 4 real-world charged object pairs! Predict first, then drag them close to test!';
        callbacks.audio.playSfx('click');
        syncUi();
      });
    } else {
      ctaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="fo-next" type="button">Next Pair ▸</button>`;
      ctaEl.querySelector('#fo-next')?.addEventListener('click', () => {
        const list = mode === 'guided' ? guidedList : indepList;
        const doneSet = mode === 'guided' ? guidedDone : indepCorrect;
        let nextIdx = list.findIndex((s, i) => i > idx && !doneSet.has(s.id));
        if (nextIdx < 0) nextIdx = list.findIndex((s) => !doneSet.has(s.id));
        if (nextIdx < 0) nextIdx = (idx + 1) % list.length;
        idx = nextIdx;
        prediction = null;
        tested = false;
        leftX = 270;
        leftY = 290;
        rightAngle = 0;
        speaker = 'nova';
        feedback = 'Examine the charges on this new pair and make your prediction before testing!';
        callbacks.audio.playSfx('click');
        syncUi();
      });
    }

    slideBtn.disabled = mode === 'sandbox' || !prediction || tested;
    footRight.innerHTML = `
      <span style="font-size:15px; color:#d8b4fe; font-weight:700;">
        ${
          mode === 'sandbox'
            ? 'Free Explore Mode'
            : mode === 'guided'
            ? `Guided: ${guidedDone.size}/${guidedList.length}`
            : `Challenge: ${indepCorrect.size}/${indepList.length}`
        }
      </span>
      ${
        masteryVerified
          ? `<button class="sq-btn sq-btn-success sq-btn-sm" id="fo-foot-fin" type="button">Continue ▸</button>`
          : ''
      }
    `;
    footRight.querySelector('#fo-foot-fin')?.addEventListener('click', () => callbacks.onComplete());
  }

  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    callbacks.audio.playSfx('click', scienceView ? 'Science View enabled' : 'Science View hidden');
    syncUi();
  });

  flipLBtn.addEventListener('click', () => {
    sandboxLeft = sandboxLeft === 'positive' ? 'negative' : 'positive';
    callbacks.audio.playSfx('switch');
    syncUi();
  });

  flipRBtn.addEventListener('click', () => {
    sandboxRight = sandboxRight === 'positive' ? 'negative' : 'positive';
    callbacks.audio.playSfx('switch');
    syncUi();
  });

  sandboxBtn.addEventListener('click', () => {
    callbacks.audio.playSfx('click');
    if (mode === 'sandbox') {
      mode = guidedDone.size >= guidedList.length ? 'independent' : 'guided';
      prediction = null;
      tested = false;
      leftX = 270;
      leftY = 290;
      speaker = 'brooks';
      feedback = 'Back to our lab trials! Make your prediction and drag the object to test.';
    } else {
      mode = 'sandbox';
      leftX = 320;
      leftY = 290;
      speaker = 'nova';
      feedback =
        'Free Explore active! Flip the left or right charge (+ / −) and drag the sphere closer or farther to observe how charge and distance change the electric force!';
    }
    syncUi();
  });

  slideBtn.addEventListener('click', () => {
    leftX = 505;
    leftY = 290;
    evaluateOutcome();
  });

  kbdToggleBtn.addEventListener('click', () => {
    showMovePad = !showMovePad;
    kbdPadEl.classList.toggle('visible', showMovePad);
    kbdToggleBtn.setAttribute('aria-pressed', String(showMovePad));
    callbacks.audio.playSfx('click');
  });

  kbdPadEl.querySelectorAll<HTMLButtonElement>('[data-fpad]').forEach((btn) => {
    const dir = btn.dataset.fpad;
    const setDir = (active: boolean) => {
      if (!active) {
        padDir.dx = 0;
        padDir.dy = 0;
        return;
      }
      if (dir === 'left') padDir.dx = -1;
      if (dir === 'right') padDir.dx = 1;
      if (dir === 'up') padDir.dy = -1;
      if (dir === 'down') padDir.dy = 1;
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      setDir(true);
    });
    btn.addEventListener('pointerup', () => setDir(false));
    btn.addEventListener('pointerleave', () => setDir(false));
    btn.addEventListener('pointercancel', () => setDir(false));
  });

  footerEl.querySelector('#fo-restart')?.addEventListener('click', () => {
    mode = 'guided';
    idx = 0;
    prediction = null;
    tested = false;
    guidedDone.clear();
    indepCorrect.clear();
    masteryVerified = false;
    leftX = 270;
    leftY = 290;
    rightAngle = 0;
    rightAngVel = 0;
    speaker = 'brooks';
    feedback = 'Lab reset! Predict whether the first charged pair will attract or repel.';
    callbacks.audio.playSfx('click');
    syncUi();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'sandbox' && !prediction) {
      callbacks.audio.playSfx('blip');
      speaker = 'nova';
      feedback = 'Make your prediction below first—scientists always predict before testing!';
      syncUi();
      return;
    }
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (Math.hypot(pt.x - leftX, pt.y - leftY) < 110) {
      draggingLeft = true;
      dragOffX = leftX - pt.x;
      dragOffY = leftY - pt.y;
      canvas.classList.add('dragging');
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!draggingLeft) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    leftX = clamp(pt.x + dragOffX, 140, 565);
    leftY = clamp(pt.y + dragOffY, 130, 390);
    if (leftX >= 455 && !tested && mode !== 'sandbox') {
      evaluateOutcome();
    }
  });

  const endDrag = (e: PointerEvent) => {
    if (!draggingLeft) return;
    draggingLeft = false;
    canvas.classList.remove('dragging');
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  const onKeyDown = (e: KeyboardEvent) => {
    if (!bodyEl.isConnected) return;
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's'].includes(k)) {
      keysDown.add(k);
      if (k.startsWith('arrow')) e.preventDefault();
    } else if (k === 'v') {
      scienceView = !scienceView;
      syncUi();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keysDown.delete(e.key.toLowerCase());
  const onResize = () => vp.resize();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onResize);

  function drawChargedObject(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    kind: ObjectKind,
    charge: ChargeSign,
    label: string,
    glowStrength: number
  ): void {
    const isPos = charge === 'positive';
    const accent = isPos ? '#ffb742' : '#38e0f5';

    ctx.save();
    // Electrostatic aura halo
    const auraR = 76 + glowStrength * 26;
    const aura = ctx.createRadialGradient(x, y, 16, x, y, auraR);
    aura.addColorStop(
      0,
      isPos
        ? `rgba(255, 183, 66, ${0.22 + glowStrength * 0.2})`
        : `rgba(56, 224, 245, ${0.22 + glowStrength * 0.2})`
    );
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Draw realistic raster sprite
    if (kind === 'balloon' && balloonImg.complete && balloonImg.naturalWidth > 0) {
      ctx.drawImage(balloonImg, x - 62, y - 74, 124, 148);
    } else if (kind === 'wool' && woolImg.complete && woolImg.naturalWidth > 0) {
      ctx.drawImage(woolImg, x - 72, y - 54, 144, 108);
    } else if (kind === 'glass_rod' && glassRodImg.complete && glassRodImg.naturalWidth > 0) {
      ctx.drawImage(glassRodImg, 40, 0, 432, 32, x - 88, y - 16, 176, 32);
    } else if (kind === 'comb' && combImg.complete && combImg.naturalWidth > 0) {
      ctx.drawImage(combImg, 40, 24, 432, 102, x - 86, y - 24, 172, 48);
    } else if (sphereImg.complete && sphereImg.naturalWidth > 0) {
      // Metallic electrostatic pith sphere with suspension ring
      ctx.drawImage(sphereImg, 0, 224, 256, 288, x - 56, y - 66, 112, 126);
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 50, 0, Math.PI * 2);
      ctx.fillStyle = isPos ? '#c97118' : '#186a9e';
      ctx.fill();
    }

    // Crisp charge badge pill (not relying on color alone — always shows + or −)
    const badgeY = kind === 'balloon' ? y - 6 : y;
    drawRoundRect(ctx, x - 24, badgeY - 18, 48, 36, 18);
    ctx.fillStyle = isPos ? 'rgba(92, 46, 8, 0.9)' : 'rgba(8, 44, 72, 0.9)';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.font = '700 28px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isPos ? '+' : '−', x, badgeY + 1);

    // Science View extra distributed charge particles around object surface
    if (scienceView) {
      const sym = isPos ? '+' : '−';
      const pts = [
        { ox: -42, oy: -28 },
        { ox: 42, oy: -28 },
        { ox: -46, oy: 18 },
        { ox: 46, oy: 18 },
        { ox: 0, oy: -48 },
        { ox: 0, oy: 42 },
      ];
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(x + p.ox, y + p.oy, 10, 0, Math.PI * 2);
        ctx.fillStyle = isPos ? 'rgba(255, 183, 66, 0.92)' : 'rgba(56, 224, 245, 0.92)';
        ctx.fill();
        ctx.font = '700 14px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#061322';
        ctx.fillText(sym, x + p.ox, y + p.oy + 0.5);
      }
    }

    // Readable object nameplate below
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 15px "Chakra Petch", sans-serif';
    const tw = ctx.measureText(label).width;
    drawRoundRect(ctx, x - tw * 0.5 - 12, y + 66, tw + 24, 28, 7);
    ctx.fillStyle = 'rgba(7, 21, 37, 0.9)';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#eef7ff';
    ctx.fillText(label, x, y + 85);

    ctx.restore();
  }

  let lastTs = performance.now();
  function frame(ts: number): void {
    if (!bodyEl.isConnected) {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      return;
    }
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    simTime += isReducedMotion() ? 0 : dt;

    // Keyboard / D-pad movement
    if (mode === 'sandbox' || prediction) {
      let mx = padDir.dx;
      let my = padDir.dy;
      if (keysDown.has('arrowleft') || keysDown.has('a')) mx -= 1;
      if (keysDown.has('arrowright') || keysDown.has('d')) mx += 1;
      if (keysDown.has('arrowup') || keysDown.has('w')) my -= 1;
      if (keysDown.has('arrowdown') || keysDown.has('s')) my += 1;
      if (mx !== 0 || my !== 0) {
        const mag = Math.hypot(mx, my) || 1;
        leftX = clamp(leftX + (mx / mag) * 280 * dt, 140, 565);
        leftY = clamp(leftY + (my / mag) * 240 * dt, 130, 390);
        if (leftX >= 455 && !tested && mode !== 'sandbox') {
          evaluateOutcome();
        }
      }
    }

    const sc = currentScenario();
    const isAttract = sc.outcome === 'attract';
    const pivotX = 740;
    const pivotY = 82;
    const cordLen = 212;

    // Real-time inverse-square Coulomb force calculation based on 2D distance
    const rxEst = pivotX + Math.sin(rightAngle) * cordLen;
    const ryEst = pivotY + Math.cos(rightAngle) * cordLen;
    const distPx = Math.max(95, Math.hypot(rxEst - leftX, ryEst - leftY));
    const inverseSq = clamp(Math.pow(175 / distPx, 2), 0.04, 1.35);
    const activeForce = mode === 'sandbox' || Boolean(prediction);
    const forcePct = activeForce ? clamp(Math.round(inverseSq * 78), 4, 100) : 0;

    // Torque on suspended pendulum from horizontal Coulomb force
    const dirSign = isAttract ? -1 : 1;
    const targetAng = activeForce ? clamp(dirSign * inverseSq * 0.44, -0.48, 0.48) : 0;
    const acc = (targetAng - rightAngle) * 28 - rightAngVel * 5.6;
    rightAngVel += acc * dt;
    rightAngle += rightAngVel * dt;

    const rx = pivotX + Math.sin(rightAngle) * cordLen;
    const ry = pivotY + Math.cos(rightAngle) * cordLen;

    const { ctx } = vp;
    vp.beginFrame();
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.24);

    // Overhead anodized gantry bar
    const gGrad = ctx.createLinearGradient(0, 54, 0, 82);
    gGrad.addColorStop(0, '#3a5878');
    gGrad.addColorStop(0.5, '#1d3754');
    gGrad.addColorStop(1, '#0e2036');
    drawRoundRect(ctx, 110, 56, 900, 26, 8);
    ctx.fillStyle = gGrad;
    ctx.fill();
    ctx.strokeStyle = '#7ea6c9';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Brass suspension mount at pivot
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#e6b85c';
    ctx.fill();
    ctx.strokeStyle = '#fff0b3';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Insulated silk suspension thread
    ctx.strokeStyle = '#d9ecff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY + 6);
    ctx.lineTo(rx, ry - 52);
    ctx.stroke();

    // Movable insulated glass stand & base under left object
    ctx.strokeStyle = 'rgba(176, 224, 255, 0.65)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(leftX, leftY + 46);
    ctx.lineTo(leftX, 434);
    ctx.stroke();
    drawRoundRect(ctx, leftX - 44, 428, 88, 18, 7);
    ctx.fillStyle = '#203b59';
    ctx.fill();
    ctx.strokeStyle = activeForce ? '#ffd27d' : '#6485a6';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Floor ruler rail
    drawRoundRect(ctx, 110, 444, 900, 14, 6);
    ctx.fillStyle = 'rgba(10, 28, 48, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Science View curved electric field lines & force arrows
    if (scienceView || (activeForce && forcePct > 18)) {
      ctx.save();
      const lineCol = isAttract ? 'rgba(66, 232, 157, 0.8)' : 'rgba(216, 180, 254, 0.8)';
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 2.8;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -(simTime * (isAttract ? 28 : -28));

      for (let curve = -1; curve <= 1; curve++) {
        ctx.beginPath();
        ctx.moveTo(leftX + 54, leftY + curve * 18);
        const mx = (leftX + rx) * 0.5;
        const my = (leftY + ry) * 0.5 + curve * (isAttract ? 24 : 58);
        if (isAttract) {
          ctx.quadraticCurveTo(mx, my, rx - 54, ry + curve * 18);
        } else {
          ctx.quadraticCurveTo(mx - 12, my, mx + 8, my + curve * 46);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Directional force arrow on suspended object
      const arrowLen = 28 + forcePct * 0.52;
      const ax1 = rx + (isAttract ? -60 : 60);
      const ax2 = ax1 + (isAttract ? -arrowLen : arrowLen);
      ctx.strokeStyle = isAttract ? '#42e89d' : '#ffd27d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ax1, ry);
      ctx.lineTo(ax2, ry);
      ctx.stroke();
      ctx.fillStyle = isAttract ? '#42e89d' : '#ffd27d';
      ctx.beginPath();
      ctx.moveTo(ax2, ry);
      ctx.lineTo(ax2 + (isAttract ? 11 : -11), ry - 7);
      ctx.lineTo(ax2 + (isAttract ? 11 : -11), ry + 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Draw realistic objects
    const kinds = getScenarioKinds(sc);
    drawChargedObject(ctx, leftX, leftY, kinds.left, sc.leftCharge, sc.leftLabel, forcePct / 100);
    drawChargedObject(ctx, rx, ry, kinds.right, sc.rightCharge, sc.rightLabel, forcePct / 100);

    // Live Telemetry HUD (Distance & Coulomb Force Strength)
    drawRoundRect(ctx, 24, 96, 266, 70, 10);
    ctx.fillStyle = 'rgba(7, 21, 37, 0.92)';
    ctx.fill();
    ctx.strokeStyle = isAttract ? '#42e89d' : '#c084fc';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.fillStyle = isAttract ? '#42e89d' : '#d8b4fe';
    ctx.textAlign = 'left';
    ctx.fillText(
      activeForce ? `FORCE: ${isAttract ? 'ATTRACT' : 'REPEL'} (${forcePct}%)` : 'FORCE: LOCKED (PREDICT FIRST)',
      38,
      121
    );
    drawRoundRect(ctx, 38, 132, 236, 14, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    if (forcePct > 0) {
      drawRoundRect(ctx, 38, 132, Math.max(12, (236 * forcePct) / 100), 14, 7);
      ctx.fillStyle = isAttract ? '#42e89d' : '#c084fc';
      ctx.fill();
    }
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.fillText(`DISTANCE: ${((distPx - 95) / 26).toFixed(1)} cm  (Closer = Stronger!)`, 38, 160);

    if (activeForce && !tested && mode !== 'sandbox') {
      ctx.font = '700 15px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffd27d';
      ctx.textAlign = 'center';
      ctx.fillText('DRAG OBJECT CLOSER OR FARTHER ▶', leftX + 20, 488);
    }

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  syncUi();
  requestAnimationFrame(frame);
}
