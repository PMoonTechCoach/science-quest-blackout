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
  computeMagneticField,
  drawBarMagnet,
  drawLabCompass,
  drawMagneticFieldLines,
} from './data';

export interface MagneticFieldChamberOptions {
  audio: AudioManager;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

type FieldMode = 'single' | 'attract_pair' | 'repel_pair';

interface ProbeStation {
  id: string;
  label: string;
  x: number;
  y: number;
  visited: boolean;
}

interface IronFiling {
  x: number;
  y: number;
  len: number;
  angle: number;
  shade: string;
}

export function mountMagneticFieldChamber(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: MagneticFieldChamberOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/magnetic_workbench.png');
  const orderCache = new QuestionOrderCache();

  let fieldMode: FieldMode = 'single';
  let scienceView = false;
  let ironFilingsOn = false;
  let stage: 'probe' | 'compare' | 'explain' | 'done' = 'probe';
  let simTime = 0;
  let lastTs = 0;
  let draggingCompass = false;
  let compassX = 240;
  let compassY = 270;
  let needleAngle = 0;
  let magnetAngle = 0;
  let rotatedMagnet = false;
  let viewedCompare = false;
  const keysDown = new Set<string>();

  // Deterministic, realistic scatter of 300 metallic iron filings across the chamber
  const filings: IronFiling[] = Array.from({ length: 300 }, (_, i) => {
    const col = i % 25;
    const row = Math.floor(i / 25);
    const jx = Math.sin(i * 12.9898) * 15;
    const jy = Math.cos(i * 78.233) * 13;
    return {
      x: 92 + col * 39 + jx,
      y: 78 + row * 34 + jy,
      len: 8 + (i % 4) * 2.5,
      angle: (i * 0.7) % Math.PI,
      shade: i % 3 === 0 ? '#b8cde0' : i % 3 === 1 ? '#869db3' : '#d6e6f5',
    };
  });

  const probes: ProbeStation[] = [
    { id: 'north_side', label: 'Near N Pole', x: 745, y: 270, visited: false },
    { id: 'top_arc', label: 'Above Center', x: 560, y: 120, visited: false },
    { id: 'south_side', label: 'Near S Pole', x: 375, y: 270, visited: false },
    { id: 'bottom_arc', label: 'Below Center', x: 560, y: 420, visited: false },
  ];

  function getActiveMagnets(): BarMagnetState[] {
    if (fieldMode === 'single') {
      return [{ x: 560, y: 270, angle: magnetAngle, halfLen: 102, halfThick: 34 }];
    }
    if (fieldMode === 'attract_pair') {
      return [
        { x: 380, y: 270, angle: 0, halfLen: 90, halfThick: 30 },
        { x: 740, y: 270, angle: 0, halfLen: 90, halfThick: 30 },
      ];
    }
    return [
      { x: 380, y: 270, angle: 0, halfLen: 90, halfThick: 30 },
      { x: 740, y: 270, angle: Math.PI, halfLen: 90, halfThick: 30 },
    ];
  }

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="mf-badge">STEP 1: MAP WITH COMPASS</span>
          <span id="mf-obj">Drag the brass compass to all 4 probe points around the magnet!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn sq-btn-sm" id="mf-rotate" type="button">↻ Rotate Magnet</button>
          <button class="sq-btn sq-btn-sm" id="mf-mode" type="button">⇄ Pattern: Single Bar</button>
          <button class="sq-btn sq-btn-sm" id="mf-filings" type="button" aria-pressed="false">🧲 Iron Filings: OFF</button>
          <button class="sq-btn bw-sci-toggle" id="mf-sci" type="button" aria-pressed="false">🔬 Field Lines: OFF</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="mf-stage-wrap">
        <canvas class="bw-canvas" id="mf-canvas" role="img" aria-label="Interactive magnetic field visualization chamber with brass compass, iron filings, and field lines"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-rivera" id="mf-portrait">${portraitImgHtml('rivera', 'Dr. Mateo Rivera')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-rivera" id="mf-speaker">DR. MATEO RIVERA</div>
          <p class="bw-dialogue-msg" id="mf-msg"></p>
          <div class="bw-choices-row" id="mf-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="mf-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">Drag <strong>Compass</strong> (or Arrow / WASD Keys) • <strong>R</strong> Rotate Magnet • <strong>F</strong> Iron Filings • <strong>V</strong> Field Lines</span>
    <button class="sq-btn sq-btn-success" id="mf-finish" type="button" style="display:none;">Continue to Transport Challenge ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#mf-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#mf-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#mf-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#mf-obj') as HTMLElement;
  const rotBtn = bodyEl.querySelector('#mf-rotate') as HTMLButtonElement;
  const modeBtn = bodyEl.querySelector('#mf-mode') as HTMLButtonElement;
  const filingsBtn = bodyEl.querySelector('#mf-filings') as HTMLButtonElement;
  const sciBtn = bodyEl.querySelector('#mf-sci') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#mf-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#mf-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#mf-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#mf-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#mf-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#mf-finish') as HTMLButtonElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function setDialogue(speaker: 'rivera' | 'nova', text: string): void {
    const isRivera = speaker === 'rivera';
    portraitEl.className = `bw-portrait ${isRivera ? 'speaker-rivera' : 'speaker-nova'}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isRivera ? 'Dr. Mateo Rivera' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isRivera ? 'speaker-rivera' : ''}`;
    speakerEl.textContent = isRivera ? 'DR. MATEO RIVERA' : 'NOVA';
    msgEl.textContent = text;
  }

