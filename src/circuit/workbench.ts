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
import {
  CircuitBoard,
  CircuitEdge,
  CircuitEvaluation,
  CircuitNode,
  evaluateCircuit,
} from './solver';

export interface WorkbenchCallbacks {
  audio: AudioManager;
  startAtIndependent?: boolean;
  onGuidedDone: () => void;
  onAllComplete: () => void;
}

type ToolKind = 'wire' | 'switch' | 'bulb' | 'erase';
type StageKind = 'guided' | 'independent' | 'explore';

export function buildGridNodes(): CircuitNode[] {
  const cols = [180, 420, 660, 900];
  const rows = [110, 265, 420];
  const colNames = ['A', 'B', 'C', 'D'];
  const nodes: CircuitNode[] = [];
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < cols.length; c++) {
      nodes.push({
        id: `${colNames[c]}${r + 1}`,
        col: c,
        row: r,
        x: cols[c],
        y: rows[r],
      });
    }
  }
  return nodes;
}

export function buildGridEdges(nodes: CircuitNode[]): CircuitEdge[] {
  const byCoord = new Map<string, CircuitNode>();
  nodes.forEach((n) => byCoord.set(`${n.col},${n.row}`, n));
  const edges: CircuitEdge[] = [];

  for (const n of nodes) {
    const right = byCoord.get(`${n.col + 1},${n.row}`);
    if (right) {
      edges.push({ id: `${n.id}-${right.id}`, a: n.id, b: right.id, kind: 'empty' });
    }
    const down = byCoord.get(`${n.col},${n.row + 1}`);
    if (down) {
      edges.push({ id: `${n.id}-${down.id}`, a: n.id, b: down.id, kind: 'empty' });
    }
  }
  return edges;
}

function createGuidedBoard(): CircuitBoard {
  const nodes = buildGridNodes();
  const edges = buildGridEdges(nodes);
  const setEdge = (id: string, patch: Partial<CircuitEdge>) => {
    const e = edges.find((x) => x.id === id);
    if (e) Object.assign(e, patch);
  };
  setEdge('A1-A2', { kind: 'battery', locked: true });
  setEdge('A1-B1', { kind: 'switch', locked: true, switchClosed: false });
  setEdge('C1-C2', { kind: 'bulb', locked: true });
  return { nodes, edges, requireSwitchInLoop: true };
}

function createIndependentBoard(): CircuitBoard {
  const nodes = buildGridNodes();
  const edges = buildGridEdges(nodes);
  const setEdge = (id: string, patch: Partial<CircuitEdge>) => {
    const e = edges.find((x) => x.id === id);
    if (e) Object.assign(e, patch);
  };
  setEdge('B3-C3', { kind: 'battery', locked: true });
  return { nodes, edges, requireSwitchInLoop: true };
}

function createSeriesPreset(): CircuitBoard {
  const nodes = buildGridNodes();
  const edges = buildGridEdges(nodes);
  const set = (id: string, patch: Partial<CircuitEdge>) => {
    const e = edges.find((x) => x.id === id);
    if (e) Object.assign(e, patch);
  };
  set('A1-A2', { kind: 'battery', locked: true });
  set('A1-B1', { kind: 'switch', switchClosed: true });
  set('B1-C1', { kind: 'bulb' });
  set('C1-D1', { kind: 'wire' });
  set('D1-D2', { kind: 'bulb' });
  set('D2-C2', { kind: 'wire' });
  set('C2-B2', { kind: 'wire' });
  set('B2-A2', { kind: 'wire' });
  return { nodes, edges, requireSwitchInLoop: false };
}

function createParallelPreset(): CircuitBoard {
  const nodes = buildGridNodes();
  const edges = buildGridEdges(nodes);
  const set = (id: string, patch: Partial<CircuitEdge>) => {
    const e = edges.find((x) => x.id === id);
    if (e) Object.assign(e, patch);
  };
  set('A1-A2', { kind: 'battery', locked: true });
  set('A1-B1', { kind: 'wire' });
  set('B1-C1', { kind: 'wire' });
  set('C1-D1', { kind: 'wire' });
  // Branch 1
  set('B1-B2', { kind: 'bulb' });
  // Branch 2 with its own switch!
  set('D1-D2', { kind: 'switch', switchClosed: true });
  set('D2-D3', { kind: 'bulb' });
  set('D3-C3', { kind: 'wire' });
  set('C3-B3', { kind: 'wire' });
  set('B3-B2', { kind: 'wire' });
  set('B2-A2', { kind: 'wire' });
  return { nodes, edges, requireSwitchInLoop: false };
}

