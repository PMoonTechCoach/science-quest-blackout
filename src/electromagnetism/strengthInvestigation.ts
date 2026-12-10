import { AudioManager } from '../audio';
import { ElectromagnetTrialRecord, MasteryLevel } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import { QuestionOrderCache } from '../utils/shuffle';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawKnifeSwitch,
  drawRoundRect,
  drawWireSegment,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
  isReducedMotion,
} from '../ui/workbenchCanvas';

export interface StrengthInvestigationState {
  turns: number;
  currentLevel: 1 | 2 | 3;
  hasCore: boolean;
  powerOn: boolean;
  lastClips: number;
  predictionChoice: string;
  stage: 'predict' | 'investigate' | 'conclude' | 'done';
}

export interface StrengthInvestigationOptions {
  audio: AudioManager;
  initialTrials: ElectromagnetTrialRecord[];
  initialState?: Partial<StrengthInvestigationState>;
  onStateChange?: (state: StrengthInvestigationState) => void;
  onRecordTrial: (trial: ElectromagnetTrialRecord) => void;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

interface BenchClip {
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
  attachSlot: number;
}

export function mountStrengthInvestigation(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: StrengthInvestigationOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/electromagnetic_workbench.png');
  const orderCache = new QuestionOrderCache();
  const init = opts.initialState;

  let turns = init?.turns ?? 20; // 10 | 20 | 40
  let currentLevel: 1 | 2 | 3 = init?.currentLevel ?? 1; // 1=1.5V, 2=3.0V, 3=4.5V
  let hasCore = init?.hasCore ?? true;
  let powerOn = init?.powerOn ?? false;
  let lastClips = init?.lastClips ?? 0;
  let predictionChoice = init?.predictionChoice ?? '';
  const trials: ElectromagnetTrialRecord[] = [...opts.initialTrials];
  let stage: StrengthInvestigationState['stage'] =
    init?.stage ?? (trials.length >= 4 ? 'conclude' : 'predict');
  let simTime = 0;
  let lastTs = 0;

  // 30 realistic steel paper clips resting visibly in a pile on the workbench tray BEFORE activation
  const clips: BenchClip[] = Array.from({ length: 30 }, (_, i) => {
    const col = i % 10;
    const row = Math.floor(i / 10);
    const jx = ((i * 17) % 11) - 5;
    const jy = ((i * 13) % 9) - 4;
    const rx = 148 + col * 31 + (row % 2) * 8 + jx;
    const ry = 374 + row * 19 + jy;
    const ra = (((i * 41) % 80) - 40) * (Math.PI / 180);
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
      attachSlot: i,
    };
  });

  function computeClips(t: number, c: 1 | 2 | 3, core: boolean): number {
    // Scientifically consistent fair-test model:
    // More turns, higher current, and iron core all increase strength proportionally
    const base = (t / 10) * (c * 2.5) * (core ? 1.0 : 0.2);
    return clamp(Math.round(base), 0, clips.length);
  }

  function emitState(): void {
    opts.onStateChange?.({
      turns,
      currentLevel,
      hasCore,
      powerOn,
      lastClips,
      predictionChoice,
      stage,
    });
  }

  function hasFairTurnsComparison(): boolean {
    for (let i = 0; i < trials.length; i++) {
      for (let j = i + 1; j < trials.length; j++) {
        const a = trials[i];
        const b = trials[j];
        if (a.turns !== b.turns && a.currentLevel === b.currentLevel && a.hasCore === b.hasCore) {
          return true;
        }
      }
    }
    return false;
  }

  function hasFairCurrentComparison(): boolean {
    for (let i = 0; i < trials.length; i++) {
      for (let j = i + 1; j < trials.length; j++) {
        const a = trials[i];
        const b = trials[j];
        if (a.currentLevel !== b.currentLevel && a.turns === b.turns && a.hasCore === b.hasCore) {
          return true;
        }
      }
    }
    return false;
  }