  function renderDock(): void {
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';
    const visitedCount = probes.filter((p) => p.visited).length;

    if (stage === 'probe') {
      badgeEl.textContent = `PROBES: ${visitedCount} / ${probes.length}`;
      objEl.textContent = 'Move the brass compass to all 4 probe rings!';
      setDialogue(
        'rivera',
        'A compass needle is a tiny magnet free to spin! Drag our brass compass around all 4 glowing probe rings—and try rotating the magnet or sprinkling Iron Filings—to map the invisible magnetic field!'
      );
      if (visitedCount >= probes.length) {
        stage = 'compare';
        if (!scienceView) {
          scienceView = true;
          sciBtn.classList.add('active');
          sciBtn.setAttribute('aria-pressed', 'true');
          sciBtn.textContent = '🔬 Field Lines: ON';
        }
        renderDock();
      }
    } else if (stage === 'compare') {
      badgeEl.textContent = '2. COMPARE PATTERNS';
      objEl.textContent = 'Toggle Iron Filings & Pattern to compare magnetic fields!';
      setDialogue(
        'nova',
        'Science View is ON! Remember: magnetic field lines are a VISUAL MODEL of an invisible field—not real wires. Try toggling Iron Filings and switching Pattern between Single Bar, Attracting (N↔S), and Repelling (N↔N)!'
      );
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'sq-btn sq-btn-primary';
      nextBtn.textContent = viewedCompare || rotatedMagnet ? 'Explain Field Model ▸' : 'Check Understanding ▸';
      nextBtn.addEventListener('click', () => {
        opts.audio.playSfx('click');
        stage = 'explain';
        renderDock();
      });
      ctaEl.appendChild(nextBtn);
    } else if (stage === 'explain') {
      badgeEl.textContent = 'STEP 3: EXPLAIN THE MODEL';
      objEl.textContent = 'What do magnetic field lines, iron filings, and compass needles reveal?';
      setDialogue(
        'rivera',
        'Look at the red compass needle, the aligned iron filings, and the field-line model. Which statement accurately describes magnetic field lines?'
      );
      const answers = [
        {
          label:
            'Field lines are visual models of an invisible field (not physical objects); arrows point out of North toward South, and lines are closest where the field is strongest.',
          correct: true,
        },
        {
          label: 'Magnetic field lines are invisible solid wires physically connecting the magnet to metal objects.',
          correct: false,
        },
        {
          label: 'Compass needles always point straight up no matter how you rotate the nearby magnet.',
          correct: false,
        },
      ];
      orderCache.getOrder('mag_field_explain', answers, (a) => a.correct).forEach((a) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = a.label;
        b.addEventListener('click', () => {
          if (a.correct) {
            opts.audio.playSfx('powerup', 'Magnetic field visualization mastered!');
            opts.onUnlockJournal(
              ['magnetic_field_lines', 'compass_model'],
              ['magnetic_field_visualization'],
              ['disc_compass_field_map']
            );
            opts.onSetMastery('magnetic_field_visualization', 'practiced');
            stage = 'done';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'Not quite! Field lines aren’t physical wires—they’re a scientific visual model showing direction (out of North, into South) and strength (closer lines near the poles)!'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else if (stage === 'done') {
      badgeEl.textContent = '✓ FIELD CHAMBER COMPLETE';
      objEl.textContent = 'Compass, Iron Filings & Field-Line Model Mastered!';
      setDialogue(
        'rivera',
        'Bravo!! Now you can investigate invisible magnetic fields using a compass, iron filings, and field-line models. Let’s take everything you’ve learned and engineer the Magnetic Transport System!'
      );
      finishBtn.style.display = 'inline-flex';
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'sq-btn sq-btn-success';
      nextBtn.textContent = 'Continue to Transport Challenge ▸';
      nextBtn.addEventListener('click', () => {
        opts.audio.playSfx('click');
        opts.onComplete();
      });
      ctaEl.appendChild(nextBtn);
    }
  }

  rotBtn.addEventListener('click', () => {
    opts.audio.playSfx('switch', 'Bar magnet rotated 45 degrees');
    if (fieldMode !== 'single') {
      fieldMode = 'single';
      modeBtn.textContent = '⇄ Pattern: Single Bar';
    }
    magnetAngle = (magnetAngle + Math.PI / 4) % (Math.PI * 2);
    rotatedMagnet = true;
  });

  modeBtn.addEventListener('click', () => {
    opts.audio.playSfx('switch');
    viewedCompare = true;
    if (fieldMode === 'single') {
      fieldMode = 'attract_pair';
      modeBtn.textContent = '⇄ Pattern: Attracting (N↔S)';
    } else if (fieldMode === 'attract_pair') {
      fieldMode = 'repel_pair';
      modeBtn.textContent = '⇄ Pattern: Repelling (N↔N)';
    } else {
      fieldMode = 'single';
      modeBtn.textContent = '⇄ Pattern: Single Bar';
    }
  });

  filingsBtn.addEventListener('click', () => {
    ironFilingsOn = !ironFilingsOn;
    opts.audio.playSfx('rub', ironFilingsOn ? 'Iron filings sprinkled!' : 'Iron filings cleared');
    filingsBtn.classList.toggle('sq-btn-primary', ironFilingsOn);
    filingsBtn.setAttribute('aria-pressed', String(ironFilingsOn));
    filingsBtn.textContent = ironFilingsOn ? '🧲 Iron Filings: ON' : '🧲 Iron Filings: OFF';
  });

  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    opts.audio.playSfx('click', scienceView ? 'Field lines enabled' : 'Field lines hidden');
    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Field Lines: ON' : '🔬 Field Lines: OFF';
  });

  finishBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onComplete();
  });

  function onPointerDown(e: PointerEvent): void {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (Math.hypot(pt.x - compassX, pt.y - compassY) <= 62) {
      draggingCompass = true;
      canvas.classList.add('dragging');
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }
    compassX = clamp(pt.x, 70, WB_VW - 70);
    compassY = clamp(pt.y, 70, WB_VH - 60);
  }

  function onPointerMove(e: PointerEvent): void {
    if (!draggingCompass) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    compassX = clamp(pt.x, 70, WB_VW - 70);
    compassY = clamp(pt.y, 70, WB_VH - 60);
  }

  function onPointerUp(e: PointerEvent): void {
    if (draggingCompass) {
      draggingCompass = false;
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
      rotBtn.click();
    } else if (k === 'f') {
      filingsBtn.click();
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

    // Keyboard compass movement
    let kx = 0;
    let ky = 0;
    if (keysDown.has('arrowleft') || keysDown.has('a')) kx -= 1;
    if (keysDown.has('arrowright') || keysDown.has('d')) kx += 1;
    if (keysDown.has('arrowup') || keysDown.has('w')) ky -= 1;
    if (keysDown.has('arrowdown') || keysDown.has('s')) ky += 1;
    if (kx !== 0 || ky !== 0) {
      const m = Math.hypot(kx, ky) || 1;
      compassX = clamp(compassX + (kx / m) * 280 * dt, 70, WB_VW - 70);
      compassY = clamp(compassY + (ky / m) * 240 * dt, 70, WB_VH - 60);
    }

    const magnets = getActiveMagnets();
    const field = computeMagneticField(compassX, compassY, magnets);
    const targetAng = Math.atan2(field.by, field.bx);
    let diff = targetAng - needleAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    needleAngle += diff * Math.min(1, dt * 12);

    if (stage === 'probe' && fieldMode === 'single') {
      let newlyVisited = false;
      for (const p of probes) {
        if (!p.visited && Math.hypot(compassX - p.x, compassY - p.y) < 58) {
          p.visited = true;
          newlyVisited = true;
          opts.audio.playSfx('blip', `Compass probe mapped: ${p.label}`);
        }
      }
      if (newlyVisited) renderDock();
    }

    vp.beginFrame();
    const { ctx } = vp;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.22);

    // Glass visualization chamber frame
    drawRoundRect(ctx, 48, 36, WB_VW - 96, WB_VH - 72, 18);
    ctx.fillStyle = 'rgba(7, 20, 38, 0.66)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(138, 120, 255, 0.45)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Optional Iron Filings Demonstration (aligned dynamically along exact dipole field!)
    if (ironFilingsOn) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const f of filings) {
        const ff = computeMagneticField(f.x, f.y, magnets);
        const fAng = Math.atan2(ff.by, ff.bx);
        // Shortest-angle alignment for a symmetric iron sliver (mod PI)
        let dA = fAng - f.angle;
        while (dA > Math.PI * 0.5) dA -= Math.PI;
        while (dA < -Math.PI * 0.5) dA += Math.PI;
        f.angle += dA * Math.min(1, dt * 10);

        const strengthAlpha = clamp(0.32 + ff.mag * 110000, 0.32, 0.92);
        const half = f.len * 0.5;
        const cx = Math.cos(f.angle) * half;
        const cy = Math.sin(f.angle) * half;
        ctx.strokeStyle = f.shade;
        ctx.globalAlpha = strengthAlpha;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(f.x - cx, f.y - cy);
        ctx.lineTo(f.x + cx, f.y + cy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Science View magnetic field lines
    if (scienceView) {
      drawMagneticFieldLines(ctx, magnets, WB_VW, WB_VH, simTime, 0.85);
    }

    // Probe station target rings
    if (fieldMode === 'single') {
      for (const p of probes) {
        const pulse = p.visited || isReducedMotion() ? 1 : 1 + Math.sin(simTime * 4) * 0.08;
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 36 * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = p.visited ? '#42e89d' : '#ffb742';
        ctx.lineWidth = p.visited ? 2.6 : 2.2;
        ctx.setLineDash(p.visited ? [] : [6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = '700 13px "Chakra Petch", sans-serif';
        ctx.fillStyle = p.visited ? '#42e89d' : '#ffd27d';
        ctx.textAlign = 'center';
        ctx.fillText(p.visited ? `✓ ${p.label}` : p.label, p.x, p.y + 52);
        ctx.restore();
      }
    }

    // Draw realistic bar magnet(s)
    for (const m of magnets) {
      drawBarMagnet(ctx, m, { scienceView, simTime });
    }

    // Draw realistic movable brass laboratory compass
    drawLabCompass(ctx, compassX, compassY, 40, needleAngle, draggingCompass);

    // Live Field Readout pill (top-left inside chamber)
    drawRoundRect(ctx, 68, 50, 326, 58, 10);
    ctx.fillStyle = 'rgba(7, 21, 37, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    const deg = Math.round(((needleAngle * 180) / Math.PI + 360) % 360);
    const strengthPct = clamp(Math.round(field.mag * 180000), 5, 100);
    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'left';
    ctx.fillText(`COMPASS HEADING: ${deg}° • FIELD: ${strengthPct}%`, 84, 74);
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#cde5f7';
    ctx.fillText('Red needle aligns with local field (N → S)', 84, 96);

    if (scienceView) {
      drawRoundRect(ctx, WB_VW - 418, 50, 350, 44, 10);
      ctx.fillStyle = 'rgba(20, 16, 48, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#d8b4fe';
      ctx.textAlign = 'center';
      ctx.fillText('MODEL NOTE: Field lines visualize an invisible field', WB_VW - 243, 77);
    }

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  renderDock();
  requestAnimationFrame(frame);
}
