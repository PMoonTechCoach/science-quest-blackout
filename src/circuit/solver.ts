export type ComponentKind =
  | 'empty'
  | 'wire'
  | 'battery'
  | 'bulb'
  | 'switch'
  | 'damaged';

export interface CircuitNode {
  id: string;
  col: number;
  row: number;
  x: number;
  y: number;
}

export interface CircuitEdge {
  id: string;
  a: string; // node id
  b: string; // node id
  kind: ComponentKind;
  locked?: boolean;
  switchClosed?: boolean;
}

export interface CircuitBoard {
  nodes: CircuitNode[];
  edges: CircuitEdge[];
  requireSwitchInLoop: boolean;
}

export type FaultCode =
  | 'ok'
  | 'short_circuit'
  | 'switch_open'
  | 'damaged_wire'
  | 'missing_battery'
  | 'missing_bulb'
  | 'missing_switch'
  | 'switch_not_in_loop'
  | 'disconnected_battery'
  | 'broken_return'
  | 'incomplete_path';

export interface CircuitEvaluation {
  bulbLit: boolean;
  validSuccess: boolean;
  fault: FaultCode;
  activeEdgeIds: Set<string>;
  litBulbEdgeIds: Set<string>;
  bulbBrightness: Record<string, number>;
  circuitTopology: 'open' | 'single' | 'series' | 'parallel';
  currentAmps: number;
  statusLabel: string;
  novaHint: string;
  scienceDetail: string;
}

function buildAdjacency(
  edges: CircuitEdge[],
  predicate: (e: CircuitEdge) => boolean
): Map<string, Array<{ to: string; edge: CircuitEdge }>> {
  const adj = new Map<string, Array<{ to: string; edge: CircuitEdge }>>();
  for (const e of edges) {
    if (!predicate(e)) continue;
    if (!adj.has(e.a)) adj.set(e.a, []);
    if (!adj.has(e.b)) adj.set(e.b, []);
    adj.get(e.a)!.push({ to: e.b, edge: e });
    adj.get(e.b)!.push({ to: e.a, edge: e });
  }
  return adj;
}

function findAllSimplePaths(
  start: string,
  goal: string,
  adj: Map<string, Array<{ to: string; edge: CircuitEdge }>>,
  maxPaths = 64
): CircuitEdge[][] {
  const results: CircuitEdge[][] = [];
  const visited = new Set<string>([start]);
  const pathEdges: CircuitEdge[] = [];

  function dfs(curr: string): void {
    if (results.length >= maxPaths) return;
    if (curr === goal) {
      results.push([...pathEdges]);
      return;
    }
    const neighbors = adj.get(curr);
    if (!neighbors) return;
    for (const { to, edge } of neighbors) {
      if (visited.has(to)) continue;
      visited.add(to);
      pathEdges.push(edge);
      dfs(to);
      pathEdges.pop();
      visited.delete(to);
    }
  }

  dfs(start);
  return results;
}

function findSimplePathThrough(
  start: string,
  goal: string,
  adj: Map<string, Array<{ to: string; edge: CircuitEdge }>>,
  requiredEdgeIds: string[]
): CircuitEdge[] | null {
  const visited = new Set<string>([start]);
  const pathEdges: CircuitEdge[] = [];
  const reqSet = new Set(requiredEdgeIds);

  function dfs(curr: string): boolean {
    if (curr === goal) {
      for (const req of reqSet) {
        if (!pathEdges.some((e) => e.id === req)) return false;
      }
      return true;
    }
    const neighbors = adj.get(curr);
    if (!neighbors) return false;
    for (const { to, edge } of neighbors) {
      if (visited.has(to)) continue;
      visited.add(to);
      pathEdges.push(edge);
      if (dfs(to)) return true;
      pathEdges.pop();
      visited.delete(to);
    }
    return false;
  }

  return dfs(start) ? pathEdges : null;
}

