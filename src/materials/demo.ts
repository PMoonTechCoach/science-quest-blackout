import { AudioManager } from '../audio';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawAnalogAmmeter,
  drawBattery9V,
  drawBindingPost,
  drawLightBulb,
  drawMaterialSampleShape,
  drawRoundRect,
  drawWireSegment,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
} from '../ui/workbenchCanvas';

export interface MaterialsDemoCallbacks {
  audio: AudioManager;
  onUnlockJournal: (vocabIds: string[], conceptIds: string[], discoveryIds: string[]) => void;
  onSetMastery: (conceptId: string, level: 'introduced' | 'practiced' | 'mastered') => void;
  onComplete: () => void;
}

type DemoTab = 'circuit' | 'wire_safety' | 'semiconductor';

interface DraggableDemoSample {
  id: 'copper_wire' | 'plastic_strip';
  label: string;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  conducts: boolean;
}

export function mountMaterialsDemo(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  callbacks: MaterialsDemoCallbacks
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/materials_workbench.png');

  let activeTab: DemoTab = 'circuit';
  let loadedId: 'copper_wire' | 'plastic_strip' | null = null;
  let testedCopper = false;
  let testedPlastic = false;
  let viewedWireSafety = false;
  let viewedSemi = false;
  let semiEnergized = false;
  let scienceView = false;
  let peelAmount = 0.45; // 0..1 interactive jacket peel in wire_safety tab
  let draggingPeel = false;
  let simTime = 0;

  const CLAMP_X = 560;
  const CLAMP_Y = 148;

  const samples: DraggableDemoSample[] = [
    { id: 'copper_wire', label: 'Copper Bar', homeX: 390, homeY: 446, x: 390, y: 446, conducts: true },
    { id: 'plastic_strip', label: 'Dry Plastic Strip', homeX: 730, homeY: 446, x: 730, y: 446, conducts: false },
  ];
  let draggingSample: DraggableDemoSample | null = null;
  let dragOffX = 0;
  let dragOffY = 0;

  callbacks.onUnlockJournal(
    ['conductor', 'insulator', 'mobile_electrons', 'electrical_safety', 'semiconductor'],
    ['conductors_insulators', 'semiconductors_intro'],
    []
  );
  callbacks.onSetMastery('conductors_insulators', 'introduced');
  callbacks.onSetMastery('semiconductors_intro', 'introduced');

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="md-badge">1. CIRCUIT GAP</span>
          <span id="md-obj">Drag the Copper Bar and Dry Plastic Strip into the brass clamps to compare conductors &amp; insulators!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn sq-btn-sm" data-mdtab="circuit" type="button">1. Circuit Gap</button>
          <button class="sq-btn sq-btn-sm" data-mdtab="wire_safety" type="button">2. Wire Safety</button>
          <button class="sq-btn sq-btn-sm" data-mdtab="semiconductor" type="button">3. Semiconductor</button>
          <button class="sq-btn bw-sci-toggle" id="md-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="md-stage">
        <canvas class="bw-canvas" id="md-canvas" role="img" aria-label="Interactive conductors, insulators, and semiconductors demonstration"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-reed" id="md-portrait">${portraitImgHtml('reed', 'Dr. Elias Reed')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-reed" id="md-speaker">Dr. Elias Reed</div>
          <p class="bw-dialogue-msg" id="md-msg"></p>
        </div>
        <div class="bw-dialogue-cta" id="md-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;" id="md-foot-left"></div>
    <div style="display:flex; align-items:center; gap:10px;" id="md-foot-right"></div>
  `;

  const stageWrap = bodyEl.querySelector('#md-stage') as HTMLElement;
  const canvas = bodyEl.querySelector('#md-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#md-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#md-obj') as HTMLElement;
  const sciBtn = bodyEl.querySelector('#md-sci') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#md-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#md-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#md-msg') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#md-cta') as HTMLElement;
  const footLeft = footerEl.querySelector('#md-foot-left') as HTMLElement;
  const footRight = footerEl.querySelector('#md-foot-right') as HTMLElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function snapSample(id: 'copper_wire' | 'plastic_strip'): void {
    loadedId = id;
    samples.forEach((s) => {
      if (s.id === id) {
        s.x = CLAMP_X;
        s.y = CLAMP_Y;
      } else {
        s.x = s.homeX;
        s.y = s.homeY;
      }
    });
    if (id === 'copper_wire') {
      testedCopper = true;
      callbacks.audio.playSfx('hum', 'Copper conducts — bulb illuminated!');
    } else {
      testedPlastic = true;
      callbacks.audio.playSfx('switch', 'Plastic insulates — bulb stays off');
    }
    callbacks.onUnlockJournal([], [], ['disc_conductor_demo']);
    syncUi();
  }

  function syncUi(): void {
    const ready = testedCopper && testedPlastic && viewedWireSafety;

    bodyEl.querySelectorAll<HTMLButtonElement>('[data-mdtab]').forEach((btn) => {
      const t = btn.dataset.mdtab as DemoTab;
      btn.classList.toggle('sq-btn-primary', t === activeTab);
      if (t === 'circuit') btn.textContent = `${testedCopper && testedPlastic ? '✓ ' : ''}1. Circuit Gap`;
      if (t === 'wire_safety') btn.textContent = `${viewedWireSafety ? '✓ ' : ''}2. Wire Safety`;
      if (t === 'semiconductor') btn.textContent = `${viewedSemi ? '✓ ' : ''}3. Semiconductor`;
    });

    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';

    const isNova = activeTab === 'wire_safety';
    portraitEl.className = `bw-portrait ${isNova ? '' : 'speaker-reed'}`;
    portraitEl.innerHTML = portraitImgHtml(isNova ? 'nova' : 'reed', isNova ? 'NOVA' : 'Dr. Elias Reed');
    speakerEl.className = `bw-speaker-name ${isNova ? '' : 'speaker-reed'}`;
    speakerEl.textContent = isNova ? 'NOVA • SAFETY GUIDE' : 'Dr. Elias Reed';

    if (activeTab === 'circuit') {
      badgeEl.textContent = '1. CIRCUIT GAP';
      objEl.textContent =
        'Drag the Copper Bar or Dry Plastic Strip into the brass test clamps (or click a sample below)!';
      msgEl.textContent =
        loadedId === 'copper_wire'
          ? 'Copper is an electrical CONDUCTOR! Its mobile electrons move easily when pushed by the 9V battery, lighting the bulb. Toggle Science View to see inside!'
          : loadedId === 'plastic_strip'
          ? 'Dry plastic is an electrical INSULATOR! Its electrons stay tightly bound to their atoms, resisting charge movement so the bulb stays off.'
          : 'Try dragging both the Copper Bar and Dry Plastic Strip into the brass clamps above, then inspect Tab 2 (Wire Safety)!';
    } else if (activeTab === 'wire_safety') {
      badgeEl.textContent = '2. WIRE SAFETY';
      objEl.textContent = 'Drag the rubber jacket slider left/right to inspect the two layers of a real electrical wire!';
      msgEl.textContent =
        'Real electrical cables combine BOTH properties: an inner copper CONDUCTOR core carries current, while an outer rubber/plastic INSULATOR jacket protects people from shock!';
    } else {
      badgeEl.textContent = '3. SEMICONDUCTOR';
      objEl.textContent = 'Click the Silicon Chip or Control Signal button to switch a semiconductor ON and OFF!';
      msgEl.textContent = semiEnergized
        ? 'Control signal ON! Silicon is now CONDUCTING electric charge—this controllable switching powers microchips, LEDs, and computers!'
        : 'Semiconductors like silicon sit between conductors and insulators—they conduct only under specific conditions (voltage, light, or heat). Apply the control signal!';
    }

    ctaEl.innerHTML =
      activeTab === 'circuit' && testedCopper && testedPlastic && !viewedWireSafety
        ? `<button class="sq-btn sq-btn-primary" id="md-next-tab" type="button">Inspect Wire Safety ▸</button>`
        : ready
        ? `<button class="sq-btn sq-btn-success" id="md-go-exp" type="button">Start Conductivity Lab ▸</button>`
        : activeTab === 'semiconductor'
        ? `<button class="sq-btn sq-btn-primary" id="md-semi-btn" type="button">${
            semiEnergized ? 'Turn Signal OFF' : '⚡ Apply Control Signal'
          }</button>`
        : '';

    ctaEl.querySelector('#md-next-tab')?.addEventListener('click', () => {
      activeTab = 'wire_safety';
      viewedWireSafety = true;
      callbacks.audio.playSfx('click');
      syncUi();
    });
    ctaEl.querySelector('#md-go-exp')?.addEventListener('click', () => {
      callbacks.audio.playSfx('click');
      callbacks.onComplete();
    });
    ctaEl.querySelector('#md-semi-btn')?.addEventListener('click', () => {
      semiEnergized = !semiEnergized;
      viewedSemi = true;
      callbacks.audio.playSfx(semiEnergized ? 'hum' : 'switch');
      syncUi();
    });

    footLeft.innerHTML =
      activeTab === 'circuit'
        ? `
      <button class="sq-btn sq-btn-sm ${loadedId === 'copper_wire' ? 'sq-btn-primary' : ''}" id="md-snap-cu" type="button">Load Copper Bar</button>
      <button class="sq-btn sq-btn-sm ${loadedId === 'plastic_strip' ? 'sq-btn-primary' : ''}" id="md-snap-pl" type="button">Load Plastic Strip</button>
      <button class="sq-btn sq-btn-sm" id="md-reset" type="button">↻ Reset</button>
    `
        : `<button class="sq-btn sq-btn-sm" id="md-reset" type="button">↻ Reset Demo</button>`;

    footLeft.querySelector('#md-snap-cu')?.addEventListener('click', () => snapSample('copper_wire'));
    footLeft.querySelector('#md-snap-pl')?.addEventListener('click', () => snapSample('plastic_strip'));
    footLeft.querySelector('#md-reset')?.addEventListener('click', () => {
      loadedId = null;
      semiEnergized = false;
      samples.forEach((s) => {
        s.x = s.homeX;
        s.y = s.homeY;
      });
      callbacks.audio.playSfx('click');
      syncUi();
    });

    footRight.innerHTML = `
      <span style="font-size:13px; color:#9ceeff; font-weight:700;">
        ${testedCopper ? '✓ Copper' : '○ Copper'} • ${testedPlastic ? '✓ Plastic' : '○ Plastic'} • ${
      viewedWireSafety ? '✓ Wire Safety' : '○ Wire Safety'
    }
      </span>
      <button class="sq-btn sq-btn-primary sq-btn-sm" id="md-done" type="button" ${
        ready ? '' : 'disabled'
      }>Start Conductivity Lab ▸</button>
    `;
    footRight.querySelector('#md-done')?.addEventListener('click', () => {
      callbacks.audio.playSfx('click');
      callbacks.onComplete();
    });
  }

  bodyEl.querySelectorAll<HTMLButtonElement>('[data-mdtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.mdtab as DemoTab;
      if (activeTab === 'wire_safety') viewedWireSafety = true;
      if (activeTab === 'semiconductor') viewedSemi = true;
      callbacks.audio.playSfx('click');
      syncUi();
    });
  });

  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    callbacks.audio.playSfx('click');
    syncUi();
  });

  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (activeTab === 'circuit') {
      for (const s of samples) {
        if (Math.abs(pt.x - s.x) < 95 && Math.abs(pt.y - s.y) < 38) {
          draggingSample = s;
          dragOffX = s.x - pt.x;
          dragOffY = s.y - pt.y;
          canvas.classList.add('dragging');
          callbacks.audio.playSfx('click');
          return;
        }
      }
    } else if (activeTab === 'wire_safety') {
      if (pt.y > 160 && pt.y < 360) {
        draggingPeel = true;
        peelAmount = clamp((pt.x - 240) / 520, 0.15, 0.88);
        canvas.classList.add('dragging');
      }
    } else if (activeTab === 'semiconductor') {
      if (Math.abs(pt.x - 560) < 130 && Math.abs(pt.y - 250) < 95) {
        semiEnergized = !semiEnergized;
        viewedSemi = true;
        callbacks.audio.playSfx(semiEnergized ? 'hum' : 'switch');
        syncUi();
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (draggingSample) {
      draggingSample.x = clamp(pt.x + dragOffX, 110, WB_VW - 110);
      draggingSample.y = clamp(pt.y + dragOffY, 70, WB_VH - 55);
    } else if (draggingPeel) {
      peelAmount = clamp((pt.x - 240) / 520, 0.15, 0.88);
    }
  });

  const endDrag = () => {
    if (draggingSample) {
      const s = draggingSample;
      draggingSample = null;
      canvas.classList.remove('dragging');
      if (Math.hypot(s.x - CLAMP_X, s.y - CLAMP_Y) < 135) {
        snapSample(s.id);
      } else {
        if (loadedId === s.id) loadedId = null;
        s.x = s.homeX;
        s.y = s.homeY;
        syncUi();
      }
    }
    if (draggingPeel) {
      draggingPeel = false;
      canvas.classList.remove('dragging');
    }
  };

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  const onResize = () => vp.resize();
  window.addEventListener('resize', onResize);

  let lastTs = performance.now();
  function frame(ts: number): void {
    if (!bodyEl.isConnected) {
      window.removeEventListener('resize', onResize);
      return;
    }
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    simTime += dt;

    const { ctx } = vp;
    vp.beginFrame();
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.25);

    if (activeTab === 'circuit') {
      const isLit = loadedId === 'copper_wire';
      // Circuit loop
      const LX = 210;
      const RX = 910;
      const TY = CLAMP_Y;
      const BY = 360;

      drawWireSegment(ctx, LX, 210, LX, TY, isLit, false, simTime, scienceView, 1);
      drawWireSegment(ctx, LX, TY, CLAMP_X - 88, TY, isLit, false, simTime, scienceView, 1);
      drawWireSegment(ctx, CLAMP_X + 88, TY, RX, TY, isLit, false, simTime, scienceView, 1);
      drawWireSegment(ctx, RX, TY, RX, 224, isLit, false, simTime, scienceView, 1);
      drawWireSegment(ctx, RX, 286, RX, BY, isLit, false, simTime, scienceView, 1);
      drawWireSegment(ctx, RX, BY, LX, BY, isLit, false, simTime, scienceView, 1);
      drawWireSegment(ctx, LX, BY, LX, 300, isLit, false, simTime, scienceView, 1);

      // Test clamp station box
      drawRoundRect(ctx, CLAMP_X - 114, CLAMP_Y - 46, 228, 92, 12);
      ctx.fillStyle = 'rgba(8, 26, 44, 0.78)';
      ctx.fill();
      ctx.strokeStyle = isLit ? '#42e89d' : '#ffb742';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      drawBindingPost(ctx, CLAMP_X - 88, CLAMP_Y, isLit, Boolean(draggingSample));
      drawBindingPost(ctx, CLAMP_X + 88, CLAMP_Y, isLit, Boolean(draggingSample));

      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#9ceeff';
      ctx.textAlign = 'center';
      ctx.fillText('DROP SAMPLE BETWEEN CLAMPS', CLAMP_X, CLAMP_Y - 56);

      drawBattery9V(ctx, LX, 255, -Math.PI * 0.5, isLit, 9, scienceView);
      drawLightBulb(ctx, RX, 255, isLit ? 1.05 : 0, simTime, scienceView, isLit ? 'BULB: ON' : 'BULB: OFF');
      drawAnalogAmmeter(ctx, CLAMP_X, 272, isLit ? 96 : 0, 'CURRENT METER');

      // Sample Tray
      drawRoundRect(ctx, 210, 396, 700, 102, 14);
      ctx.fillStyle = 'rgba(7, 21, 37, 0.82)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 224, 245, 0.35)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      for (const s of samples) {
        const isLoaded = loadedId === s.id;
        drawMaterialSampleShape(
          ctx,
          s.id,
          s.conducts ? '#d97b43' : '#2c7bb6',
          s.conducts ? '#ffbe8a' : '#7cc6f7',
          s.x,
          s.y,
          156,
          36,
          isLoaded && s.conducts,
          simTime,
          scienceView && isLoaded
        );
        ctx.font = '700 14px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#eef7ff';
        ctx.textAlign = 'center';
        ctx.fillText(s.label, s.x, s.y + 34);
      }
    } else if (activeTab === 'wire_safety') {
      // Large illustrated insulated power cable cutaway
      const cy = 260;
      const jacketEnd = 240 + peelAmount * 520;

      // Exposed copper core extending full width
      const cuGrad = ctx.createLinearGradient(0, cy - 32, 0, cy + 32);
      cuGrad.addColorStop(0, '#ffcb99');
      cuGrad.addColorStop(0.45, '#d97b43');
      cuGrad.addColorStop(1, '#7a3c16');
      drawRoundRect(ctx, 160, cy - 32, 800, 64, 14);
      ctx.fillStyle = cuGrad;
      ctx.fill();
      ctx.strokeStyle = '#ffbe8a';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Animated current inside copper core
      const sp = 36;
      const off = (simTime * 70) % sp;
      for (let x = 180 + off; x < 940; x += sp) {
        ctx.beginPath();
        ctx.arc(x, cy, scienceView ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = scienceView ? '#38e0f5' : '#fff0b8';
        ctx.fill();
      }

      // Outer rubber insulating jacket (peelable!)
      const rubGrad = ctx.createLinearGradient(0, cy - 70, 0, cy + 70);
      rubGrad.addColorStop(0, '#46586b');
      rubGrad.addColorStop(0.5, '#263442');
      rubGrad.addColorStop(1, '#141e29');
      drawRoundRect(ctx, 140, cy - 70, jacketEnd - 140, 140, 26);
      ctx.fillStyle = rubGrad;
      ctx.fill();
      ctx.strokeStyle = '#7cc6f7';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Drag handle on jacket edge
      drawRoundRect(ctx, jacketEnd - 12, cy - 78, 24, 156, 8);
      ctx.fillStyle = '#ffb742';
      ctx.fill();
      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffd27d';
      ctx.textAlign = 'center';
      ctx.fillText('◀ DRAG JACKET ▶', jacketEnd, cy - 92);

      ctx.font = '700 18px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#9ceeff';
      ctx.fillText('OUTER INSULATING JACKET (Rubber / Plastic)', 320, cy + 108);
      ctx.fillStyle = '#ffbe8a';
      ctx.fillText('INNER COPPER CONDUCTOR CORE', 780, cy + 108);
    } else {
      // Semiconductor Silicon Chip Workbench
      const cy = 255;
      drawWireSegment(ctx, 140, cy, 420, cy, semiEnergized, false, simTime, scienceView, 1);
      drawWireSegment(ctx, 700, cy, 980, cy, semiEnergized, false, simTime, scienceView, 1);

      // Silicon microchip package
      drawRoundRect(ctx, 420, cy - 88, 280, 176, 18);
      ctx.fillStyle = '#11253a';
      ctx.fill();
      ctx.strokeStyle = semiEnergized ? '#42e89d' : '#ffb742';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Gold IC pins
      for (let py = cy - 55; py <= cy + 55; py += 27) {
        ctx.fillStyle = '#d4a13e';
        ctx.fillRect(404, py - 5, 16, 10);
        ctx.fillRect(700, py - 5, 16, 10);
      }

      ctx.font = '700 22px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText('SILICON CHIP', 560, cy - 22);
      ctx.font = '700 16px "Chakra Petch", sans-serif';
      ctx.fillStyle = semiEnergized ? '#42e89d' : '#ffd27d';
      ctx.fillText(semiEnergized ? 'CONTROL SIGNAL ON → CONDUCTING' : 'CONTROL SIGNAL OFF → INSULATING', 560, cy + 14);
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#9ceeff';
      ctx.fillText('Click chip to toggle control voltage', 560, cy + 52);
    }

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  syncUi();
  requestAnimationFrame(frame);
}
