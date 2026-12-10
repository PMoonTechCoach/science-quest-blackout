import { AudioManager } from '../audio';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  createWorkbenchViewport,
  drawAnalogAmmeter,
  drawBattery9V,
  drawBindingPost,
  drawKnifeSwitch,
  drawLightBulb,
  drawRoundRect,
  drawWireSegment,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
} from '../ui/workbenchCanvas';

export interface DemoCallbacks {
  audio: AudioManager;
  onUnlockJournal: (vocabIds: string[], conceptIds: string[], discoveryIds: string[]) => void;
  onComplete: () => void;
}

type DemoPart = 'battery' | 'wires' | 'switch' | 'bulb';

const PART_INFO: Record<DemoPart, { speaker: 'chen' | 'nova'; text: string }> = {
  battery: {
    speaker: 'chen',
    text: '9V Battery (Voltage Source): Transforms stored chemical energy into electrical energy, creating the push (voltage) between its (+) and (−) terminals.',
  },
  wires: {
    speaker: 'nova',
    text: 'Copper Connecting Wires (Conductors): Provide an unbroken conducting pathway so electric charges can travel from the battery, through the bulb, and back.',
  },
  switch: {
    speaker: 'chen',
    text: 'Knife Switch (Control): Swing it CLOSED to bridge the gap so current flows, or OPEN to create an air gap that immediately stops the circuit!',
  },
  bulb: {
    speaker: 'nova',
    text: 'Light Bulb (Electrical Load): When current flows through the filament, electrical energy transforms into LIGHT (radiant) and THERMAL (heat) energy!',
  },
};