function canReach(
  start: string,
  goal: string,
  adj: Map<string, Array<{ to: string; edge: CircuitEdge }>>
): boolean {
  const q: string[] = [start];
  const seen = new Set<string>([start]);
  while (q.length > 0) {
    const curr = q.shift()!;
    if (curr === goal) return true;
    for (const { to } of adj.get(curr) ?? []) {
      if (!seen.has(to)) {
        seen.add(to);
        q.push(to);
      }
    }
  }
  return false;
}

export function evaluateCircuit(board: CircuitBoard): CircuitEvaluation {
  const battery = board.edges.find((e) => e.kind === 'battery');
  const bulbs = board.edges.filter((e) => e.kind === 'bulb');
  const switches = board.edges.filter((e) => e.kind === 'switch');

  const emptyMetrics = {
    litBulbEdgeIds: new Set<string>(),
    bulbBrightness: {} as Record<string, number>,
    circuitTopology: 'open' as const,
    currentAmps: 0,
  };

  if (!battery) {
    return {
      bulbLit: false,
      validSuccess: false,
      fault: 'missing_battery',
      activeEdgeIds: new Set(),
      ...emptyMetrics,
      statusLabel: 'NO VOLTAGE SOURCE',
      novaHint:
        'Every electric circuit needs a voltage source (battery) to push electrical energy through the pathway.',
      scienceDetail: 'Without a voltage source, electric charges have no push to flow.',
    };
  }

  if (bulbs.length === 0) {
    return {
      bulbLit: false,
      validSuccess: false,
      fault: 'missing_bulb',
      activeEdgeIds: new Set(),
      ...emptyMetrics,
      statusLabel: 'NO LIGHT BULB',
      novaHint:
        'Drag or place a Light Bulb onto the circuit board so electrical energy has a load to illuminate!',
      scienceDetail: 'A light bulb is the load that transforms electrical energy into light and thermal energy.',
    };
  }

  if (board.requireSwitchInLoop && switches.length === 0) {
    return {
      bulbLit: false,
      validSuccess: false,
      fault: 'missing_switch',
      activeEdgeIds: new Set(),
      ...emptyMetrics,
      statusLabel: 'SWITCH NEEDED',
      novaHint:
        'Add a Knife Switch into the pathway so you can safely turn the light bulb on and off!',
      scienceDetail: 'A switch lets you open or close a circuit to control current flow.',
    };
  }

  const isConductingNow = (e: CircuitEdge): boolean => {
    if (e.kind === 'wire' || e.kind === 'bulb') return true;
    if (e.kind === 'switch' && e.switchClosed) return true;
    return false;
  };

  // 1. Check for short circuit (conducting path between battery terminals that bypasses ALL bulbs)
  const bypassAdj = buildAdjacency(
    board.edges,
    (e) => e.kind !== 'battery' && e.kind !== 'bulb' && isConductingNow(e)
  );
  if (canReach(battery.a, battery.b, bypassAdj)) {
    return {
      bulbLit: false,
      validSuccess: false,
      fault: 'short_circuit',
      activeEdgeIds: new Set(),
      ...emptyMetrics,
      statusLabel: 'SHORT CIRCUIT DETECTED',
      novaHint:
        'Careful! You created a direct wire path between the battery’s + and − terminals that skips past the bulb. Remove the shortcut wire so energy flows THROUGH the bulb!',
      scienceDetail:
        'A short circuit bypasses the load, letting too much current rush directly between battery terminals without lighting the bulb.',
    };
  }

  // 2. Find all conducting simple paths from battery.a to battery.b that include at least one bulb
  const activeAdj = buildAdjacency(
    board.edges,
    (e) => e.kind !== 'battery' && isConductingNow(e)
  );
  const allPaths = findAllSimplePaths(battery.a, battery.b, activeAdj, 48).filter((p) =>
    p.some((e) => e.kind === 'bulb')
  );

  if (allPaths.length > 0) {
    const activeSet = new Set<string>([battery.id]);
    const litBulbEdgeIds = new Set<string>();
    const minBulbsForBulb: Record<string, number> = {};

    for (const p of allPaths) {
      const pathBulbs = p.filter((e) => e.kind === 'bulb');
      const count = pathBulbs.length;
      for (const e of p) activeSet.add(e.id);
      for (const b of pathBulbs) {
        litBulbEdgeIds.add(b.id);
        minBulbsForBulb[b.id] = Math.min(minBulbsForBulb[b.id] ?? 99, count);
      }
    }

    const bulbBrightness: Record<string, number> = {};
    let totalConductance = 0;
    let hasParallel = false;
    let hasSeries = false;

    for (const bId of litBulbEdgeIds) {
      const minCount = minBulbsForBulb[bId] ?? 1;
      if (minCount === 1) {
        bulbBrightness[bId] = 1.0;
        totalConductance += 1.0;
      } else {
        // Shared voltage in series -> dimmer bulbs & less current
        bulbBrightness[bId] = Math.max(0.38, 1 / Math.pow(minCount, 0.72));
        hasSeries = true;
      }
    }

    if (litBulbEdgeIds.size >= 2) {
      const singleBulbBranchCount = Object.values(minBulbsForBulb).filter((c) => c === 1).length;
      if (singleBulbBranchCount >= 2) {
        hasParallel = true;
      }
    }
    if (hasSeries && totalConductance === 0) {
      totalConductance = 1 / Math.max(2, litBulbEdgeIds.size);
    }

    const circuitTopology: 'single' | 'series' | 'parallel' = hasParallel
      ? 'parallel'
      : hasSeries
      ? 'series'
      : 'single';
    const currentAmps = Number((0.9 * Math.max(0.3, totalConductance)).toFixed(2));
    const switchUsed = switches.some((s) => activeSet.has(s.id));

    if (board.requireSwitchInLoop && !switchUsed) {
      return {
        bulbLit: true,
        validSuccess: false,
        fault: 'switch_not_in_loop',
        activeEdgeIds: activeSet,
        litBulbEdgeIds,
        bulbBrightness,
        circuitTopology,
        currentAmps,
        statusLabel: 'BULB ON — SWITCH BYPASSED',
        novaHint:
          'The bulb lit up, which means you made a closed loop! However, the Switch isn’t part of that loop yet, so it can’t control the bulb. Route the pathway through the Switch too!',
        scienceDetail:
          'To control a device, a switch must sit along the same conducting loop as the battery and bulb.',
      };
    }

    const topoLabel =
      circuitTopology === 'parallel'
        ? `PARALLEL CIRCUIT — ${litBulbEdgeIds.size} BULBS BRIGHT (${currentAmps} A)`
        : circuitTopology === 'series'
        ? `SERIES CIRCUIT — ${litBulbEdgeIds.size} BULBS SHARING ENERGY (${currentAmps} A)`
        : `CLOSED CIRCUIT — BULB ILLUMINATED (${currentAmps} A)`;

    return {
      bulbLit: true,
      validSuccess: true,
      fault: 'ok',
      activeEdgeIds: activeSet,
      litBulbEdgeIds,
      bulbBrightness,
      circuitTopology,
      currentAmps,
      statusLabel: topoLabel,
      novaHint:
        circuitTopology === 'parallel'
          ? 'Parallel circuit active! Each bulb has its own branch—try disconnecting one bulb or opening one branch switch and notice the other stays bright!'
          : circuitTopology === 'series'
          ? 'Series circuit active! All bulbs share one single loop, so each bulb is dimmer—and disconnecting one bulb breaks the whole loop!'
          : 'Awesome! You built a complete, unbroken conducting pathway from the battery, through the closed switch and light bulb, and back to the battery!',
      scienceDetail:
        'Electrical energy flows around the closed loop and transforms inside the bulb into light and thermal energy.',
    };
  }

  // 3. Circuit is NOT lit — diagnose the exact scientific fault!
  const firstBulb = bulbs[0];
  const ifSwitchesClosedAdj = buildAdjacency(
    board.edges,
    (e) => e.kind === 'wire' || e.kind === 'bulb' || e.kind === 'switch'
  );
  if (
    switches.some((s) => !s.switchClosed) &&
    bulbs.some((b) => Boolean(findSimplePathThrough(battery.a, battery.b, ifSwitchesClosedAdj, [b.id])))
  ) {
    return {
      bulbLit: false,
      validSuccess: false,
      fault: 'switch_open',
      activeEdgeIds: new Set(),
      ...emptyMetrics,
      statusLabel: 'OPEN CIRCUIT — SWITCH IS OPEN',
      novaHint:
        'Your wires and components form the right loop—check your Knife Switch! Right now it is OPEN, leaving an air gap. Click the switch blade to CLOSE it!',
      scienceDetail:
        'An open switch breaks the conducting path, preventing current from flowing anywhere in the circuit.',
    };
  }

  const damagedEdges = board.edges.filter((e) => e.kind === 'damaged');
  if (damagedEdges.length > 0) {
    const ifRepairedAdj = buildAdjacency(
      board.edges,
      (e) =>
        e.kind === 'wire' ||
        e.kind === 'bulb' ||
        e.kind === 'switch' ||
        e.kind === 'damaged'
    );
    if (bulbs.some((b) => Boolean(findSimplePathThrough(battery.a, battery.b, ifRepairedAdj, [b.id])))) {
      return {
        bulbLit: false,
        validSuccess: false,
        fault: 'damaged_wire',
        activeEdgeIds: new Set(),
        ...emptyMetrics,
        statusLabel: 'FAULT — DAMAGED CONDUCTOR',
        novaHint:
          'Look closely at the frayed red FAULT! segment—that broken cable cannot conduct electricity. Replace it with a fresh copper wire, and make sure the switch is closed!',
        scienceDetail:
          'A broken or non-conducting segment acts like an open gap, stopping electrical energy from completing the loop.',
      };
    }
  }

  const batAEdges = activeAdj.get(battery.a) ?? [];
  const batBEdges = activeAdj.get(battery.b) ?? [];
  if (batAEdges.length === 0 && batBEdges.length === 0) {
    return {
      bulbLit: false,
      validSuccess: false,
      fault: 'disconnected_battery',
      activeEdgeIds: new Set(),
      ...emptyMetrics,
      statusLabel: 'OPEN CIRCUIT — BATTERY DISCONNECTED',
      novaHint:
        'Neither terminal of the battery is connected to a wire yet. Connect conducting wires from BOTH the (+) and (−) sides of the battery!',
      scienceDetail:
        'Both terminals of a voltage source must be connected to form a complete loop.',
    };
  }

  const reachBulbFromA =
    canReach(battery.a, firstBulb.a, activeAdj) || canReach(battery.a, firstBulb.b, activeAdj);
  const reachBulbFromB =
    canReach(battery.b, firstBulb.a, activeAdj) || canReach(battery.b, firstBulb.b, activeAdj);

  if ((reachBulbFromA && !reachBulbFromB) || (!reachBulbFromA && reachBulbFromB)) {
    return {
      bulbLit: false,
      validSuccess: false,
      fault: 'broken_return',
      activeEdgeIds: new Set(),
      ...emptyMetrics,
      statusLabel: 'OPEN CIRCUIT — MISSING RETURN PATH',
      novaHint:
        'You connected one side of the battery to the bulb, but there is no complete return wire going from the other side of the bulb back to the opposite battery terminal!',
      scienceDetail:
        'Current cannot flow down a one-way wire—it needs an unbroken loop all the way back to the battery.',
    };
  }

  return {
    bulbLit: false,
    validSuccess: false,
    fault: 'incomplete_path',
    activeEdgeIds: new Set(),
    ...emptyMetrics,
    statusLabel: 'OPEN CIRCUIT — INCOMPLETE PATHWAY',
    novaHint:
      'There is still a gap somewhere in your circuit loop. Trace from the battery (+) terminal, through the switch and bulb, and all the way back to the battery (−) terminal!',
    scienceDetail:
      'Every gap along the loop makes an open circuit, so electrical energy cannot transfer to the bulb.',
  };
}
