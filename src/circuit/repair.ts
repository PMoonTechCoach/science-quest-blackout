import { AudioManager } from '../audio';
import { portraitImgHtml } from '../ui/portraits';
import {
  WB_VH,
  WB_VW,
  createWorkbenchViewport,
  drawAnalogAmmeter,
  drawWorkbenchBackdrop,
  getWorkbenchImage,
} from '../ui/workbenchCanvas';
import { CircuitBoard, CircuitEdge, CircuitEvaluation, evaluateCircuit } from './solver';
import {
  buildGridEdges,
  buildGridNodes,
  drawBoardOnCanvas,
  findNearestEdge,
  findNearestNode,
} from './workbench';
import { QuestionOrderCache } from '../utils/shuffle';

export interface RepairCallbacks {
  audio: AudioManager;
  onRepairedAndExplained: () => void;
}

function createLabLightingBoard(): CircuitBoard {
  const nodes = buildGridNodes();
  const edges = buildGridEdges(nodes);
  const setEdge = (id: string, patch: Partial<CircuitEdge>) => {
    const e = edges.find((x) => x.id === id);
    if (e) Object.assign(e, patch);
  };

  setEdge('A1-B1', { kind: 'battery', locked: true });
  setEdge('A1-A2', { kind: 'switch', locked: true, switchClosed: false });
  setEdge('B1-C1', { kind: 'wire' });
  setEdge('C1-D1', { kind: 'wire' });
  setEdge('D1-D2', { kind: 'wire' });
  setEdge('D2-D3', { kind: 'damaged', locked: false });
  setEdge('C3-D3', { kind: 'bulb', locked: true });
  setEdge('A2-A3', { kind: 'wire' });
  setEdge('A3-B3', { kind: 'wire' });

  return { nodes, edges, requireSwitchInLoop: true };
}

