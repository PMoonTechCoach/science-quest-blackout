import { AudioManager } from '../audio';
import { MasteryLevel } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawAnalogAmmeter,
  drawLightBulb,
  drawRoundRect,
  drawWireSegment,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
  isReducedMotion,
} from '../ui/workbenchCanvas';
import { QuestionOrderCache } from '../utils/shuffle';

export interface GeneratorLabState {
  testedSlow: boolean;
  testedFast: boolean;
  testedStopped: boolean;
  scienceView: boolean;
  stage: 'crank' | 'explain' | 'done';
}

export interface GeneratorLabOptions {
  audio: AudioManager;
  initialState?: Partial<GeneratorLabState>;
  onStateChange?: (state: GeneratorLabState) => void;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

const GENERATOR_EXPLAIN_CHOICES = [
  {
    id: 'gen_mech_to_elec',
    label:
      'A generator transforms Mechanical → Electrical energy (via electromagnetic induction), whereas a motor transforms Electrical → Mechanical energy.',
    correct: true,
  },
  {
    id: 'same_dir',
    label: 'Generators and motors perform the exact same energy transformation in the same direction.',
    correct: false,
  },
  {
    id: 'stays_lit',
    label: 'A hand-cranked generator keeps lighting the bulb brightly even after you stop turning the crank.',
    correct: false,
  },
];

export function mountGeneratorLab(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: GeneratorLabOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/electromagnetic_workbench.png');
  const init = opts.initialState;
  const orderCache = new QuestionOrderCache();

  let crankAngle = 0;
  let crankSpeed = 0; // rad/s smoothed
  let draggingCrank = false;
  let prevDragAngle = 0;
  let slowAccum = 0;
  let fastAccum = 0;
  let peakSpeedReached = 0;

  let testedSlow = init?.testedSlow ?? false;
  let testedFast = init?.testedFast ?? false;
  let testedStopped = init?.testedStopped ?? false;
  let scienceView = init?.scienceView ?? false;
  let stage: GeneratorLabState['stage'] = init?.stage ?? 'crank';
  let simTime = 0;
  let lastTs = 0;

  const crankCenterX = 218;
  const crankCenterY = 285;
  const crankRadius = 86;
  const genCenterX = 485;
  const genCenterY = 285;

  function emitState(): void {
    opts.onStateChange?.({
      testedSlow,
      testedFast,
      testedStopped,
      scienceView,
      stage,
    });
  }

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="gn-badge">GENERATOR TESTS: 0 / 3</span>
          <span id="gn-obj">Grab and rotate the hand crank in circles—try slow, fast, and stopping!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn bw-sci-toggle" id="gn-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="gn-stage-wrap">
        <canvas class="bw-canvas" id="gn-canvas" tabindex="0" role="img" aria-label="Hands-on hand-cranked electrical generator connected by wires to an electrical output meter and light bulb"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-ellis" id="gn-portrait">${portraitImgHtml('ellis', 'Dr. Jordan Ellis')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-ellis" id="gn-speaker">DR. JORDAN ELLIS</div>
          <p class="bw-dialogue-msg" id="gn-msg"></p>
          <div class="bw-choices-row" id="gn-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="gn-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">Hands-On Control: <strong>Click &amp; Drag the Crank Handle</strong> in circles (or tap Arrow keys) • Watch <strong>Mechanical → Electrical → Light &amp; Thermal</strong>!</span>
    <button class="sq-btn sq-btn-success" id="gn-finish" type="button" style="display:none;">Continue to Motor or Generator? ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#gn-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#gn-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#gn-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#gn-obj') as HTMLElement;
  const sciBtn = bodyEl.querySelector('#gn-sci') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#gn-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#gn-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#gn-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#gn-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#gn-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#gn-finish') as HTMLButtonElement;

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

    const count = (testedSlow ? 1 : 0) + (testedFast ? 1 : 0) + (testedStopped ? 1 : 0);

    if (stage === 'crank') {
      badgeEl.textContent = `GENERATOR TESTS: ${count} / 3`;
      const todo: string[] = [];
      if (!testedSlow) todo.push('Rotate the crank slowly');
      if (!testedFast) todo.push('Spin the crank faster');
      if (!testedStopped) todo.push('Stop turning & watch output drop to 0V');
      objEl.textContent = todo.length > 0 ? `Try: ${todo[0]}` : 'All rotation speeds tested! Ready to compare!';
      setDialogue(
        'ellis',
        todo.length > 0
          ? `Notice there is NO battery on this station! Physically drag the amber crank handle in circles to spin the generator shaft. Try: ${todo.join(' • ')}.`
          : 'Outstanding! Faster mechanical rotation induced higher electrical output and lit the bulb brighter—and stopping rotation dropped the output right back to zero!'
      );
      if (count >= 3) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sq-btn sq-btn-primary';
        btn.textContent = 'Compare Motors & Generators ▸';
        btn.addEventListener('click', () => {
          opts.audio.playSfx('click');
          stage = 'explain';
          renderDock();
        });
        ctaEl.appendChild(btn);
      }
    } else if (stage === 'explain') {
      badgeEl.textContent = 'ENERGY TRANSFORMATION MODEL';
      objEl.textContent = 'How does an electrical generator differ from an electric motor?';
      setDialogue(
        'ellis',
        'Look at the Energy Transformation chain across the top of the station. Which statement accurately compares generators and motors?'
      );
      const shuffled = orderCache.getOrder(
        'generator_explain',
        GENERATOR_EXPLAIN_CHOICES,
        (c) => c.correct
      );
      shuffled.forEach((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.dataset.choiceId = o.id;
        b.textContent = o.label;
        b.addEventListener('click', () => {
          if (o.correct) {
            opts.audio.playSfx('powerup', 'Electrical generator concept mastered!');
            opts.onUnlockJournal(
              ['electric_generator', 'energy_machine_transform'],
              ['electric_generators_concept'],
              ['disc_energy_generator']
            );
            opts.onSetMastery('electric_generators_concept', 'practiced');
            stage = 'done';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'Look at your hand-cranked experiment! YOUR mechanical motion went IN to spin the coil inside the magnets, and electrical energy came OUT to light the bulb (light + thermal energy)!'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else {
      badgeEl.textContent = '★ GENERATOR MASTERED';
      objEl.textContent = 'MECHANICAL → ELECTRICAL → LIGHT & THERMAL ENERGY!';
      setDialogue(
        'ellis',
        'Brilliant! You can keep experimenting with the crank, or continue to compare real-world Motors and Generators!'
      );
      finishBtn.style.display = 'inline-flex';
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

  // Physical mouse / touchpad circular cranking
  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (Math.hypot(pt.x - crankCenterX, pt.y - crankCenterY) < 155) {
      draggingCrank = true;
      prevDragAngle = Math.atan2(pt.y - crankCenterY, pt.x - crankCenterX);
      canvas.classList.add('dragging');
      canvas.setPointerCapture(e.pointerId);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!draggingCrank) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    const dist = Math.hypot(pt.x - crankCenterX, pt.y - crankCenterY);
    if (dist < 14) return;
    const a = Math.atan2(pt.y - crankCenterY, pt.x - crankCenterX);
    let da = a - prevDragAngle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    prevDragAngle = a;
    crankAngle += da;
    const instantSpeed = clamp(Math.abs(da) * 44, 0, 12);
    crankSpeed = crankSpeed * 0.45 + instantSpeed * 0.55;
    peakSpeedReached = Math.max(peakSpeedReached, crankSpeed);
  });

  canvas.addEventListener('pointerup', () => {
    draggingCrank = false;
    canvas.classList.remove('dragging');
  });

  // Keyboard accessibility: repeated ArrowRight / ArrowUp steps manually advance the crank
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === ' ') {
      e.preventDefault();
      crankAngle += 0.35;
      crankSpeed = clamp(crankSpeed + 2.8, 0, 10.5);
      peakSpeedReached = Math.max(peakSpeedReached, crankSpeed);
    }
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

    // Realistic friction decay when user pauses or stops turning the crank
    const decay = draggingCrank ? 2.6 : 4.2;
    crankSpeed = Math.max(0, crankSpeed - crankSpeed * clamp(dt * decay, 0, 1));
    if (crankSpeed < 0.08) crankSpeed = 0;

    // Track real physical cranking observations
    let changed = false;
    if (crankSpeed >= 1.2 && crankSpeed < 5.0) {
      slowAccum += dt;
      if (slowAccum >= 0.35 && !testedSlow) {
        testedSlow = true;
        opts.audio.playSfx('hum', 'Slow cranking — low electrical output');
        changed = true;
      }
    } else if (crankSpeed >= 5.0) {
      fastAccum += dt;
      if (fastAccum >= 0.28 && !testedFast) {
        testedFast = true;
        opts.audio.playSfx('powerup', 'Fast cranking — bright electrical output!');
        changed = true;
      }
    } else if (crankSpeed < 0.15 && (testedSlow || testedFast) && peakSpeedReached > 1.5 && !testedStopped) {
      testedStopped = true;
      opts.audio.playSfx('click', 'Crank stopped — electrical output dropped to zero');
      changed = true;
    }
    if (changed) renderDock();

    const outputPct = clamp((crankSpeed / 8.8) * 100, 0, 100);
    const volts = outputPct * 0.12;
    const brightness = clamp(outputPct / 78, 0, 1.3);
    const active = outputPct > 3;

    vp.beginFrame();
    const ctx = vp.ctx;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.28);

    // Top Energy Transformation Banner
    drawRoundRect(ctx, 78, 26, 964, 52, 10);
    ctx.fillStyle = 'rgba(7, 20, 36, 0.93)';
    ctx.fill();
    ctx.strokeStyle = active ? '#fde047' : 'rgba(56, 224, 245, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = active ? '#42e89d' : '#9ebbd4';
    ctx.fillText('⚙ MECHANICAL ENERGY (CRANK)', 225, 57);
    ctx.fillStyle = active ? '#fde047' : '#6585a3';
    ctx.fillText('━━▶', 392, 57);
    ctx.fillStyle = active ? '#38e0f5' : '#9ebbd4';
    ctx.fillText(`⚡ ELECTRICAL ENERGY (${volts.toFixed(1)}V)`, 558, 57);
    ctx.fillStyle = active ? '#fde047' : '#6585a3';
    ctx.fillText('━━▶', 722, 57);
    ctx.fillStyle = active ? '#ffd27d' : '#9ebbd4';
    ctx.fillText('💡 LIGHT & THERMAL ENERGY', 892, 57);

    // =====================================================
    // 1. HAND-OPERATED CRANK STATION (LEFT)
    // =====================================================
    // Circular motion guide ring
    ctx.save();
    ctx.strokeStyle = draggingCrank ? 'rgba(255, 210, 125, 0.8)' : 'rgba(56, 224, 245, 0.42)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.arc(crankCenterX, crankCenterY, crankRadius + 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Crank flywheel housing
    ctx.beginPath();
    ctx.arc(crankCenterX, crankCenterY, 54, 0, Math.PI * 2);
    ctx.fillStyle = '#142d48';
    ctx.fill();
    ctx.strokeStyle = '#6b8eb0';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Rotating gear spokes on flywheel
    ctx.save();
    ctx.translate(crankCenterX, crankCenterY);
    ctx.rotate(crankAngle);
    ctx.strokeStyle = '#8eb0d0';
    ctx.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -48);
      ctx.stroke();
    }
    ctx.restore();

    // Drive Shaft from Crank to Generator
    ctx.fillStyle = '#9bb8d3';
    ctx.fillRect(crankCenterX + 44, crankCenterY - 9, genCenterX - 115 - (crankCenterX + 44), 18);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.strokeRect(crankCenterX + 44, crankCenterY - 9, genCenterX - 115 - (crankCenterX + 44), 18);

    // Crank Arm & Draggable Wooden/Amber Grip Handle
    const hx = crankCenterX + Math.cos(crankAngle) * crankRadius;
    const hy = crankCenterY + Math.sin(crankAngle) * crankRadius;
    ctx.strokeStyle = '#d6e6f5';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(crankCenterX, crankCenterY);
    ctx.lineTo(hx, hy);
    ctx.stroke();

    // Center hub
    ctx.beginPath();
    ctx.arc(crankCenterX, crankCenterY, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#47688a';
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Pulsing grip handle
    const handlePulse = draggingCrank ? 1.12 : 1 + Math.sin(simTime * 4) * 0.08;
    ctx.beginPath();
    ctx.arc(hx, hy, 22 * handlePulse, 0, Math.PI * 2);
    ctx.fillStyle = draggingCrank ? '#42e89d' : '#ffb742';
    ctx.fill();
    ctx.strokeStyle = '#fff6d6';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#091826';
    ctx.textAlign = 'center';
    ctx.fillText('TURN', hx, hy + 4);

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'center';
    ctx.fillText('HAND CRANK (DRAG IN CIRCLES)', crankCenterX, crankCenterY + 136);
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = active ? '#42e89d' : '#9ebbd4';
    ctx.fillText(`ROTATION: ${Math.round(crankSpeed * 22)} RPM`, crankCenterX, crankCenterY + 156);

    // =====================================================
    // 2. VISIBLE ELECTRICAL GENERATOR (CENTER)
    // =====================================================
    drawRoundRect(ctx, genCenterX - 115, genCenterY - 102, 230, 204, 18);
    ctx.fillStyle = 'rgba(11, 29, 48, 0.94)';
    ctx.fill();
    ctx.strokeStyle = active ? '#fde047' : '#6585a3';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Stator N / S Magnet Poles
    drawRoundRect(ctx, genCenterX - 102, genCenterY - 65, 34, 130, 6);
    ctx.fillStyle = '#d93248';
    ctx.fill();
    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('N', genCenterX - 85, genCenterY + 6);

    drawRoundRect(ctx, genCenterX + 68, genCenterY - 65, 34, 130, 6);
    ctx.fillStyle = '#1f74c7';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText('S', genCenterX + 85, genCenterY + 6);

    if (scienceView) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 224, 245, 0.6)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      for (const dy of [-40, 0, 40]) {
        ctx.beginPath();
        ctx.moveTo(genCenterX - 64, genCenterY + dy);
        ctx.lineTo(genCenterX + 64, genCenterY + dy);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#38e0f5';
      ctx.fillText('CHANGING MAGNETIC FLUX → INDUCED CURRENT', genCenterX, genCenterY - 112);
      ctx.restore();
    }

    // Rotating Copper Coil inside Generator
    ctx.save();
    ctx.translate(genCenterX, genCenterY);
    ctx.rotate(crankAngle * 1.4);
    drawRoundRect(ctx, -38, -38, 76, 76, 10);
    ctx.fillStyle = active ? 'rgba(255, 183, 66, 0.24)' : 'rgba(200, 115, 56, 0.14)';
    ctx.fill();
    ctx.strokeStyle = active ? '#ffb742' : '#c87338';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.fillText('ELECTRICAL GENERATOR', genCenterX, genCenterY + 126);

    // =====================================================
    // 3. CONNECTING WIRES, OUTPUT METER & LIGHT BULB (RIGHT)
    // =====================================================
    const flowStr = clamp(outputPct / 60, 0, 1.6);
    drawWireSegment(ctx, genCenterX + 115, 225, 742, 225, active, false, simTime, scienceView, flowStr);
    drawWireSegment(ctx, 742, 225, 938, 225, active, false, simTime, scienceView, flowStr);
    drawWireSegment(ctx, 938, 225, 938, 258, active, false, simTime, scienceView, flowStr);
    drawWireSegment(ctx, 938, 322, 938, 365, active, false, simTime, scienceView, flowStr);
    drawWireSegment(ctx, 938, 365, genCenterX + 115, 365, active, false, simTime, scienceView, flowStr);

    // Analog Output Meter
    drawAnalogAmmeter(ctx, 742, 290, outputPct, 'ELECTRICAL OUTPUT');

    // Light Bulb + Thermal Energy Heat Waves when illuminated
    drawLightBulb(
      ctx,
      938,
      290,
      brightness,
      simTime,
      active,
      active ? `${volts.toFixed(1)} V (${Math.round(outputPct)}%)` : 'BULB OFF (0.0 V)'
    );

    if (brightness > 0.35) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 183, 66, ${clamp(brightness * 0.65, 0, 0.8)})`;
      ctx.lineWidth = 2.5;
      for (let i = -1; i <= 1; i++) {
        const wx = 938 + i * 24;
        const wy = 208 - ((simTime * 28 + (i + 1) * 9) % 24);
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 6, wy - 7, wx, wy - 14);
        ctx.stroke();
      }
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffd27d';
      ctx.textAlign = 'center';
      ctx.fillText('LIGHT + THERMAL', 938, 178);
      ctx.restore();
    }

    vp.endFrame();
    requestAnimationFrame(renderFrame);
  }

  renderDock();
  requestAnimationFrame(renderFrame);
}
