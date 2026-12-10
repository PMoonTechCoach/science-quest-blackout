import { AudioManager } from '../audio';
import { ConductivityRecord } from '../types';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  clamp,
  createWorkbenchViewport,
  drawMaterialSampleShape,
  drawRoundRect,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
} from '../ui/workbenchCanvas';
import { EXPERIMENT_MATERIALS, REPAIR_MATERIAL_OPTIONS, RepairMaterialOption } from './data';

export interface MaterialsApplyCallbacks {
  audio: AudioManager;
  conductivityResults: Record<string, ConductivityRecord>;
  onComplete: () => void;
}

interface TrayOption {
  opt: RepairMaterialOption;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
}

export function mountMaterialsApply(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  callbacks: MaterialsApplyCallbacks
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/materials_workbench.png');

  let coreId: string | null = null;
  let jacketId: string | null = null;
  let scienceView = false;
  let showEvidence = false;
  let testStatus: 'idle' | 'fail' | 'success' = 'idle';
  let feedbackText =
    'Drag ONE material into the Inner Core slot (carries electric current) and ONE material into the Outer Jacket slot (insulates safely), then test your repair!';
  let simTime = 0;

  const trayItems: TrayOption[] = REPAIR_MATERIAL_OPTIONS.map((opt, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const homeX = 240 + col * 320;
    const homeY = 398 + row * 82;
    return { opt, homeX, homeY, x: homeX, y: homeY };
  });

  let dragging: TrayOption | null = null;
  let dragOffX = 0;
  let dragOffY = 0;

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="ma-badge">APPLY • CABLE REPAIR</span>
          <span id="ma-obj">Drag a conductor into the Inner Core and a flexible insulator into the Outer Jacket!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn sq-btn-sm" id="ma-data-btn" type="button">📊 My Lab Data</button>
          <button class="sq-btn bw-sci-toggle" id="ma-sci" type="button" aria-pressed="false">🔬 Science View: OFF</button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="ma-stage">
        <canvas class="bw-canvas" id="ma-canvas" role="img" aria-label="Damaged power cable repair workbench"></canvas>
        <div class="bw-data-drawer" id="ma-drawer"></div>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait" id="ma-portrait">${portraitImgHtml('nova', 'NOVA')}</div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name" id="ma-speaker">NOVA • ENGINEERING SAFETY</div>
          <p class="bw-dialogue-msg" id="ma-msg"></p>
        </div>
        <div class="bw-dialogue-cta" id="ma-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
      <button class="sq-btn sq-btn-primary sq-btn-sm" id="ma-test" type="button">⚡ Install &amp; Test Repair</button>
      <button class="sq-btn sq-btn-sm" id="ma-clear" type="button">↻ Clear Slots</button>
    </div>
    <div style="display:flex; align-items:center; gap:10px;" id="ma-foot-right"></div>
  `;

  const stageWrap = bodyEl.querySelector('#ma-stage') as HTMLElement;
  const canvas = bodyEl.querySelector('#ma-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#ma-badge') as HTMLElement;
  const sciBtn = bodyEl.querySelector('#ma-sci') as HTMLButtonElement;
  const drawerEl = bodyEl.querySelector('#ma-drawer') as HTMLElement;
  const msgEl = bodyEl.querySelector('#ma-msg') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#ma-cta') as HTMLElement;
  const footRight = footerEl.querySelector('#ma-foot-right') as HTMLElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function evaluateRepair(): void {
    const core = REPAIR_MATERIAL_OPTIONS.find((o) => o.id === coreId);
    const jacket = REPAIR_MATERIAL_OPTIONS.find((o) => o.id === jacketId);
    if (!core || !jacket) {
      testStatus = 'fail';
      feedbackText = 'Place materials in BOTH the Inner Core and Outer Protective Jacket slots before testing!';
      callbacks.audio.playSfx('error');
      syncUi();
      return;
    }
    if (core.id === jacket.id) {
      testStatus = 'fail';
      feedbackText =
        'Using the same material for both jobs won’t work! A safe cable needs a CONDUCTOR inside and an INSULATOR outside.';
      callbacks.audio.playSfx('error');
      syncUi();
      return;
    }
    if (!core.conducts && jacket.conducts) {
      testStatus = 'fail';
      feedbackText =
        'Safety breaker tripped! You put an INSULATOR inside (blocking current) and a CONDUCTOR outside (shock hazard). Swap roles using your lab data!';
      callbacks.audio.playSfx('error');
      syncUi();
      return;
    }
    if (!core.conducts) {
      testStatus = 'fail';
      feedbackText = `No current flowed! ${core.name} is an insulator—its tightly bound electrons block current. Check your Data Table for a conductor!`;
      callbacks.audio.playSfx('error');
      syncUi();
      return;
    }
    if (jacket.conducts) {
      testStatus = 'fail';
      feedbackText = `Safety breaker tripped! ${jacket.name} conducts electricity, leaving live current exposed on the outside. Pick an insulator for the jacket!`;
      callbacks.audio.playSfx('error');
      syncUi();
      return;
    }
    if (!jacket.flexibleInsulator) {
      testStatus = 'fail';
      feedbackText = `Good thinking picking an insulator, but ${jacket.name} is too rigid/brittle to wrap a flexible cable! Choose a flexible insulator like Rubber or Plastic.`;
      callbacks.audio.playSfx('error');
      syncUi();
      return;
    }

    testStatus = 'success';
    feedbackText = `PERFECT ENGINEERING! ${core.name} carries current smoothly through mobile electrons, while the ${jacket.name} insulates the cable safely against shock!`;
    callbacks.audio.playSfx('hum', 'Power cable repaired safely!');
    syncUi();
  }

  function renderDrawer(): void {
    drawerEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <strong style="color:#ffd27d; font-size:15px;">Your Recorded Conductivity Data</strong>
        <button class="sq-btn sq-btn-sm" id="ma-close-d" type="button">✕</button>
      </div>
      <table style="width:100%; border-collapse:collapse; font-size:13px;">
        <thead>
          <tr style="border-bottom:1px solid rgba(56,224,245,0.3); color:#9ceeff; text-align:left;">
            <th style="padding:4px;">Material</th>
            <th style="padding:4px;">Bulb</th>
            <th style="padding:4px;">Class</th>
          </tr>
        </thead>
        <tbody>
          ${EXPERIMENT_MATERIALS.map((m) => {
            const r = callbacks.conductivityResults[m.id];
            return `
              <tr style="border-bottom:1px solid rgba(56,224,245,0.12);">
                <td style="padding:4px; font-weight:700;">${m.name}</td>
                <td style="padding:4px;">${r ? (r.bulbLit ? '💡 ON' : '○ OFF') : '—'}</td>
                <td style="padding:4px; color:${r?.classification === 'conductor' ? '#42e89d' : '#9ceeff'};">${
              r ? r.classification : '—'
            }</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
    drawerEl.querySelector('#ma-close-d')?.addEventListener('click', () => {
      showEvidence = false;
      drawerEl.classList.remove('visible');
    });
  }

  function syncUi(): void {
    badgeEl.textContent =
      testStatus === 'success'
        ? '✓ CABLE REPAIRED'
        : testStatus === 'fail'
        ? 'BREAKER TRIPPED'
        : 'APPLY • CABLE REPAIR';
    sciBtn.classList.toggle('active', scienceView);
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';
    msgEl.textContent = feedbackText;

    ctaEl.innerHTML =
      testStatus === 'success'
        ? `<button class="sq-btn sq-btn-success" id="ma-go-mys" type="button">Mystery Samples ▸</button>`
        : `<button class="sq-btn sq-btn-primary" id="ma-cta-test" type="button">⚡ Test Repair</button>`;
    ctaEl.querySelector('#ma-go-mys')?.addEventListener('click', () => {
      callbacks.audio.playSfx('click');
      callbacks.onComplete();
    });
    ctaEl.querySelector('#ma-cta-test')?.addEventListener('click', evaluateRepair);

    const core = REPAIR_MATERIAL_OPTIONS.find((o) => o.id === coreId);
    const jacket = REPAIR_MATERIAL_OPTIONS.find((o) => o.id === jacketId);
    footRight.innerHTML = `
      <span style="font-size:13px; color:#9ceeff; font-weight:700;">
        Core: ${core ? core.name : 'Empty'} • Jacket: ${jacket ? jacket.name : 'Empty'}
      </span>
      <button class="sq-btn sq-btn-success sq-btn-sm" id="ma-done" type="button" ${
        testStatus === 'success' ? '' : 'disabled'
      }>Continue ▸</button>
    `;
    footRight.querySelector('#ma-done')?.addEventListener('click', () => {
      callbacks.audio.playSfx('click');
      callbacks.onComplete();
    });
    renderDrawer();
  }

  bodyEl.querySelector('#ma-data-btn')?.addEventListener('click', () => {
    showEvidence = !showEvidence;
    drawerEl.classList.toggle('visible', showEvidence);
    callbacks.audio.playSfx('click');
  });
  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    callbacks.audio.playSfx('click');
    syncUi();
  });
  footerEl.querySelector('#ma-test')?.addEventListener('click', evaluateRepair);
  footerEl.querySelector('#ma-clear')?.addEventListener('click', () => {
    coreId = null;
    jacketId = null;
    testStatus = 'idle';
    feedbackText = 'Slots cleared. Drag materials into the Inner Core and Outer Jacket slots!';
    callbacks.audio.playSfx('click');
    syncUi();
  });

  // Dragging & tap-to-assign (tap cycles Core -> Jacket)
  let downX = 0;
  let downY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    downX = pt.x;
    downY = pt.y;
    for (const item of trayItems) {
      if (Math.abs(pt.x - item.x) < 120 && Math.abs(pt.y - item.y) < 32) {
        dragging = item;
        dragOffX = item.x - pt.x;
        dragOffY = item.y - pt.y;
        canvas.classList.add('dragging');
        callbacks.audio.playSfx('click');
        return;
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    dragging.x = clamp(pt.x + dragOffX, 90, WB_VW - 90);
    dragging.y = clamp(pt.y + dragOffY, 60, WB_VH - 45);
  });

  const endDrag = (e: PointerEvent) => {
    if (!dragging) return;
    const item = dragging;
    dragging = null;
    canvas.classList.remove('dragging');
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    const wasTap = Math.hypot(pt.x - downX, pt.y - downY) < 12;

    if (wasTap) {
      if (!coreId) coreId = item.opt.id;
      else if (!jacketId) jacketId = item.opt.id;
      else coreId = item.opt.id;
      testStatus = 'idle';
      callbacks.audio.playSfx('wire', `Assigned ${item.opt.name}`);
    } else if (pt.x > 210 && pt.x < 910 && pt.y > 70 && pt.y < 290) {
      // Inner core center band: y in [150, 215], Outer jacket upper/lower band
      if (Math.abs(pt.y - 184) < 36) {
        coreId = item.opt.id;
        callbacks.audio.playSfx('wire', `${item.opt.name} installed in Inner Core`);
      } else {
        jacketId = item.opt.id;
        callbacks.audio.playSfx('wire', `${item.opt.name} installed as Outer Jacket`);
      }
      testStatus = 'idle';
    }
    item.x = item.homeX;
    item.y = item.homeY;
    syncUi();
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
    drawWorkbenchBackdrop(ctx, bgImg, WB_VW, WB_VH, 0.28);

    const core = REPAIR_MATERIAL_OPTIONS.find((o) => o.id === coreId);
    const jacket = REPAIR_MATERIAL_OPTIONS.find((o) => o.id === jacketId);

    // Power Source & Lab Panel Terminals
    drawRoundRect(ctx, 74, 114, 150, 140, 14);
    ctx.fillStyle = '#102c4a';
    ctx.fill();
    ctx.strokeStyle = '#38e0f5';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#38e0f5';
    ctx.textAlign = 'center';
    ctx.fillText('POWER', 149, 174);
    ctx.fillStyle = '#eef7ff';
    ctx.fillText('SOURCE', 149, 200);

    drawRoundRect(ctx, 896, 114, 150, 140, 14);
    ctx.fillStyle = '#102c4a';
    ctx.fill();
    ctx.strokeStyle = testStatus === 'success' ? '#42e89d' : testStatus === 'fail' ? '#ff6b7a' : '#ffb742';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = testStatus === 'success' ? '#42e89d' : '#ffd27d';
    ctx.fillText('LAB PANEL', 971, 174);
    ctx.fillStyle = '#eef7ff';
    ctx.fillText(testStatus === 'success' ? 'ONLINE' : 'OFFLINE', 971, 200);

    // Outer Protective Jacket Drop Zone
    drawRoundRect(ctx, 266, 98, 588, 172, 34);
    ctx.fillStyle = jacket ? jacket.color : 'rgba(18, 46, 74, 0.62)';
    ctx.fill();
    ctx.strokeStyle = jacket ? jacket.stroke : '#ffb742';
    ctx.lineWidth = 3.5;
    if (!jacket) ctx.setLineDash([10, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '700 15px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`OUTER PROTECTIVE JACKET: ${jacket ? jacket.name.toUpperCase() : 'DROP INSULATOR HERE'}`, 560, 126);

    // Inner Core Drop Zone
    drawRoundRect(ctx, 224, 156, 672, 56, 10);
    ctx.fillStyle = core ? core.color : 'rgba(8, 22, 38, 0.9)';
    ctx.fill();
    ctx.strokeStyle = core ? core.stroke : '#38e0f5';
    ctx.lineWidth = 3;
    if (!core) ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    if (testStatus === 'success') {
      const sp = 34;
      const off = (simTime * 80) % sp;
      for (let x = 244 + off; x < 878; x += sp) {
        ctx.beginPath();
        ctx.arc(x, 184, scienceView ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = scienceView ? '#38e0f5' : '#fff0b8';
        ctx.fill();
      }
    }

    ctx.font = '700 15px "Chakra Petch", sans-serif';
    ctx.fillStyle = core ? '#071525' : '#9ceeff';
    ctx.fillText(`INNER CORE: ${core ? core.name.toUpperCase() : 'DROP CONDUCTOR HERE'}`, 560, 189);

    // Lower Parts Tray
    drawRoundRect(ctx, 84, 340, 952, 182, 16);
    ctx.fillStyle = 'rgba(7, 20, 35, 0.84)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 224, 245, 0.34)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'left';
    ctx.fillText('LAB MATERIALS — DRAG TO INNER CORE OR OUTER JACKET (OR CLICK TO ASSIGN)', 108, 362);

    const ordered = trayItems.filter((i) => i !== dragging);
    if (dragging) ordered.push(dragging);
    for (const item of ordered) {
      if (item !== dragging) {
        drawRoundRect(ctx, item.homeX - 130, item.homeY - 26, 260, 64, 10);
        ctx.fillStyle = 'rgba(13, 35, 58, 0.58)';
        ctx.fill();
        ctx.strokeStyle =
          coreId === item.opt.id || jacketId === item.opt.id
            ? '#ffb742'
            : 'rgba(56, 224, 245, 0.25)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      drawMaterialSampleShape(
        ctx,
        item.opt.id,
        item.opt.color,
        item.opt.stroke,
        item.x,
        item.y - 2,
        152,
        28,
        false,
        simTime,
        false
      );
      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#eef7ff';
      ctx.textAlign = 'center';
      ctx.fillText(item.opt.name, item.x, item.y + 28);
    }

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  syncUi();
  requestAnimationFrame(frame);
}
