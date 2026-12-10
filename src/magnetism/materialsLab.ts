import { AudioManager } from '../audio';
import { MagneticMaterialRecord, MasteryLevel } from '../types';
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
  MAGNETIC_SAMPLES,
  MagneticMaterialSample,
  drawBarMagnet,
  drawMagneticMaterialSample,
} from './data';

export interface MagneticMaterialsOptions {
  audio: AudioManager;
  initialResults: Record<string, MagneticMaterialRecord>;
  onRecordResult: (sampleId: string, rec: MagneticMaterialRecord) => void;
  onResetAll: () => void;
  onUnlockJournal: (vocab: string[], concepts: string[], discoveries: string[]) => void;
  onSetMastery: (conceptId: string, level: MasteryLevel) => void;
  onComplete: () => void;
}

interface SampleSim {
  sample: MagneticMaterialSample;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  tilt: number;
  tested: boolean;
  pulled: boolean;
}

export function mountMagneticMaterialsLab(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  opts: MagneticMaterialsOptions
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/magnetic_workbench.png');
  const orderCache = new QuestionOrderCache();

  const results: Record<string, MagneticMaterialRecord> = { ...opts.initialResults };
  let activeSampleId: string | null = null;
  let patternPhase: 'predict_intro' | 'testing' | 'misconception' | 'done' =
    Object.keys(results).length > 0 ? 'testing' : 'predict_intro';
  let drawerOpen = false;
  let draggingMagnet = false;
  let dragOffX = 0;
  let dragOffY = 0;
  let simTime = 0;
  let lastTs = 0;
  const keysDown = new Set<string>();

  const magnet: BarMagnetState = {
    x: 196,
    y: 268,
    angle: 0,
    halfLen: 82,
    halfThick: 28,
  };

  // Layout 9 realistic illustrated material samples cleanly in a 3x3 testing tray
  const sims: SampleSim[] = MAGNETIC_SAMPLES.map((sample, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const homeX = 460 + col * 218;
    const homeY = 148 + row * 136;
    return {
      sample,
      homeX,
      homeY,
      x: homeX,
      y: homeY,
      tilt: 0,
      tested: Boolean(results[sample.id]),
      pulled: false,
    };
  });

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="mm-badge">1. PREDICT</span>
          <span id="mm-obj">Predict which materials are magnetic, then test all 9 samples with the bar magnet!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn sq-btn-sm" id="mm-table-btn" type="button">📊 Data Table</button>
          <button class="sq-btn sq-btn-sm" id="mm-reset" type="button">↻ Reset All</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="mm-stage-wrap">
        <canvas class="bw-canvas" id="mm-canvas" role="img" aria-label="Interactive magnetic materials testing station with 9 real-world samples"></canvas>
        <div class="bw-data-drawer" id="mm-drawer" aria-label="Magnetic Materials Data Table"></div>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-rivera" id="mm-portrait">${portraitImgHtml('rivera', 'Dr. Mateo Rivera')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-rivera" id="mm-speaker">DR. MATEO RIVERA</div>
          <p class="bw-dialogue-msg" id="mm-msg"></p>
          <div class="bw-choices-row" id="mm-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="mm-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <span style="font-size:14px; color:#9ebbd4;">Drag the <strong>Bar Magnet</strong> close to each sample (or click a sample / use Arrow / WASD Keys) to test!</span>
    <button class="sq-btn sq-btn-success" id="mm-finish" type="button" style="display:none;">Continue to Field Chamber ▸</button>
  `;

  const stageWrap = bodyEl.querySelector('#mm-stage-wrap') as HTMLElement;
  const canvas = bodyEl.querySelector('#mm-canvas') as HTMLCanvasElement;
  const drawerEl = bodyEl.querySelector('#mm-drawer') as HTMLElement;
  const badgeEl = bodyEl.querySelector('#mm-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#mm-obj') as HTMLElement;
  const tableBtn = bodyEl.querySelector('#mm-table-btn') as HTMLButtonElement;
  const resetBtn = bodyEl.querySelector('#mm-reset') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#mm-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#mm-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#mm-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#mm-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#mm-cta') as HTMLElement;
  const finishBtn = footerEl.querySelector('#mm-finish') as HTMLButtonElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function setDialogue(speaker: 'rivera' | 'nova', text: string): void {
    const isRivera = speaker === 'rivera';
    portraitEl.className = `bw-portrait ${isRivera ? 'speaker-rivera' : 'speaker-nova'}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isRivera ? 'Dr. Mateo Rivera' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isRivera ? 'speaker-rivera' : ''}`;
    speakerEl.textContent = isRivera ? 'DR. MATEO RIVERA' : 'NOVA';
    msgEl.textContent = text;
  }

  function renderDrawer(): void {
    const count = Object.keys(results).length;
    drawerEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <strong style="color:#38e0f5; font-size:15px;">MATERIALS DATA TABLE (${count}/${MAGNETIC_SAMPLES.length})</strong>
        <button class="sq-btn sq-btn-sm" id="mm-drawer-close" type="button">✕</button>
      </div>
      <table style="width:100%; border-collapse:collapse; font-size:14px;">
        <thead>
          <tr style="border-bottom:1px solid rgba(56,224,245,0.3); color:#9ceeff; text-align:left;">
            <th style="padding:5px;">Sample</th>
            <th style="padding:5px;">Type</th>
            <th style="padding:5px;">Observed</th>
          </tr>
        </thead>
        <tbody>
          ${MAGNETIC_SAMPLES.map((s) => {
            const r = results[s.id];
            return `
              <tr style="border-bottom:1px solid rgba(56,224,245,0.12);">
                <td style="padding:5px; font-weight:700;">${s.shortLabel}</td>
                <td style="padding:5px; color:#9ebbd4;">${s.category === 'metal' ? 'Metal' : 'Non-Metal'}</td>
                <td style="padding:5px; font-weight:700; color:${
                  !r ? '#6e8ba6' : r.attracted ? '#42e89d' : '#ffd27d'
                };">${!r ? 'Not tested' : r.attracted ? '★ Attracted' : '○ Not Attracted'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
    drawerEl.querySelector('#mm-drawer-close')?.addEventListener('click', () => {
      drawerOpen = false;
      drawerEl.classList.remove('visible');
    });
  }

  function renderDock(): void {
    const count = Object.keys(results).length;
    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';
    renderDrawer();

    if (patternPhase === 'predict_intro') {
      badgeEl.textContent = '1. PREDICT';
      objEl.textContent = 'Before testing our 9 samples, predict: are ALL metals attracted to magnets?';
      setDialogue(
        'rivera',
        'I gathered 9 real-world samples on our workbench—iron nails, steel paper clips, nickel, cobalt, copper wire, aluminum pieces, plastic, wood, and glass. Before you test them, predict: will ALL six metals stick to the magnet?'
      );
      const preds = [
        {
          id: 'all',
          label: 'Yes — every shiny metal (including copper and aluminum) will be attracted to the magnet.',
          reply:
            'A very common prediction! Let’s test all 9 samples with real evidence—drag the bar magnet near each sample and watch carefully!',
        },
        {
          id: 'some',
          label: 'No — only specific metals will be attracted; some metals and all non-metals will stay still.',
          reply:
            'Great scientific hypothesis! Let’s test every sample hands-on—drag the bar magnet close to each sample and log your observations!',
        },
      ];
      orderCache.getOrder('mag_mat_pred', preds).forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = p.label;
        b.addEventListener('click', () => {
          opts.audio.playSfx('click');
          patternPhase = 'testing';
          renderDock();
          setDialogue('nova', p.reply);
        });
        choicesEl.appendChild(b);
      });
      return;
    }

    badgeEl.textContent = `RECORDED ${count} / ${MAGNETIC_SAMPLES.length}`;

    if (patternPhase === 'done') {
      objEl.textContent =
        'Pattern Confirmed: Iron, Steel, Nickel & Cobalt are Magnetic—Not All Metals!';
      setDialogue(
        'rivera',
        'Brilliant scientific reasoning! Copper wire and aluminum are true metals—and great electrical conductors—yet magnets do NOT attract them! Only ferromagnetic materials like iron, nickel, cobalt, and iron-based magnetic steel respond strongly.'
      );
      finishBtn.style.display = 'inline-flex';
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'sq-btn sq-btn-success';
      nextBtn.textContent = 'Continue to Field Chamber ▸';
      nextBtn.addEventListener('click', () => {
        opts.audio.playSfx('click');
        opts.onComplete();
      });
      ctaEl.appendChild(nextBtn);
      return;
    }

    if (patternPhase === 'misconception') {
      objEl.textContent = 'Analyze Your Data Table: What pattern do you observe?';
      setDialogue(
        'nova',
        'Look closely at your Data Table! You tested six metals (iron nails, steel paper clips, nickel, cobalt, copper wire, aluminum). Which scientific conclusion matches your evidence?'
      );
      const qChoices = [
        {
          label:
            'Not all metals are magnetic—only specific metals like iron, nickel, cobalt, and magnetic steel were attracted (copper & aluminum were not).',
          correct: true,
        },
        {
          label: 'Every metal on the workbench is magnetic; only non-metals fail to attract.',
          correct: false,
        },
        {
          label: 'Plastic, wood, and glass are magnetic because they are solid objects.',
          correct: false,
        },
      ];
      orderCache.getOrder('mag_mat_conclude', qChoices, (c) => c.correct).forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bw-choice-btn';
        b.textContent = c.label;
        b.addEventListener('click', () => {
          if (c.correct) {
            opts.audio.playSfx('powerup', 'Scientific pattern confirmed!');
            opts.onUnlockJournal(
              ['magnetic_materials', 'ferromagnetic_metals'],
              ['magnetic_materials_concept'],
              ['disc_magnetic_materials_pattern']
            );
            opts.onSetMastery('magnetic_materials_concept', 'practiced');
            patternPhase = 'done';
            renderDock();
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'rivera',
              'Check your Data Table for Copper Wire and Aluminum! Both are shiny metals—did the magnet pull them? Look for the exact pattern in your evidence!'
            );
          }
        });
        choicesEl.appendChild(b);
      });
      return;
    }

    if (count >= MAGNETIC_SAMPLES.length) {
      objEl.textContent = 'All 9 samples recorded! Ready to analyze the pattern in your data.';
      setDialogue(
        'rivera',
        'Every single sample is tested and logged! Click "Analyze Data Pattern" to examine what magnetic materials have in common!'
      );
      const analyzeBtn = document.createElement('button');
      analyzeBtn.type = 'button';
      analyzeBtn.className = 'sq-btn sq-btn-primary';
      analyzeBtn.textContent = 'Analyze Data Pattern ▸';
      analyzeBtn.addEventListener('click', () => {
        opts.audio.playSfx('click');
        drawerOpen = true;
        drawerEl.classList.add('visible');
        patternPhase = 'misconception';
        renderDock();
      });
      ctaEl.appendChild(analyzeBtn);
      return;
    }

    objEl.textContent =
      'Drag the bar magnet near each material sample, observe its response, and record in your Data Table!';

    if (activeSampleId) {
      const s = MAGNETIC_SAMPLES.find((m) => m.id === activeSampleId)!;
      const already = results[s.id];
      if (already) {
        setDialogue('rivera', `${s.name}: ${s.scienceNote}`);
      } else {
        setDialogue(
          'nova',
          `Testing ${s.name} (${s.appearanceNote})! Observe how it ${
            s.magnetic ? 'PULLS AND TILTS toward the magnet' : 'REMAINS COMPLETELY STILL with no attraction'
          }. Record your observation:`
        );
        const btnMag = document.createElement('button');
        btnMag.type = 'button';
        btnMag.className = 'bw-choice-btn';
        btnMag.textContent = `★ Record "${s.shortLabel}" as MAGNETIC (Attracted)`;
        btnMag.addEventListener('click', () => {
          if (s.magnetic) {
            opts.audio.playSfx('powerup');
            results[s.id] = { attracted: true, recordedAs: 'magnetic' };
            opts.onRecordResult(s.id, results[s.id]);
            renderDock();
            setDialogue('rivera', `Logged! ${s.scienceNote}`);
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              `Watch closely when you hold the magnet next to ${s.name}—it stays completely still! Record what you actually observed.`
            );
          }
        });

        const btnNon = document.createElement('button');
        btnNon.type = 'button';
        btnNon.className = 'bw-choice-btn';
        btnNon.textContent = `○ Record "${s.shortLabel}" as NOT MAGNETIC (No Attraction)`;
        btnNon.addEventListener('click', () => {
          if (!s.magnetic) {
            opts.audio.playSfx('click');
            results[s.id] = { attracted: false, recordedAs: 'non_magnetic' };
            opts.onRecordResult(s.id, results[s.id]);
            renderDock();
            setDialogue('rivera', `Logged! ${s.scienceNote}`);
          } else {
            opts.audio.playSfx('error');
            setDialogue(
              'nova',
              `Look again! ${s.name} pulled right toward the bar magnet—that means it IS attracted to magnets!`
            );
          }
        });
        choicesEl.appendChild(btnMag);
        choicesEl.appendChild(btnNon);
      }
    } else {
      setDialogue(
        'rivera',
        'Drag the bar magnet close to any sample on the right (or click a sample / use Arrow Keys) to observe whether it responds to the magnetic field!'
      );
    }
  }

  tableBtn.addEventListener('click', () => {
    drawerOpen = !drawerOpen;
    opts.audio.playSfx('click');
    drawerEl.classList.toggle('visible', drawerOpen);
  });

  resetBtn.addEventListener('click', () => {
    opts.audio.playSfx('click', 'Materials lab reset');
    for (const k of Object.keys(results)) delete results[k];
    sims.forEach((s) => {
      s.tested = false;
      s.x = s.homeX;
      s.y = s.homeY;
      s.tilt = 0;
    });
    activeSampleId = null;
    patternPhase = 'testing';
    magnet.x = 196;
    magnet.y = 268;
    opts.onResetAll();
    renderDock();
  });

  finishBtn.addEventListener('click', () => {
    opts.audio.playSfx('click');
    opts.onComplete();
  });

  function onPointerDown(e: PointerEvent): void {
    if (patternPhase === 'predict_intro') return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (Math.hypot(pt.x - magnet.x, pt.y - magnet.y) <= magnet.halfLen + 20) {
      draggingMagnet = true;
      dragOffX = pt.x - magnet.x;
      dragOffY = pt.y - magnet.y;
      canvas.classList.add('dragging');
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }
    for (const s of sims) {
      if (Math.abs(pt.x - s.homeX) < 88 && Math.abs(pt.y - s.homeY) < 52) {
        magnet.x = clamp(s.homeX - 96, 110, WB_VW - 110);
        magnet.y = s.homeY;
        activeSampleId = s.sample.id;
        s.tested = true;
        opts.audio.playSfx(s.sample.magnetic ? 'hum' : 'click');
        renderDock();
        return;
      }
    }
  }

  function onPointerMove(e: PointerEvent): void {
    if (!draggingMagnet) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    magnet.x = clamp(pt.x - dragOffX, 95, WB_VW - 95);
    magnet.y = clamp(pt.y - dragOffY, 85, WB_VH - 70);
  }

  function onPointerUp(e: PointerEvent): void {
    if (draggingMagnet) {
      draggingMagnet = false;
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
    if (!bodyEl.isConnected || patternPhase === 'predict_intro') return;
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's'].includes(k)) {
      keysDown.add(k);
      if (k.startsWith('arrow')) e.preventDefault();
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

    // Keyboard movement
    let kx = 0;
    let ky = 0;
    if (keysDown.has('arrowleft') || keysDown.has('a')) kx -= 1;
    if (keysDown.has('arrowright') || keysDown.has('d')) kx += 1;
    if (keysDown.has('arrowup') || keysDown.has('w')) ky -= 1;
    if (keysDown.has('arrowdown') || keysDown.has('s')) ky += 1;
    if (kx !== 0 || ky !== 0) {
      const m = Math.hypot(kx, ky) || 1;
      magnet.x = clamp(magnet.x + (kx / m) * 290 * dt, 95, WB_VW - 95);
      magnet.y = clamp(magnet.y + (ky / m) * 250 * dt, 85, WB_VH - 70);
    }

    const poleTipX = magnet.x + magnet.halfLen * 0.85;
    const poleTipY = magnet.y;

    let closestSample: SampleSim | null = null;
    let closestDist = 148;

    for (const s of sims) {
      const dist = Math.hypot(poleTipX - s.homeX, poleTipY - s.homeY);
      const distCenter = Math.hypot(magnet.x - s.homeX, magnet.y - s.homeY);
      const d = Math.min(dist, distCenter);

      if (d < 140) {
        if (d < closestDist) {
          closestDist = d;
          closestSample = s;
        }
        if (s.sample.magnetic) {
          const tx = s.homeX + clamp((poleTipX - s.homeX) * 0.54, -48, 48);
          const ty = s.homeY + clamp((poleTipY - s.homeY) * 0.54, -36, 36);
          s.x += (tx - s.x) * Math.min(1, dt * 12);
          s.y += (ty - s.y) * Math.min(1, dt * 12);
          const targetTilt = clamp((poleTipY - s.homeY) * 0.004, -0.26, 0.26);
          s.tilt += (targetTilt - s.tilt) * Math.min(1, dt * 10);
          if (!s.pulled) {
            s.pulled = true;
            opts.audio.playSfx('hum', `${s.sample.name} pulled toward magnet!`);
          }
        } else {
          s.x += (s.homeX - s.x) * Math.min(1, dt * 8);
          s.y += (s.homeY - s.y) * Math.min(1, dt * 8);
          s.tilt += (0 - s.tilt) * Math.min(1, dt * 8);
          s.pulled = false;
        }
      } else {
        s.x += (s.homeX - s.x) * Math.min(1, dt * 7);
        s.y += (s.homeY - s.y) * Math.min(1, dt * 7);
        s.tilt += (0 - s.tilt) * Math.min(1, dt * 7);
        s.pulled = false;
      }
    }

    if (closestSample && activeSampleId !== closestSample.sample.id && patternPhase === 'testing') {
      activeSampleId = closestSample.sample.id;
      closestSample.tested = true;
      renderDock();
    }

    vp.beginFrame();
    const { ctx } = vp;
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.2);

    // Left magnet dock tray
    drawRoundRect(ctx, 56, 148, 266, 238, 14);
    ctx.fillStyle = 'rgba(10, 28, 48, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText('TEST MAGNET DOCK', 189, 178);
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#cde5f7';
    ctx.fillText('Drag magnet near each sample →', 189, 368);

    // Draw 9 realistic material sample pads
    for (const s of sims) {
      const rec = results[s.sample.id];
      const isAct = activeSampleId === s.sample.id;

      drawRoundRect(ctx, s.homeX - 94, s.homeY - 56, 188, 114, 12);
      ctx.fillStyle = isAct ? 'rgba(18, 48, 76, 0.92)' : 'rgba(9, 25, 43, 0.84)';
      ctx.fill();
      ctx.lineWidth = isAct ? 2.6 : 1.6;
      ctx.strokeStyle = rec
        ? rec.attracted
          ? '#42e89d'
          : '#ffb742'
        : isAct
        ? '#38e0f5'
        : 'rgba(156, 238, 255, 0.28)';
      ctx.stroke();

      if (s.pulled) {
        ctx.save();
        ctx.strokeStyle = '#42e89d';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 10);
        ctx.lineTo(poleTipX, poleTipY);
        ctx.stroke();
        ctx.restore();
      }

      drawMagneticMaterialSample(ctx, s.sample, s.x, s.y - 14, 92, 62, isAct || s.pulled, s.tilt);

      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#eef7ff';
      ctx.textAlign = 'center';
      ctx.fillText(s.sample.shortLabel, s.homeX, s.homeY + 34);

      if (rec) {
        ctx.font = '700 12px "Chakra Petch", sans-serif';
        ctx.fillStyle = rec.attracted ? '#42e89d' : '#ffd27d';
        ctx.fillText(rec.attracted ? '★ MAGNETIC' : '○ NOT MAGNETIC', s.homeX, s.homeY + 50);
      } else {
        ctx.font = '700 11px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#9ebbd4';
        ctx.fillText(s.sample.category === 'metal' ? 'Metal' : 'Non-Metal', s.homeX, s.homeY + 50);
      }
    }

    drawBarMagnet(ctx, magnet, {
      highlight: draggingMagnet,
      label: 'LAB BAR MAGNET',
      scienceView: true,
      simTime,
    });

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  renderDock();
  requestAnimationFrame(frame);
}