export function mountCircuitDemo(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  callbacks: DemoCallbacks
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/circuit_workbench.png');

  let switchClosed = false;
  let observedClosed = false;
  let observedOpen = true;
  let scienceView = false;
  let selectedPart: DemoPart = 'switch';
  const inspected = new Set<DemoPart>(['switch']);
  let simTime = 0;
  let meterDisplay = 0;

  callbacks.onUnlockJournal(
    [
      'electric_circuit',
      'voltage_source',
      'conductor',
      'switch',
      'open_circuit',
      'closed_circuit',
      'energy_transformation',
    ],
    ['complete_pathway', 'energy_transfer'],
    []
  );

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="cd-badge">1. EXPLORE</span>
          <span id="cd-obj">Click the Knife Switch to close the circuit, and inspect each component on the bench!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn bw-sci-toggle" id="cd-sci-toggle" type="button" aria-pressed="false">
            🔬 Science View: OFF
          </button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="cd-stage">
        <canvas class="bw-canvas" id="cd-canvas" role="img" aria-label="Interactive electric circuit demonstration workbench"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-chen" id="cd-portrait">
          ${portraitImgHtml('chen', 'Dr. Maya Chen')}
        </div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-chen" id="cd-speaker">Dr. Maya Chen</div>
          <p class="bw-dialogue-msg" id="cd-msg"></p>
        </div>
        <div class="bw-dialogue-cta" id="cd-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
      <button class="sq-btn sq-btn-primary sq-btn-sm" id="cd-toggle-btn" type="button">⚡ Close Switch</button>
      <button class="sq-btn sq-btn-sm" data-cpart="battery" type="button">🔋 Battery</button>
      <button class="sq-btn sq-btn-sm" data-cpart="wires" type="button">━ Wires</button>
      <button class="sq-btn sq-btn-sm" data-cpart="bulb" type="button">💡 Bulb</button>
      <button class="sq-btn sq-btn-sm" id="cd-reset" type="button">↻ Reset</button>
    </div>
    <div style="display:flex; align-items:center; gap:10px;" id="cd-footer-right"></div>
  `;

  const stageWrap = bodyEl.querySelector('#cd-stage') as HTMLElement;
  const canvas = bodyEl.querySelector('#cd-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#cd-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#cd-obj') as HTMLElement;
  const sciBtn = bodyEl.querySelector('#cd-sci-toggle') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#cd-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#cd-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#cd-msg') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#cd-cta') as HTMLElement;
  const toggleBtn = footerEl.querySelector('#cd-toggle-btn') as HTMLButtonElement;
  const footerRightEl = footerEl.querySelector('#cd-footer-right') as HTMLElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function syncUi(): void {
    const info = PART_INFO[selectedPart];
    const isChen = info.speaker === 'chen';
    portraitEl.className = `bw-portrait ${isChen ? 'speaker-chen' : ''}`;
    portraitEl.innerHTML = portraitImgHtml(info.speaker, isChen ? 'Dr. Maya Chen' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isChen ? 'speaker-chen' : ''}`;
    speakerEl.textContent = isChen ? 'Dr. Maya Chen' : 'NOVA';
    msgEl.textContent = info.text;

    const ready = observedClosed && observedOpen;
    badgeEl.textContent = switchClosed ? '● CLOSED CIRCUIT' : '○ OPEN CIRCUIT';
    objEl.textContent = switchClosed
      ? 'Current is flowing! Toggle Science View to trace electron flow & energy transformation.'
      : 'Click the brass Knife Switch on top to close the conducting pathway and light the bulb!';

    toggleBtn.textContent = switchClosed ? '⏻ Open Switch (OFF)' : '⚡ Close Switch (ON)';
    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';

    ctaEl.innerHTML = ready
      ? `<button class="sq-btn sq-btn-success" id="cd-cta-next" type="button">Continue to Workbench ▸</button>`
      : `<button class="sq-btn sq-btn-primary" id="cd-cta-flip" type="button">${
          switchClosed ? 'Open Switch' : 'Close Switch'
        }</button>`;
    ctaEl.querySelector('#cd-cta-next')?.addEventListener('click', () => {
      callbacks.audio.playSfx('click');
      callbacks.onComplete();
    });
    ctaEl.querySelector('#cd-cta-flip')?.addEventListener('click', () => toggleSwitch());

    footerRightEl.innerHTML = `
      <span style="font-size:14px; color:#9ceeff; font-weight:700;">
        Inspected: ${inspected.size}/4
      </span>
      <button class="sq-btn sq-btn-primary sq-btn-sm" id="cd-continue" type="button" ${
        ready ? '' : 'disabled'
      }>Continue to Workbench ▸</button>
    `;
    footerRightEl.querySelector('#cd-continue')?.addEventListener('click', () => {
      callbacks.audio.playSfx('click');
      callbacks.onComplete();
    });
  }

  function toggleSwitch(): void {
    switchClosed = !switchClosed;
    selectedPart = 'switch';
    inspected.add('switch');
    if (switchClosed) {
      observedClosed = true;
      callbacks.audio.playSfx('switch', 'Switch closed — circuit energized!');
      callbacks.audio.playSfx('hum');
      callbacks.onUnlockJournal([], [], ['disc_demo_switch']);
    } else {
      observedOpen = true;
      callbacks.audio.playSfx('switch', 'Switch opened — pathway broken');
    }
    syncUi();
  }

  function selectPart(p: DemoPart): void {
    selectedPart = p;
    inspected.add(p);
    callbacks.audio.playSfx('click');
    syncUi();
  }

  // Geometry constants in virtual 1120x540 space
  const LEFT_X = 220;
  const RIGHT_X = 900;
  const TOP_Y = 128;
  const BOT_Y = 418;
  const MID_X = 560;
  const MID_Y = 272;

  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    // Switch hit zone
    if (Math.hypot(pt.x - MID_X, pt.y - TOP_Y) < 92) {
      toggleSwitch();
      return;
    }
    // Battery hit zone
    if (Math.hypot(pt.x - LEFT_X, pt.y - MID_Y) < 88) {
      selectPart('battery');
      return;
    }
    // Bulb hit zone
    if (Math.hypot(pt.x - RIGHT_X, pt.y - MID_Y) < 88) {
      selectPart('bulb');
      return;
    }
    // Bottom wire hit zone
    if (pt.y > BOT_Y - 45 && pt.y < BOT_Y + 45 && pt.x > LEFT_X && pt.x < RIGHT_X) {
      selectPart('wires');
    }
  });

  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    callbacks.audio.playSfx('click');
    syncUi();
  });

  toggleBtn.addEventListener('click', toggleSwitch);

  footerEl.querySelectorAll<HTMLButtonElement>('[data-cpart]').forEach((btn) => {
    btn.addEventListener('click', () => selectPart(btn.dataset.cpart as DemoPart));
  });

  footerEl.querySelector('#cd-reset')?.addEventListener('click', () => {
    switchClosed = false;
    selectedPart = 'switch';
    callbacks.audio.playSfx('click');
    syncUi();
  });

  const onKeyDown = (e: KeyboardEvent) => {
    if (!bodyEl.isConnected) return;
    if (e.key === ' ' || e.key === 'Enter') {
      if (document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        toggleSwitch();
      }
    } else if (e.key.toLowerCase() === 'v') {
      scienceView = !scienceView;
      syncUi();
    }
  };
  const onResize = () => vp.resize();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize);

  let rafId = 0;
  let lastTs = performance.now();

  function frame(ts: number): void {
    if (!bodyEl.isConnected) {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      return;
    }
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    simTime += dt;
    const targetMeter = switchClosed ? 88 : 0;
    meterDisplay += (targetMeter - meterDisplay) * Math.min(1, dt * 8);

    const { ctx } = vp;
    vp.beginFrame();
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.25);

    // Subtle workbench board plate
    drawRoundRect(ctx, 110, 56, 900, 428, 18);
    ctx.fillStyle = 'rgba(8, 24, 42, 0.62)';
    ctx.fill();
    ctx.strokeStyle = switchClosed ? 'rgba(66, 232, 157, 0.5)' : 'rgba(56, 224, 245, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Copper wire loop segments
    const active = switchClosed;
    drawWireSegment(ctx, LEFT_X, MID_Y - 52, LEFT_X, TOP_Y, active, false, simTime, scienceView, 1);
    drawWireSegment(ctx, LEFT_X, TOP_Y, MID_X - 44, TOP_Y, active, false, simTime, scienceView, 1);
    drawWireSegment(ctx, MID_X + 44, TOP_Y, RIGHT_X, TOP_Y, active, false, simTime, scienceView, 1);
    drawWireSegment(ctx, RIGHT_X, TOP_Y, RIGHT_X, MID_Y - 20, active, false, simTime, scienceView, 1);
    drawWireSegment(ctx, RIGHT_X, MID_Y + 28, RIGHT_X, BOT_Y, active, false, simTime, scienceView, 1);
    drawWireSegment(ctx, RIGHT_X, BOT_Y, LEFT_X, BOT_Y, active, false, simTime, scienceView, 1);
    drawWireSegment(ctx, LEFT_X, BOT_Y, LEFT_X, MID_Y + 52, active, false, simTime, scienceView, 1);

    // Corner binding posts
    drawBindingPost(ctx, LEFT_X, TOP_Y, active);
    drawBindingPost(ctx, RIGHT_X, TOP_Y, active);
    drawBindingPost(ctx, RIGHT_X, BOT_Y, active);
    drawBindingPost(ctx, LEFT_X, BOT_Y, active);

    // Selection highlight ring
    const selPos =
      selectedPart === 'battery'
        ? { x: LEFT_X, y: MID_Y, r: 78 }
        : selectedPart === 'switch'
        ? { x: MID_X, y: TOP_Y, r: 72 }
        : selectedPart === 'bulb'
        ? { x: RIGHT_X, y: MID_Y, r: 76 }
        : { x: MID_X, y: BOT_Y, r: 58 };
    ctx.save();
    ctx.beginPath();
    ctx.arc(selPos.x, selPos.y, selPos.r + Math.sin(simTime * 4) * 3, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 183, 66, 0.72)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.restore();

    // Components
    drawBattery9V(ctx, LEFT_X, MID_Y, -Math.PI * 0.5, active, 9, scienceView);
    drawKnifeSwitch(ctx, MID_X, TOP_Y, switchClosed, 0, active, scienceView);
    drawLightBulb(ctx, RIGHT_X, MID_Y, active ? 1.05 : 0, simTime, scienceView, active ? 'BULB: ON' : 'BULB: OFF');

    // Center analog ammeter
    drawAnalogAmmeter(ctx, MID_X, MID_Y + 8, meterDisplay, 'CURRENT METER');

    // Clear diegetic labels
    ctx.font = '700 15px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = switchClosed ? '#42e89d' : '#ffd27d';
    ctx.fillText(
      switchClosed ? 'SWITCH CLOSED — CLICK TO OPEN' : 'CLICK KNIFE SWITCH TO CLOSE LOOP',
      MID_X,
      TOP_Y - 36
    );
    ctx.fillStyle = '#9ceeff';
    ctx.fillText('9V BATTERY', LEFT_X, MID_Y + 82);
    ctx.fillText('COPPER CONDUCTING WIRES', MID_X, BOT_Y + 34);

    vp.endFrame();
    rafId = requestAnimationFrame(frame);
  }

  syncUi();
  rafId = requestAnimationFrame(frame);
  void rafId;
}