export function mountLabRepairChallenge(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  callbacks: RepairCallbacks
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/circuit_workbench.png');
  const orderCache = new QuestionOrderCache();

  let step: 'predict' | 'repair' | 'explain' = 'predict';
  let board: CircuitBoard = createLabLightingBoard();
  let liveEval: CircuitEvaluation = evaluateCircuit(board);
  let activeTool: 'wire' | 'erase' = 'wire';
  let scienceView = false;
  let explainPassed = false;
  let hoverEdgeId: string | null = null;
  let dragStartNodeId: string | null = null;
  let dragCursor: { x: number; y: number } | null = null;
  let simTime = 0;

  let speaker: 'chen' | 'nova' = 'chen';
  let dialogueMsg =
    'Inspect the Main Lab Lighting Panel above. Before touching the wires, predict WHY the overhead light bulb is currently OFF!';

  const predictChoices = [
    {
      id: 'a',
      text: 'The battery is dead, so no wires can carry current.',
      correct: false,
      feedback:
        'Look closely at the panel: the 9V power source is online, but trace the loop! Do you see a damaged segment, a missing return wire, and an open switch?',
    },
    {
      id: 'b',
      text: 'The circuit is OPEN due to a damaged cable segment, a missing return wire, and an open master switch.',
      correct: true,
      feedback:
        'Spot-on scientific prediction! All three breaks prevent a complete conducting pathway. Now repair the frayed FAULT! cable, bridge the bottom gap, and close the Master Switch!',
    },
    {
      id: 'c',
      text: 'The light bulb only needs one wire connected to turn on.',
      correct: false,
      feedback:
        'Remember what we proved on the workbench: current requires a COMPLETE loop connected to both terminals of the voltage source.',
    },
  ];

  const explainChoices = [
    {
      id: 'x',
      text: 'Replacing the damaged cable, bridging the return gap, and closing the switch formed an unbroken conducting loop so electrical energy transformed into light and thermal energy.',
      correct: true,
      feedback:
        'Exact scientific reasoning! You mastered SOL PS.9c—activate main laboratory power now!',
    },
    {
      id: 'y',
      text: 'The master switch created brand-new electricity on its own when we closed it.',
      correct: false,
      feedback:
        'Not quite! The battery supplies electrical energy; the switch only opens or closes the conducting pathway.',
    },
    {
      id: 'z',
      text: 'An open circuit pushes more electrical energy than a closed circuit.',
      correct: false,
      feedback:
        'Check your Science Journal! An OPEN circuit has a gap that stops current; only a CLOSED circuit lets current flow.',
    },
  ];

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="rp-badge">1. PREDICT</span>
          <span id="rp-obj">Inspect the Main Lab Lighting Panel and predict why the light is OFF.</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn bw-sci-toggle" id="rp-sci-toggle" type="button" aria-pressed="false">
            🔬 Science View: OFF
          </button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="rp-stage">
        <canvas class="bw-canvas" id="rp-canvas" role="img" aria-label="Main Laboratory Lighting Panel repair workbench"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait speaker-chen" id="rp-portrait">
          ${portraitImgHtml('chen', 'Dr. Maya Chen')}
        </div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name speaker-chen" id="rp-speaker">Dr. Maya Chen</div>
          <p class="bw-dialogue-msg" id="rp-msg"></p>
          <div class="bw-choices-row" id="rp-choices"></div>
        </div>
        <div class="bw-dialogue-cta" id="rp-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;" id="rp-tools"></div>
    <div style="display:flex; align-items:center; gap:10px;" id="rp-right"></div>
  `;

  const stageWrap = bodyEl.querySelector('#rp-stage') as HTMLElement;
  const canvas = bodyEl.querySelector('#rp-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#rp-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#rp-obj') as HTMLElement;
  const sciBtn = bodyEl.querySelector('#rp-sci-toggle') as HTMLButtonElement;
  const portraitEl = bodyEl.querySelector('#rp-portrait') as HTMLElement;
  const speakerEl = bodyEl.querySelector('#rp-speaker') as HTMLElement;
  const msgEl = bodyEl.querySelector('#rp-msg') as HTMLElement;
  const choicesEl = bodyEl.querySelector('#rp-choices') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#rp-cta') as HTMLElement;
  const toolsEl = footerEl.querySelector('#rp-tools') as HTMLElement;
  const rightEl = footerEl.querySelector('#rp-right') as HTMLElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function syncUi(): void {
    const isChen = speaker === 'chen';
    portraitEl.className = `bw-portrait ${isChen ? 'speaker-chen' : ''}`;
    portraitEl.innerHTML = portraitImgHtml(speaker, isChen ? 'Dr. Maya Chen' : 'NOVA');
    speakerEl.className = `bw-speaker-name ${isChen ? 'speaker-chen' : ''}`;
    speakerEl.textContent = isChen ? 'Dr. Maya Chen' : 'NOVA';
    msgEl.textContent = dialogueMsg;

    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';

    choicesEl.innerHTML = '';
    ctaEl.innerHTML = '';

    if (step === 'predict') {
      badgeEl.textContent = '1. PREDICT';
      objEl.textContent = 'Inspect the panel above and choose your scientific prediction below.';
      const shuffledPredict = orderCache.getOrder('repair_predict', predictChoices, (c) => c.correct);
      choicesEl.innerHTML = shuffledPredict
        .map((c) => `<button class="bw-choice-btn" data-rp="${c.id}" type="button">${c.text}</button>`)
        .join('');
      choicesEl.querySelectorAll<HTMLButtonElement>('[data-rp]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const chosen = predictChoices.find((c) => c.id === btn.dataset.rp)!;
          speaker = chosen.correct ? 'chen' : 'nova';
          dialogueMsg = chosen.feedback;
          if (chosen.correct) {
            step = 'repair';
            callbacks.audio.playSfx('hum', 'Prediction verified — repair tools unlocked');
          } else {
            callbacks.audio.playSfx('error');
          }
          syncUi();
        });
      });
    } else if (step === 'repair') {
      badgeEl.textContent = '2. REPAIR & TEST';
      objEl.textContent =
        'Replace the frayed FAULT! segment, add the missing return wire (B3–C3), and close the Master Switch!';
      ctaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="rp-test-btn" type="button">⚡ Test Lighting Circuit</button>`;
      ctaEl.querySelector('#rp-test-btn')?.addEventListener('click', () => {
        liveEval = evaluateCircuit(board);
        if (liveEval.validSuccess) {
          step = 'explain';
          speaker = 'chen';
          dialogueMsg =
            'The Main Lighting Panel is energized! Now explain WHY your repair restored the light.';
          callbacks.audio.playSfx('hum', 'Main lighting circuit energized!');
        } else {
          speaker = 'nova';
          dialogueMsg = `${liveEval.statusLabel}: ${liveEval.novaHint}`;
          callbacks.audio.playSfx('error', liveEval.statusLabel);
        }
        syncUi();
      });
    } else {
      badgeEl.textContent = explainPassed ? '✓ RESTORED' : '3. EXPLAIN';
      objEl.textContent = explainPassed
        ? 'Main Lab Lighting Circuit verified! Ready to activate full laboratory power.'
        : 'Explain the scientific reason the overhead light bulb is now illuminated.';
      if (!explainPassed) {
        const shuffledExplain = orderCache.getOrder('repair_explain', explainChoices, (c) => c.correct);
        choicesEl.innerHTML = shuffledExplain
          .map((c) => `<button class="bw-choice-btn" data-re="${c.id}" type="button">${c.text}</button>`)
          .join('');
        choicesEl.querySelectorAll<HTMLButtonElement>('[data-re]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const chosen = explainChoices.find((c) => c.id === btn.dataset.re)!;
            speaker = chosen.correct ? 'chen' : 'nova';
            dialogueMsg = chosen.feedback;
            if (chosen.correct) {
              explainPassed = true;
              callbacks.audio.playSfx('hum', 'Scientific explanation confirmed!');
            } else {
              callbacks.audio.playSfx('error');
            }
            syncUi();
          });
        });
      } else {
        ctaEl.innerHTML = `<button class="sq-btn sq-btn-success" id="rp-power-on" type="button">⚡ Activate Lab Power! ▸</button>`;
        ctaEl.querySelector('#rp-power-on')?.addEventListener('click', () => {
          callbacks.onRepairedAndExplained();
        });
      }
    }

    toolsEl.innerHTML =
      step === 'repair'
        ? `
      <button class="tool-btn ${activeTool === 'wire' ? 'active' : ''}" data-rt="wire" type="button">━ Install / Replace Wire</button>
      <button class="tool-btn ${activeTool === 'erase' ? 'active' : ''}" data-rt="erase" type="button">✕ Remove Wire</button>
      <button class="sq-btn sq-btn-sm" id="rp-reset" type="button">↻ Reset Panel</button>
    `
        : `<span style="font-size:13px; color:#9ebbd4;">SOL PS.1 &amp; PS.9c • Main Lighting Panel</span>`;

    toolsEl.querySelectorAll<HTMLButtonElement>('[data-rt]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTool = b.dataset.rt as 'wire' | 'erase';
        callbacks.audio.playSfx('click');
        syncUi();
      });
    });
    toolsEl.querySelector('#rp-reset')?.addEventListener('click', () => {
      board = createLabLightingBoard();
      liveEval = evaluateCircuit(board);
      callbacks.audio.playSfx('click');
      syncUi();
    });

    rightEl.innerHTML = `
      <span style="font-size:14px; color:${liveEval.validSuccess ? '#42e89d' : '#ffd27d'}; font-weight:700;">
        ${liveEval.validSuccess ? '● PANEL ENERGIZED' : '○ PANEL OFFLINE'}
      </span>
    `;
  }

  function handleEdge(edge: CircuitEdge): void {
    if (step !== 'repair') return;
    if (edge.kind === 'switch') {
      edge.switchClosed = !edge.switchClosed;
      callbacks.audio.playSfx('switch', edge.switchClosed ? 'Master switch closed' : 'Master switch opened');
    } else if (!edge.locked) {
      if (activeTool === 'erase') {
        edge.kind = 'empty';
        callbacks.audio.playSfx('click', 'Wire removed');
      } else if (edge.kind === 'damaged' || edge.kind === 'empty') {
        edge.kind = 'wire';
        callbacks.audio.playSfx('wire', 'Copper wire installed');
      } else if (edge.kind === 'wire') {
        edge.kind = 'empty';
        callbacks.audio.playSfx('click', 'Wire removed');
      }
    }
    liveEval = evaluateCircuit(board);
    if (liveEval.validSuccess) {
      step = 'explain';
      speaker = 'chen';
      dialogueMsg =
        'Awesome! The overhead lighting circuit is energized! Now select the scientific explanation for WHY your repair worked.';
      callbacks.audio.playSfx('hum', 'Main lighting circuit energized!');
    }
    syncUi();
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (step !== 'repair') return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    const node = findNearestNode(board, pt.x, pt.y, 26);
    if (node && activeTool === 'wire') {
      dragStartNodeId = node.id;
      dragCursor = pt;
      canvas.classList.add('dragging');
      return;
    }
    const edge = findNearestEdge(board, pt.x, pt.y, 44);
    if (edge) handleEdge(edge);
  });

  canvas.addEventListener('pointermove', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (dragStartNodeId) {
      dragCursor = pt;
      return;
    }
    if (step === 'repair') {
      const edge = findNearestEdge(board, pt.x, pt.y, 44);
      hoverEdgeId = edge ? edge.id : null;
    }
  });

  const finishDrag = (e: PointerEvent) => {
    if (!dragStartNodeId) return;
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    const endNode = findNearestNode(board, pt.x, pt.y, 38);
    if (endNode && endNode.id !== dragStartNodeId) {
      const edge = board.edges.find(
        (ed) =>
          (ed.a === dragStartNodeId && ed.b === endNode.id) ||
          (ed.b === dragStartNodeId && ed.a === endNode.id)
      );
      if (edge && !edge.locked && edge.kind !== 'switch') {
        edge.kind = 'wire';
        callbacks.audio.playSfx('wire', 'Conducting wire installed!');
        liveEval = evaluateCircuit(board);
        if (liveEval.validSuccess) {
          step = 'explain';
          speaker = 'chen';
          dialogueMsg =
            'The overhead lighting circuit is energized! Now explain WHY your repair restored the light.';
          callbacks.audio.playSfx('hum');
        }
        syncUi();
      }
    }
    dragStartNodeId = null;
    dragCursor = null;
    canvas.classList.remove('dragging');
  };

  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);

  sciBtn.addEventListener('click', () => {
    scienceView = !scienceView;
    callbacks.audio.playSfx('click');
    syncUi();
  });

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
    drawBoardOnCanvas(ctx, board, liveEval, simTime, scienceView, hoverEdgeId, dragStartNodeId, dragCursor);
    drawAnalogAmmeter(ctx, 1038, 118, Math.min(100, liveEval.currentAmps * 55), 'PANEL AMP');
    vp.endFrame();
    requestAnimationFrame(frame);
  }

  syncUi();
  requestAnimationFrame(frame);
}