export function drawBoardOnCanvas(
  ctx: CanvasRenderingContext2D,
  board: CircuitBoard,
  evalResult: CircuitEvaluation | null,
  simTime: number,
  scienceView: boolean,
  hoverEdgeId: string | null,
  dragStartNodeId: string | null,
  dragCursor: { x: number; y: number } | null
): void {
  const nodeMap = new Map(board.nodes.map((n) => [n.id, n]));
  const activeSet = evalResult?.activeEdgeIds ?? new Set<string>();
  const litBulbs = evalResult?.litBulbEdgeIds ?? new Set<string>();

  // Board mat
  drawRoundRect(ctx, 118, 56, 844, 418, 16);
  ctx.fillStyle = 'rgba(7, 22, 38, 0.72)';
  ctx.fill();
  ctx.strokeStyle = evalResult?.validSuccess
    ? 'rgba(66, 232, 157, 0.55)'
    : evalResult?.fault === 'short_circuit'
    ? 'rgba(255, 107, 122, 0.65)'
    : 'rgba(56, 224, 245, 0.34)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Draw empty slots first, then placed components
  for (const e of board.edges) {
    const a = nodeMap.get(e.a)!;
    const b = nodeMap.get(e.b)!;
    const isHover = e.id === hoverEdgeId;
    if (e.kind === 'empty') {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = isHover ? 'rgba(255, 183, 66, 0.75)' : 'rgba(130, 185, 225, 0.24)';
      ctx.lineWidth = isHover ? 8 : 5;
      ctx.setLineDash([10, 10]);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }
  }

  for (const e of board.edges) {
    if (e.kind === 'empty') continue;
    const a = nodeMap.get(e.a)!;
    const b = nodeMap.get(e.b)!;
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const active = activeSet.has(e.id);
    const currentStr = evalResult ? Math.max(0.5, evalResult.currentAmps) : 1;

    if (e.kind === 'wire' || e.kind === 'damaged') {
      drawWireSegment(ctx, a.x, a.y, b.x, b.y, active, e.kind === 'damaged', simTime, scienceView, currentStr);
    } else if (e.kind === 'battery') {
      drawWireSegment(ctx, a.x, a.y, b.x, b.y, active, false, simTime, scienceView, currentStr);
      drawBattery9V(ctx, mx, my, angle, active, 9, scienceView);
    } else if (e.kind === 'switch') {
      drawWireSegment(ctx, a.x, a.y, b.x, b.y, active, false, simTime, scienceView, currentStr);
      drawKnifeSwitch(ctx, mx, my, Boolean(e.switchClosed), angle, active, scienceView);
    } else if (e.kind === 'bulb') {
      drawWireSegment(ctx, a.x, a.y, b.x, b.y, active, false, simTime, scienceView, currentStr);
      const bright = litBulbs.has(e.id) ? evalResult?.bulbBrightness[e.id] ?? 1 : 0;
      drawLightBulb(ctx, mx, my - 4, bright, simTime, scienceView);
    }

    if (e.id === hoverEdgeId) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(mx, my, 36, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 183, 66, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Live wire preview when dragging from one binding post to another
  if (dragStartNodeId && dragCursor) {
    const startNode = nodeMap.get(dragStartNodeId);
    if (startNode) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(startNode.x, startNode.y);
      ctx.lineTo(dragCursor.x, dragCursor.y);
      ctx.strokeStyle = '#ffb742';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Binding posts on top
  for (const n of board.nodes) {
    const isActive = board.edges.some((e) => (e.a === n.id || e.b === n.id) && activeSet.has(e.id));
    const isHighlight = dragStartNodeId === n.id;
    drawBindingPost(ctx, n.x, n.y, isActive, isHighlight, n.id);
  }
}

export function findNearestEdge(
  board: CircuitBoard,
  vx: number,
  vy: number,
  maxDist = 38
): CircuitEdge | null {
  const nodeMap = new Map(board.nodes.map((n) => [n.id, n]));
  let best: CircuitEdge | null = null;
  let bestD = maxDist;
  for (const e of board.edges) {
    const a = nodeMap.get(e.a)!;
    const b = nodeMap.get(e.b)!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy || 1;
    const t = Math.max(0.08, Math.min(0.92, ((vx - a.x) * dx + (vy - a.y) * dy) / lenSq));
    const px = a.x + t * dx;
    const py = a.y + t * dy;
    const d = Math.hypot(vx - px, vy - py);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

export function findNearestNode(
  board: CircuitBoard,
  vx: number,
  vy: number,
  maxDist = 28
): CircuitNode | null {
  let best: CircuitNode | null = null;
  let bestD = maxDist;
  for (const n of board.nodes) {
    const d = Math.hypot(vx - n.x, vy - n.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

export function mountCircuitWorkbench(
  bodyEl: HTMLElement,
  footerEl: HTMLElement,
  callbacks: WorkbenchCallbacks
): void {
  const bgImg = getWorkbenchImage('assets/backgrounds/circuit_workbench.png');

  let stage: StageKind = callbacks.startAtIndependent ? 'independent' : 'guided';
  let board: CircuitBoard =
    stage === 'guided' ? createGuidedBoard() : createIndependentBoard();
  let activeTool: ToolKind = 'wire';
  let scienceView = false;
  let liveEval: CircuitEvaluation = evaluateCircuit(board);
  let guidedCleared = Boolean(callbacks.startAtIndependent);
  let independentCleared = false;
  let hoverEdgeId: string | null = null;
  let dragStartNodeId: string | null = null;
  let dragCursor: { x: number; y: number } | null = null;
  let simTime = 0;

  bodyEl.innerHTML = `
    <div class="bw-root">
      <div class="bw-topbar">
        <div class="bw-objective">
          <span class="bw-step-badge" id="wb-badge">PART 1A • GUIDED</span>
          <span id="wb-obj">Connect copper wires between brass posts to form a closed loop, then close the switch!</span>
        </div>
        <div class="bw-top-actions">
          <button class="sq-btn bw-sci-toggle" id="wb-sci-toggle" type="button" aria-pressed="false">
            🔬 Science View: OFF
          </button>
        </div>
      </div>

      <div class="bw-stage-wrap" id="wb-stage">
        <canvas class="bw-canvas" id="wb-canvas" role="img" aria-label="Interactive circuit building workbench"></canvas>
      </div>

      <div class="bw-dialogue-dock" aria-live="polite">
        <div class="bw-portrait" id="wb-portrait">
          ${portraitImgHtml('nova', 'NOVA')}
        </div>
        <div class="bw-dialogue-content">
          <div class="bw-speaker-name" id="wb-speaker">NOVA • CIRCUIT DIAGNOSTICS</div>
          <p class="bw-dialogue-msg" id="wb-msg"></p>
        </div>
        <div class="bw-dialogue-cta" id="wb-cta"></div>
      </div>
    </div>
  `;

  footerEl.innerHTML = `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;" id="wb-tools"></div>
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;" id="wb-right"></div>
  `;

  const stageWrap = bodyEl.querySelector('#wb-stage') as HTMLElement;
  const canvas = bodyEl.querySelector('#wb-canvas') as HTMLCanvasElement;
  const badgeEl = bodyEl.querySelector('#wb-badge') as HTMLElement;
  const objEl = bodyEl.querySelector('#wb-obj') as HTMLElement;
  const sciBtn = bodyEl.querySelector('#wb-sci-toggle') as HTMLButtonElement;
  const msgEl = bodyEl.querySelector('#wb-msg') as HTMLElement;
  const ctaEl = bodyEl.querySelector('#wb-cta') as HTMLElement;
  const toolsEl = footerEl.querySelector('#wb-tools') as HTMLElement;
  const rightEl = footerEl.querySelector('#wb-right') as HTMLElement;

  const vp = createWorkbenchViewport(stageWrap, canvas, WB_VW, WB_VH);

  function evaluateNow(playSound = false): void {
    liveEval = evaluateCircuit(board);
    if (liveEval.validSuccess) {
      if (playSound) callbacks.audio.playSfx('hum', 'Closed circuit — bulb illuminated!');
      if (stage === 'guided' && !guidedCleared) {
        guidedCleared = true;
        callbacks.onGuidedDone();
      } else if (stage === 'independent' && !independentCleared) {
        independentCleared = true;
      }
    } else if (playSound && liveEval.fault === 'short_circuit') {
      callbacks.audio.playSfx('error', 'Short circuit detected!');
    }
    syncUi();
  }

  function applyToolOnEdge(edge: CircuitEdge): void {
    if (edge.kind === 'switch') {
      if (activeTool === 'erase' && !edge.locked) {
        edge.kind = 'empty';
        edge.switchClosed = false;
        callbacks.audio.playSfx('click', 'Switch removed');
      } else {
        edge.switchClosed = !edge.switchClosed;
        callbacks.audio.playSfx('switch', edge.switchClosed ? 'Switch closed' : 'Switch opened');
      }
      evaluateNow(true);
      return;
    }

    if (edge.locked) {
      callbacks.audio.playSfx('blip');
      return;
    }

    if (activeTool === 'erase') {
      edge.kind = 'empty';
      edge.switchClosed = false;
      callbacks.audio.playSfx('click', 'Component removed');
    } else if (activeTool === 'wire') {
      edge.kind = edge.kind === 'wire' ? 'empty' : 'wire';
      callbacks.audio.playSfx('wire', edge.kind === 'wire' ? 'Copper wire connected' : 'Wire removed');
    } else if (activeTool === 'switch') {
      edge.kind = 'switch';
      edge.switchClosed = false;
      callbacks.audio.playSfx('wire', 'Knife switch placed (click to close)');
    } else if (activeTool === 'bulb') {
      edge.kind = 'bulb';
      callbacks.audio.playSfx('wire', 'Light bulb mounted');
    }
    evaluateNow(true);
  }

  function syncUi(): void {
    const isGuided = stage === 'guided';
    const isExplore = stage === 'explore';
    badgeEl.textContent = isGuided
      ? 'PART 1A • GUIDED'
      : isExplore
      ? 'SERIES & PARALLEL LAB'
      : 'PART 1B • INDEPENDENT';

    objEl.textContent = isGuided
      ? 'Drag between brass posts (or click spans) to wire a closed loop through the Battery, Switch, and Bulb!'
      : isExplore
      ? 'Compare Series vs. Parallel! Disconnect a bulb or flip a branch switch to observe brightness & current.'
      : 'Mount a Switch and a Light Bulb, connect copper wires into a complete loop, and close the switch!';

    sciBtn.classList.toggle('active', scienceView);
    sciBtn.setAttribute('aria-pressed', String(scienceView));
    sciBtn.textContent = scienceView ? '🔬 Science View: ON' : '🔬 Science View: OFF';

    msgEl.textContent = `${liveEval.statusLabel}: ${liveEval.novaHint}`;

    // Primary CTA in dialogue dock
    if (isGuided && guidedCleared) {
      ctaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="wb-go-indep" type="button">Start Part 1B ▸</button>`;
      ctaEl.querySelector('#wb-go-indep')?.addEventListener('click', () => {
        stage = 'independent';
        board = createIndependentBoard();
        activeTool = 'bulb';
        callbacks.audio.playSfx('click');
        evaluateNow(false);
      });
    } else if (!isGuided && independentCleared) {
      ctaEl.innerHTML = `<button class="sq-btn sq-btn-success" id="wb-go-finish" type="button">Complete Workbench ▸</button>`;
      ctaEl.querySelector('#wb-go-finish')?.addEventListener('click', () => {
        callbacks.audio.playSfx('click');
        callbacks.onAllComplete();
      });
    } else {
      ctaEl.innerHTML = `<button class="sq-btn sq-btn-primary" id="wb-check-btn" type="button">⚡ Check Circuit</button>`;
      ctaEl.querySelector('#wb-check-btn')?.addEventListener('click', () => evaluateNow(true));
    }

    // Tool palette in footer left
    toolsEl.innerHTML = `
      <button class="tool-btn ${activeTool === 'wire' ? 'active' : ''}" data-t="wire" type="button">━ Copper Wire</button>
      ${
        !isGuided
          ? `<button class="tool-btn ${activeTool === 'bulb' ? 'active' : ''}" data-t="bulb" type="button">💡 Light Bulb</button>
             <button class="tool-btn ${activeTool === 'switch' ? 'active' : ''}" data-t="switch" type="button">⏻ Knife Switch</button>`
          : ''
      }
      <button class="tool-btn ${activeTool === 'erase' ? 'active' : ''}" data-t="erase" type="button">✕ Remove</button>
      <button class="sq-btn sq-btn-sm" id="wb-reset" type="button">↻ Reset</button>
    `;

    toolsEl.querySelectorAll<HTMLButtonElement>('[data-t]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTool = b.dataset.t as ToolKind;
        callbacks.audio.playSfx('click');
        syncUi();
      });
    });
    toolsEl.querySelector('#wb-reset')?.addEventListener('click', () => {
      board =
        stage === 'guided'
          ? createGuidedBoard()
          : stage === 'explore'
          ? createSeriesPreset()
          : createIndependentBoard();
      callbacks.audio.playSfx('click');
      evaluateNow(false);
    });

    // Right footer: Series/Parallel exploration presets + progress
    rightEl.innerHTML = `
      ${
        independentCleared
          ? `<button class="sq-btn sq-btn-sm" id="wb-series" type="button">Series Demo</button>
             <button class="sq-btn sq-btn-sm" id="wb-parallel" type="button">Parallel Demo</button>`
          : ''
      }
      <span style="font-size:13px; color:#9ceeff; font-weight:700;">
        ${guidedCleared ? '✓ 1A' : '○ 1A'} • ${independentCleared ? '✓ 1B' : '○ 1B'}
      </span>
    `;
    rightEl.querySelector('#wb-series')?.addEventListener('click', () => {
      stage = 'explore';
      board = createSeriesPreset();
      activeTool = 'erase';
      callbacks.audio.playSfx('hum', 'Series circuit loaded — try removing one bulb!');
      evaluateNow(false);
    });
    rightEl.querySelector('#wb-parallel')?.addEventListener('click', () => {
      stage = 'explore';
      board = createParallelPreset();
      activeTool = 'wire';
      callbacks.audio.playSfx('hum', 'Parallel circuit loaded — try opening one branch switch!');
      evaluateNow(false);
    });
  }

  // Pointer interaction: drag from node to node to wire, OR click any edge to place/toggle!
  canvas.addEventListener('pointerdown', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    const node = findNearestNode(board, pt.x, pt.y, 26);
    if (node && activeTool === 'wire') {
      dragStartNodeId = node.id;
      dragCursor = pt;
      canvas.classList.add('dragging');
      return;
    }
    const edge = findNearestEdge(board, pt.x, pt.y, 44);
    if (edge) {
      applyToolOnEdge(edge);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const pt = vp.clientToVirtual(e.clientX, e.clientY);
    if (dragStartNodeId) {
      dragCursor = pt;
      return;
    }
    const edge = findNearestEdge(board, pt.x, pt.y, 44);
    hoverEdgeId = edge ? edge.id : null;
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
        callbacks.audio.playSfx('wire', 'Copper wire connected!');
        evaluateNow(true);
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

    // Compact live current readout badge on top-right of canvas
    drawAnalogAmmeter(
      ctx,
      1038,
      118,
      Math.min(100, liveEval.currentAmps * 55),
      liveEval.circuitTopology.toUpperCase()
    );

    vp.endFrame();
    requestAnimationFrame(frame);
  }

  evaluateNow(false);
  requestAnimationFrame(frame);
}