  function hasFairCoreComparison(): boolean {
    for (let i = 0; i < trials.length; i++) {
      for (let j = i + 1; j < trials.length; j++) {
        const a = trials[i];
        const b = trials[j];
        if (a.hasCore !== b.hasCore && a.turns === b.turns && a.currentLevel === b.currentLevel) {
          return true;
        }
      }
    }
    return false;
  }

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="si-badge">FAIR INVESTIGATION</span>
          <span id="si-obj">Change ONE variable at a time and activate the electromagnet!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn sq-btn-sm" id="si-turns" type="button">🌀 Turns: 20</button>
          <button class="sq-btn sq-btn-sm" id="si-curr" type="button">🔋 Current: 1.5V (Low)</button>
          <button class="sq-btn sq-btn-sm" id="si-core" type="button">🔩 Core: IRON</button>
          <button class="sq-btn sq-btn-primary sq-btn-sm" id="si-power" type="button">⚡ Activate &amp; Record</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="si-stage-wrap">
        <canvas class="bw-canvas" id="si-canvas" role="img" aria-label="Controlled electromagnet strength testing station with physical pile of paper clips and data table"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-patel" id="si-portrait">${portraitImgHtml('patel', 'Dr. Samira Patel')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-patel" id="si-speaker">DR. SAMIRA PATEL</div>
          <p class="bw-dialogue-msg" id="si-msg"></p>
          <div class="bw-choices-row" id="si-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="si-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">SOL PS.1 Fair Test: Click <strong>Coil / Battery / Core / Switch</strong> (or toolbar) • <strong>Space</strong> Activate/Deactivate • Change ONE variable at a time</span>
    <button class="sq-btn sq-btn-success" id="si-finish" type="button" style="display:none;">Continue to Electromagnetic Induction ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#si-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#si-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#si-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#si-obj') as HTMLElement;
  const turnsBtn = bodyEl.querySelector('#si-turns') as HTMLButtonElement;
  const currBtn = bodyEl.querySelector('#si-curr') as HTMLButtonElement;
  const coreBtn = bodyEl.querySelector('#si-core') as HTMLButtonElement;
  const powerBtn = bodyEl.querySelector('#si-power') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#si-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#si-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#si-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#si-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#si-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#si-finish') as HTMLButtonElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function setDialogue(speaker: 'patel' | 'nova', text: string): void {
    const isPatel = speaker === 'patel';
    portraitEl.className = `bw-portrait ${isPatel ? 'speaker-patel' : 'speaker-nova'}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isPatel ? 'Dr. Samira Patel' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isPatel ? 'speaker-patel' : ''}`;
    speakerEl.textContent = isPatel ? 'DR. SAMIRA PATEL' : 'NOVA';
    msgEl.textContent = text;
  }

  function updateControls(): void {
    turnsBtn.textContent = `🌀 Turns: ${turns}`;
    const cLabels: Record<1 | 2 | 3, string> = { 1: '1.5V (Low)', 2: '3.0V (Med)', 3: '4.5V (High)' };
    currBtn.textContent = `🔋 Current: ${cLabels[currentLevel]}`;
    coreBtn.textContent = hasCore ? '🔩 Core: IRON' : '○ Core: NONE (Air)';
    powerBtn.textContent = powerOn ? '⚡ Deactivate (Drop Clips)' : '⚡ Activate & Record';
  }

  function releaseClipsToBench(): void {
    for (const c of clips) {
      if (c.attached) {
        c.attached = false;
        c.vy = 20;
        c.vx = ((c.id % 5) - 2) * 16;
      }
    }
  }

  function renderDock(): void {
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';
    updateControls();
    emitState();

    const okTurns = hasFairTurnsComparison();
    const okCurr = hasFairCurrentComparison();
    const okCore = hasFairCoreComparison();
    const checksDone = (okTurns ? 1 : 0) + (okCurr ? 1 : 0) + (okCore ? 1 : 0);

    if (stage === 'predict') {
      badgeEl.textContent = 'STEP 1: FAIR TEST DESIGN';
      objEl.textContent = 'How do scientists run a fair investigation with three variables?';
      setDialogue(
        'patel',
        'Welcome to the Electromagnet Strength Rig! Notice the pile of 30 steel paper clips resting on the workbench below the coil. Before we run trials to test wire turns, current, and core material, how should we design a FAIR investigation (SOL PS.1)?'
      );
      const optsList = [
        {
          id: 'one_var',
          label: 'Change only ONE variable at a time while keeping the other two variables constant.',
          correct: true,
        },
        {
          id: 'all_vars',
          label: 'Change all three variables at the same time in every single trial.',
          correct: false,
        },
      ];
      orderCache.getOrder('em_str_fair', optsList, (o) => o.correct).forEach((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = o.label;
        b.addEventListener('click', () => {
          predictionChoice = o.id;
          if (o.correct) {
            opts.audio.playSfx('powerup');
            stage = 'investigate';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'If you change all three variables at once, you can’t tell WHICH variable caused more or fewer paper clips to lift! Always change ONE variable at a time.'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else if (stage === 'investigate') {
      badgeEl.textContent = `FAIR COMPARISONS: ${checksDone} / 3`;
      const missing: string[] = [];
      if (!okTurns) missing.push('Wire Turns');
      if (!okCurr) missing.push('Current');
      if (!okCore) missing.push('Iron vs. Air Core');
      objEl.textContent =
        missing.length > 0
          ? `Run controlled pairs to test: ${missing.join(', ')}`
          : 'All 3 controlled comparisons complete! Analyze your data!';
      setDialogue(
        'patel',
        missing.length > 0
          ? `Activate the electromagnet to lift paper clips from the workbench and log a trial—then deactivate to drop them, change ONLY ONE variable, and test again! Still needed: ${missing.join(' • ')}.`
          : 'Excellent experimental data! Every variable has a fair controlled comparison in your Data Table—click "Identify Patterns & Conclude" when ready!'
      );
      if (checksDone >= 3) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sq-btn sq-btn-primary';
        btn.textContent = 'Identify Patterns & Conclude ▸';
        btn.addEventListener('click', () => {
          opts.audio.playSfx('click');
          stage = 'conclude';
          renderDock();
        });
        ctaEl.appendChild(btn);
      }
    } else if (stage === 'conclude') {
      badgeEl.textContent = 'STEP 3: EVIDENCE-BASED CONCLUSION';
      objEl.textContent = 'What pattern does your recorded data support?';
      setDialogue(
        'patel',
        'Examine your Data Table on the right. Which scientific conclusion is directly supported by your controlled trials?'
      );
      const options = [
        {
          label:
            'Increasing wire turns, increasing electric current, and using a ferromagnetic iron core ALL increase the number of paper clips lifted.',
          correct: true,
        },
        {
          label: 'Removing the iron core makes the electromagnet lift more paper clips.',
          correct: false,
        },
        {
          label: 'Electric current has no effect on electromagnet strength—only wire turns matter.',
          correct: false,
        },
      ];
      orderCache.getOrder('em_str_conclude', options, (o) => o.correct).forEach((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = o.label;
        b.addEventListener('click', () => {
          if (o.correct) {
            opts.audio.playSfx('powerup', 'Controlled investigation conclusions verified!');
            opts.onUnlockJournal(
              ['fair_investigation'],
              ['electromagnet_strength'],
              ['disc_em_investigate']
            );
            opts.onSetMastery('electromagnet_strength', 'practiced');
            stage = 'done';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              'Check your recorded Data Table! Compare two trials where only ONE variable changed—notice how Iron Core, more Turns, and higher Current each increased the clips lifted!'
            );
          }
        });
        choicesEl.appendChild(b);
      });
    } else {
      badgeEl.textContent = '★ INVESTIGATION COMPLETE';
      objEl.textContent = 'Controlled fair-test data logged to your Science Journal!';
      setDialogue(
        'patel',
        'Now THAT is rigorous experimental science! Next, let’s flip the question around: can a changing magnetic field create an electric current?'
      );
      finishBtn.style.display = 'inline-flex';
    }
  }

  function cycleTurns(): void {
    if (powerOn) {
      powerOn = false;
      releaseClipsToBench();
    }
    turns = turns === 10 ? 20 : turns === 20 ? 40 : 10;
    opts.audio.playSfx('click');
    updateControls();
    emitState();
  }

  function cycleCurrent(): void {
    if (powerOn) {
      powerOn = false;
      releaseClipsToBench();
    }
    currentLevel = currentLevel === 1 ? 2 : currentLevel === 2 ? 3 : 1;
    opts.audio.playSfx('click');
    updateControls();
    emitState();
  }

  function toggleCore(): void {
    if (powerOn) {
      powerOn = false;
      releaseClipsToBench();
    }
    hasCore = !hasCore;
    opts.audio.playSfx('click');
    updateControls();
    emitState();
  }

  function togglePower(): void {
    if (stage === 'predict') {
      opts.audio.playSfx('error');
      setDialogue('nova', 'First answer how to design a fair investigation in the dock below!');
      return;
    }
    if (powerOn) {
      powerOn = false;
      releaseClipsToBench();
      opts.audio.playSfx('switch', 'Electromagnet deactivated — paper clips falling back to workbench');
      renderDock();
      return;
    }

    // Activate electromagnet and record trial!
    powerOn = true;
    lastClips = computeClips(turns, currentLevel, hasCore);
    const rec: ElectromagnetTrialRecord = {
      turns,
      currentLevel,
      hasCore,
      clipsLifted: lastClips,
    };
    trials.push(rec);
    if (trials.length > 8) trials.shift();
    opts.onRecordTrial(rec);
    opts.audio.playSfx('powerup', `Electromagnet active — lifting ${lastClips} paper clips from workbench!`);
    renderDock();
  }

  turnsBtn.addEventListener('click', cycleTurns);
  currBtn.addEventListener('click', cycleCurrent);
  coreBtn.addEventListener('click', toggleCore);
  powerBtn.addEventListener('click', togglePower);

  finishBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onComplete();
  });

  // Direct canvas manipulation: click battery pack, coil/core, or knife switch on rig
  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    // Knife switch at (130, 275)
    if (Math.hypot(pt.x - 130, pt.y - 275) < 52) {
      togglePower();
      return;
    }
    // Battery pack at (130, 145)
    if (Math.abs(pt.x - 135) < 85 && Math.abs(pt.y - 145) < 42) {
      cycleCurrent();
      return;
    }
    // Core top knob at (308, 128)
    if (Math.abs(pt.x - 308) < 44 && Math.abs(pt.y - 128) < 32) {
      toggleCore();
      return;
    }
    // Coil body at (308, 212)
    if (Math.abs(pt.x - 308) < 52 && Math.abs(pt.y - 212) < 56) {
      cycleTurns();
    }
  });

  const onKeyDown = (e: KeyboardEvent) => {
    if (!document.body.contains(canvas)) {
      window.removeEventListener('keydown', onKeyDown);
      return;
    }
    if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') {
      e.preventDefault();
      togglePower();
    }
  };
  window.addEventListener('keydown', onKeyDown);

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

    // Physics update for all 30 physical paper clips
    const targetLifted = powerOn ? lastClips : 0;
    const coreTipX = 308;
    const coreTipY = 276;

    for (let i = 0; i < clips.length; i++) {
      const c = clips[i];
      const shouldLift = powerOn && i < targetLifted;

      if (shouldLift) {
        const col = (i % 6) - 2.5;
        const row = Math.floor(i / 6);
        const goalX = coreTipX + col * 14 + (row % 2) * 4;
        const goalY = coreTipY + 12 + row * 15;
        const dx = goalX - c.x;
        const dy = goalY - c.y;
        const dist = Math.hypot(dx, dy);

        if (isReducedMotion() || dist < 6) {
          c.x = goalX;
          c.y = goalY;
          c.vx = 0;
          c.vy = 0;
          c.angle = Math.PI / 2;
          c.attached = true;
        } else {
          // Visible upward magnetic acceleration from workbench to iron core
          const speed = 420 + (clips.length - i) * 6;
          c.vx += ((dx / dist) * speed - c.vx) * clamp(dt * 11, 0, 1);
          c.vy += ((dy / dist) * speed - c.vy) * clamp(dt * 11, 0, 1);
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.angle += (Math.PI / 2 - c.angle) * clamp(dt * 10, 0, 1);
        }
      } else {
        c.attached = false;
        // Gravity fall and settle back onto workbench
        if (c.y < c.restY - 0.5 || Math.abs(c.x - c.restX) > 1.5) {
          if (isReducedMotion()) {
            c.x = c.restX;
            c.y = c.restY;
            c.angle = c.restAngle;
            c.vx = 0;
            c.vy = 0;
          } else {
            c.vy += 760 * dt;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            if (c.y >= c.restY) {
              c.y = c.restY;
              c.vy = -c.vy * 0.22;
              if (Math.abs(c.vy) < 22) c.vy = 0;
              c.vx *= 0.6;
            }
            c.x += (c.restX - c.x) * clamp(dt * 2.8, 0, 1);
            c.angle += (c.restAngle - c.angle) * clamp(dt * 5.5, 0, 1);
          }
        } else {
          c.x = c.restX;
          c.y = c.restY;
          c.angle = c.restAngle;
          c.vx = 0;
          c.vy = 0;
        }
      }
    }

    vp.beginFrame();
    const ctx = vp.ctx;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.28);

    // Left Half: Live Electromagnet Test Rig
    drawRoundRect(ctx, 44, 46, 500, 452, 14);
    ctx.fillStyle = 'rgba(8, 22, 38, 0.86)';
    ctx.fill();
    ctx.strokeStyle = powerOn ? '#42e89d' : 'rgba(56, 224, 245, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 15px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText('ELECTROMAGNET TEST RIG', 294, 74);

    // Connecting wires from battery -> switch -> coil
    drawWireSegment(ctx, 130, 174, 130, 255, powerOn, false, simTime, false, powerOn ? currentLevel * 0.5 : 0);
    drawWireSegment(ctx, 174, 275, 274, 275, powerOn, false, simTime, false, powerOn ? currentLevel * 0.5 : 0);
    drawWireSegment(ctx, 274, 275, 274, 250, powerOn, false, simTime, false, powerOn ? currentLevel * 0.5 : 0);
    drawWireSegment(ctx, 195, 134, 274, 134, powerOn, false, simTime, false, powerOn ? currentLevel * 0.5 : 0);
    drawWireSegment(ctx, 274, 134, 274, 160, powerOn, false, simTime, false, powerOn ? currentLevel * 0.5 : 0);

    // Battery pack cells (1, 2, or 3 cells)
    for (let b = 0; b < currentLevel; b++) {
      drawRoundRect(ctx, 68 + b * 44, 114, 38, 56, 6);
      ctx.fillStyle = '#183d5e';
      ctx.fill();
      ctx.strokeStyle = powerOn ? '#42e89d' : '#ffd27d';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffd27d';
      ctx.fillText('1.5V', 87 + b * 44, 146);
    }
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ebbd4';
    ctx.fillText('POWER (CLICK)', 132, 104);

    // Physical Knife Switch on Rig
    drawKnifeSwitch(ctx, 130, 275, powerOn, 0, powerOn, false);
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = powerOn ? '#42e89d' : '#ffb742';
    ctx.fillText(powerOn ? 'SWITCH: ON' : 'SWITCH: OFF', 130, 309);

    // Rig Support Arm
    drawRoundRect(ctx, 372, 112, 14, 224, 4);
    ctx.fillStyle = '#243c54';
    ctx.fill();
    drawRoundRect(ctx, 290, 112, 96, 14, 4);
    ctx.fillStyle = '#243c54';
    ctx.fill();

    // Active magnetic field glow beneath core
    if (powerOn) {
      const glowR = 55 + lastClips * 2.4;
      const g = ctx.createRadialGradient(coreTipX, coreTipY + 12, 8, coreTipX, coreTipY + 12, glowR);
      g.addColorStop(0, 'rgba(56, 224, 245, 0.42)');
      g.addColorStop(1, 'rgba(56, 224, 245, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(coreTipX, coreTipY + 12, glowR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Core (Iron or Air)
    if (hasCore) {
      const cg = ctx.createLinearGradient(280, 0, 336, 0);
      cg.addColorStop(0, '#c6d6e6');
      cg.addColorStop(0.5, '#7c92a8');
      cg.addColorStop(1, '#3b4e63');
      drawRoundRect(ctx, 280, 126, 56, 150, 8);
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = powerOn ? '#38e0f5' : '#d6e6f5';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.save();
      ctx.setLineDash([6, 4]);
      drawRoundRect(ctx, 280, 126, 56, 150, 8);
      ctx.strokeStyle = '#9ebbd4';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#9ebbd4';
      ctx.fillText('AIR CORE', 308, 206);
      ctx.restore();
    }

    // Copper coil wraps around vertical core
    const loops = Math.round(turns * 0.45);
    const stepY = 104 / Math.max(1, loops);
    for (let i = 0; i < loops; i++) {
      const ly = 152 + i * stepY;
      ctx.beginPath();
      ctx.moveTo(270, ly);
      ctx.lineTo(346, ly + 3);
      ctx.strokeStyle = powerOn ? '#ffbe73' : '#c87338';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Workbench Paper Clip Tray (visible BEFORE and DURING the experiment)
    drawRoundRect(ctx, 114, 356, 360, 74, 10);
    ctx.fillStyle = 'rgba(13, 34, 56, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(158, 187, 212, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Draw all 30 physical paper clips (resting on bench, flying up, attached to core, or falling back)
    for (const c of clips) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle + (c.attached && !isReducedMotion() ? Math.sin(simTime * 6 + c.id) * 0.04 : 0));
      ctx.strokeStyle = c.attached ? '#f2f9ff' : '#a4bbd1';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-9, -4, 18, 8, 4);
      ctx.stroke();
      ctx.strokeStyle = c.attached ? '#38e0f5' : '#7b95ad';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-6, -2.5, 11, 5, 2.5);
      ctx.stroke();
      ctx.restore();
    }

    // Live Result readout bar
    drawRoundRect(ctx, 114, 442, 360, 42, 8);
    ctx.fillStyle = 'rgba(12, 34, 58, 0.94)';
    ctx.fill();
    ctx.strokeStyle = powerOn ? '#42e89d' : 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = '700 17px "Chakra Petch", sans-serif';
    ctx.fillStyle = powerOn ? '#42e89d' : '#ffd27d';
    ctx.fillText(
      powerOn ? `ACTIVE: ${lastClips} / 30 PAPER CLIPS LIFTED` : `READY • LAST TRIAL: ${lastClips} CLIPS`,
      294,
      469
    );

    // Right Half: Live Controlled Data Table
    drawRoundRect(ctx, 576, 46, 500, 452, 14);
    ctx.fillStyle = 'rgba(8, 22, 38, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#38e0f5';
    ctx.textAlign = 'left';
    ctx.fillText('EXPERIMENT DATA TABLE (REPEATED TRIALS)', 600, 78);

    // Checklist pills
    const checks = [
      { label: 'Turns Pair', ok: hasFairTurnsComparison() },
      { label: 'Current Pair', ok: hasFairCurrentComparison() },
      { label: 'Core Pair', ok: hasFairCoreComparison() },
    ];
    checks.forEach((c, idx) => {
      const px = 600 + idx * 155;
      drawRoundRect(ctx, px, 94, 144, 28, 6);
      ctx.fillStyle = c.ok ? 'rgba(22, 122, 86, 0.45)' : 'rgba(20, 45, 72, 0.8)';
      ctx.fill();
      ctx.strokeStyle = c.ok ? '#42e89d' : '#6585a3';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = c.ok ? '#42e89d' : '#9ebbd4';
      ctx.textAlign = 'center';
      ctx.fillText(`${c.ok ? '✓' : '○'} ${c.label}`, px + 72, 113);
    });

    // Table headers
    ctx.textAlign = 'left';
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.fillText('#', 602, 152);
    ctx.fillText('TURNS', 640, 152);
    ctx.fillText('CURRENT', 725, 152);
    ctx.fillText('CORE', 835, 152);
    ctx.fillText('CLIPS LIFTED', 935, 152);

    ctx.strokeStyle = 'rgba(56, 224, 245, 0.3)';
    ctx.beginPath();
    ctx.moveTo(596, 162);
    ctx.lineTo(1056, 162);
    ctx.stroke();

    if (trials.length === 0) {
      ctx.font = '400 15px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#9ebbd4';
      ctx.textAlign = 'center';
      ctx.fillText('Flip the switch or click "Activate & Record" for Trial 1!', 826, 250);
    } else {
      const cMap: Record<1 | 2 | 3, string> = { 1: '1.5V (Low)', 2: '3.0V (Med)', 3: '4.5V (High)' };
      trials.forEach((tr, idx) => {
        const ry = 190 + idx * 34;
        ctx.font = '700 14px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#9ebbd4';
        ctx.fillText(`${idx + 1}`, 602, ry);
        ctx.fillStyle = '#eef7ff';
        ctx.fillText(`${tr.turns}`, 648, ry);
        ctx.fillText(cMap[tr.currentLevel], 725, ry);
        ctx.fillStyle = tr.hasCore ? '#9ceeff' : '#ffb742';
        ctx.fillText(tr.hasCore ? 'Iron' : 'Air', 835, ry);
        ctx.fillStyle = '#42e89d';
        ctx.fillText(`${tr.clipsLifted} clips`, 948, ry);
      });
    }

    vp.endFrame();
    requestAnimationFrame(renderFrame);
  }

  renderDock();
  requestAnimationFrame(renderFrame);
}
