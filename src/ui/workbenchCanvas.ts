// Shared high-craft Canvas 2D scientific equipment rendering & responsive workbench utilities

export const WB_VW = 1120;
export const WB_VH = 540;

const bgImageCache: Record<string, HTMLImageElement> = {};

export function getWorkbenchImage(src: string): HTMLImageElement {
  if (!bgImageCache[src]) {
    const img = new Image();
    img.src = src;
    bgImageCache[src] = img;
  }
  return bgImageCache[src];
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function isReducedMotion(): boolean {
  if (typeof document !== 'undefined' && document.body?.classList.contains('reduced-motion')) {
    return true;
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return true;
  }
  return false;
}

export interface CanvasViewport {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  resize: () => void;
  clientToVirtual: (clientX: number, clientY: number) => { x: number; y: number };
  beginFrame: () => void;
  endFrame: () => void;
}

export function createWorkbenchViewport(
  stageWrap: HTMLElement,
  canvas: HTMLCanvasElement,
  vw = WB_VW,
  vh = WB_VH
): CanvasViewport {
  const ctx = canvas.getContext('2d')!;
  let viewScale = 1;
  let viewOffX = 0;
  let viewOffY = 0;
  let cssW = vw;
  let cssH = vh;

  function resize(): void {
    const rect = stageWrap.getBoundingClientRect();
    cssW = Math.max(320, rect.width);
    cssH = Math.max(220, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    viewScale = Math.min(cssW / vw, cssH / vh);
    viewOffX = (cssW - vw * viewScale) * 0.5;
    viewOffY = (cssH - vh * viewScale) * 0.5;
  }

  function clientToVirtual(clientX: number, clientY: number): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - viewOffX) / viewScale,
      y: (clientY - rect.top - viewOffY) / viewScale,
    };
  }

  function beginFrame(): void {
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = '#061322';
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.save();
    ctx.translate(viewOffX, viewOffY);
    ctx.scale(viewScale, viewScale);
  }

  function endFrame(): void {
    ctx.restore();
  }

  resize();
  return { canvas, ctx, resize, clientToVirtual, beginFrame, endFrame };
}

export function drawWorkbenchBackdrop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  vw = WB_VW,
  vh = WB_VH,
  tintAlpha = 0.24
): void {
  if (img.complete && img.naturalWidth > 0) {
    const scale = Math.max(vw / img.naturalWidth, vh / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (vw - dw) * 0.5, (vh - dh) * 0.5, dw, dh);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, vh);
    g.addColorStop(0, '#0a1f36');
    g.addColorStop(1, '#071525');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vw, vh);
  }
  // Subtle darkening & studio vignette for crisp equipment contrast
  ctx.fillStyle = `rgba(6, 17, 31, ${tintAlpha})`;
  ctx.fillRect(0, 0, vw, vh);
  const vig = ctx.createRadialGradient(vw * 0.5, vh * 0.45, vh * 0.25, vw * 0.5, vh * 0.5, vw * 0.65);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(3,10,18,0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, vw, vh);
}

export function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawBindingPost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  active: boolean,
  highlight = false,
  label?: string
): void {
  ctx.save();
  if (highlight || active) {
    ctx.beginPath();
    ctx.arc(x, y, highlight ? 20 : 16, 0, Math.PI * 2);
    ctx.fillStyle = highlight ? 'rgba(255, 183, 66, 0.28)' : 'rgba(56, 224, 245, 0.22)';
    ctx.fill();
  }
  // Brass outer collar
  const grad = ctx.createRadialGradient(x - 3, y - 3, 2, x, y, 12);
  grad.addColorStop(0, '#fff0b3');
  grad.addColorStop(0.55, '#d4a13e');
  grad.addColorStop(1, '#7a5216');
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = highlight ? 2.8 : 2;
  ctx.strokeStyle = highlight ? '#ffb742' : active ? '#38e0f5' : '#3a2b12';
  ctx.stroke();

  // Inner screw slot
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fillStyle = active ? '#38e0f5' : '#1b2c3d';
  ctx.fill();

  if (label) {
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = 'rgba(210, 236, 255, 0.85)';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y - 16);
  }
  ctx.restore();
}

export function drawBattery9V(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle = 0,
  active = false,
  voltage = 9,
  scienceView = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  drawRoundRect(ctx, -46, -26, 94, 58, 10);
  ctx.fill();

  // Metallic cylinder body (horizontal: + on right, - on left)
  const bodyGrad = ctx.createLinearGradient(0, -28, 0, 28);
  bodyGrad.addColorStop(0, '#2a4a6e');
  bodyGrad.addColorStop(0.32, '#183654');
  bodyGrad.addColorStop(0.75, '#0c2036');
  bodyGrad.addColorStop(1, '#081524');
  drawRoundRect(ctx, -48, -28, 96, 56, 9);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = active ? 2.8 : 2;
  ctx.strokeStyle = active ? '#38e0f5' : '#6585a3';
  ctx.stroke();

  // Copper/Amber positive collar on right end
  const capGrad = ctx.createLinearGradient(0, -28, 0, 28);
  capGrad.addColorStop(0, '#ffd87a');
  capGrad.addColorStop(0.45, '#d98926');
  capGrad.addColorStop(1, '#82490a');
  drawRoundRect(ctx, 20, -27, 27, 54, 7);
  ctx.fillStyle = capGrad;
  ctx.fill();

  // Positive brass button nub
  drawRoundRect(ctx, 47, -11, 9, 22, 3);
  ctx.fillStyle = '#ffe6a3';
  ctx.fill();
  ctx.strokeStyle = '#8c5a14';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Negative steel plate on left
  drawRoundRect(ctx, -53, -13, 6, 26, 2);
  ctx.fillStyle = '#a8bed1';
  ctx.fill();

  // Crisp labels
  ctx.font = '700 17px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#091826';
  ctx.fillText('+', 33, 1);
  ctx.fillStyle = '#9ceeff';
  ctx.fillText('−', -34, 1);

  ctx.font = '700 14px "Chakra Petch", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${voltage}V`, -8, -4);
  ctx.font = '700 10px "Chakra Petch", sans-serif';
  ctx.fillStyle = '#9ceeff';
  ctx.fillText('CELL', -8, 12);

  if (scienceView) {
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.fillText('Chemical → Electrical', 0, -40);
  }
  ctx.restore();
}

export function drawLightBulb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  brightness = 0, // 0..1.3
  simTime = 0,
  scienceView = false,
  label?: string
): void {
  ctx.save();
  ctx.translate(x, y);

  const lit = brightness > 0.05;
  const pulse = lit ? 1 + Math.sin(simTime * 8) * 0.04 : 1;

  // Radiant warm glow halo
  if (lit) {
    const r = (56 + brightness * 36) * pulse;
    const halo = ctx.createRadialGradient(0, -14, 6, 0, -14, r);
    halo.addColorStop(0, `rgba(255, 245, 190, ${clamp(0.75 * brightness, 0, 0.9)})`);
    halo.addColorStop(0.42, `rgba(255, 196, 72, ${clamp(0.38 * brightness, 0, 0.55)})`);
    halo.addColorStop(1, 'rgba(255, 180, 50, 0)');
    ctx.beginPath();
    ctx.arc(0, -14, r, 0, Math.PI * 2);
    ctx.fillStyle = halo;
    ctx.fill();
  }

  // Porcelain socket base
  const sockGrad = ctx.createLinearGradient(-32, 10, 32, 30);
  sockGrad.addColorStop(0, '#364d63');
  sockGrad.addColorStop(1, '#172738');
  drawRoundRect(ctx, -34, 14, 68, 18, 6);
  ctx.fillStyle = sockGrad;
  ctx.fill();
  ctx.strokeStyle = lit ? '#ffd27d' : '#587996';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Brass screw threads
  const screwGrad = ctx.createLinearGradient(-14, 0, 14, 0);
  screwGrad.addColorStop(0, '#8a6929');
  screwGrad.addColorStop(0.45, '#f2cf78');
  screwGrad.addColorStop(1, '#705118');
  drawRoundRect(ctx, -15, 2, 30, 16, 4);
  ctx.fillStyle = screwGrad;
  ctx.fill();
  ctx.strokeStyle = '#5c4112';
  ctx.lineWidth = 1.2;
  for (let ty = 6; ty <= 14; ty += 4) {
    ctx.beginPath();
    ctx.moveTo(-14, ty);
    ctx.lineTo(14, ty);
    ctx.stroke();
  }

  // Glass bulb envelope
  ctx.beginPath();
  ctx.arc(0, -18, 28, Math.PI * 0.78, Math.PI * 0.22, false);
  ctx.quadraticCurveTo(16, 2, 13, 6);
  ctx.lineTo(-13, 6);
  ctx.quadraticCurveTo(-16, 2, -21, -2);
  ctx.closePath();

  const glassGrad = ctx.createRadialGradient(-9, -26, 4, 0, -16, 30);
  if (lit) {
    glassGrad.addColorStop(0, '#ffffff');
    glassGrad.addColorStop(0.35, `rgba(255, 232, 148, ${clamp(0.7 + brightness * 0.3, 0, 1)})`);
    glassGrad.addColorStop(1, `rgba(255, 174, 52, ${clamp(0.5 + brightness * 0.35, 0, 0.92)})`);
  } else {
    glassGrad.addColorStop(0, 'rgba(180, 222, 250, 0.38)');
    glassGrad.addColorStop(0.6, 'rgba(42, 76, 110, 0.45)');
    glassGrad.addColorStop(1, 'rgba(16, 36, 58, 0.78)');
  }
  ctx.fillStyle = glassGrad;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = lit ? '#fff5cc' : '#85a9c9';
  ctx.stroke();

  // Tungsten filament supports & coil
  ctx.beginPath();
  ctx.moveTo(-7, 2);
  ctx.lineTo(-9, -18);
  ctx.lineTo(-4, -25);
  ctx.lineTo(0, -17);
  ctx.lineTo(4, -25);
  ctx.lineTo(9, -18);
  ctx.lineTo(7, 2);
  ctx.strokeStyle = lit ? '#ffffff' : '#6c8aa6';
  ctx.lineWidth = lit ? 2.8 : 2;
  ctx.stroke();

  // Glass specular highlight
  ctx.beginPath();
  ctx.arc(-9, -24, 10, Math.PI * 1.05, Math.PI * 1.48);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Science View: Thermal waves + energy label
  if (scienceView && lit) {
    ctx.strokeStyle = 'rgba(255, 140, 82, 0.85)';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      const wx = i * 18;
      const wy = -54 - ((simTime * 24 + i * 9) % 14);
      ctx.beginPath();
      ctx.moveTo(wx - 4, wy + 8);
      ctx.quadraticCurveTo(wx + 4, wy + 4, wx - 3, wy);
      ctx.stroke();
    }
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd27d';
    ctx.textAlign = 'center';
    ctx.fillText('Light + Thermal', 0, -68);
  }

  if (label) {
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = lit ? '#ffd27d' : '#9ebbd4';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 46);
  }

  ctx.restore();
}

export function drawKnifeSwitch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  closed: boolean,
  angle = 0,
  active = false,
  scienceView = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Insulated slate base
  drawRoundRect(ctx, -44, -18, 88, 36, 7);
  ctx.fillStyle = '#11253a';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = closed ? '#42e89d' : '#ffb742';
  ctx.stroke();

  // Left hinge post & right clip post
  ctx.fillStyle = '#d4a13e';
  ctx.beginPath();
  ctx.arc(-28, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(28, 0, 7, 0, Math.PI * 2);
  ctx.fill();

  // Copper knife blade
  const bladeAngle = closed ? 0 : -0.58;
  ctx.save();
  ctx.translate(-28, 0);
  ctx.rotate(bladeAngle);
  const bladeGrad = ctx.createLinearGradient(0, -4, 0, 4);
  bladeGrad.addColorStop(0, '#ffe3a3');
  bladeGrad.addColorStop(1, '#c47b2b');
  drawRoundRect(ctx, 0, -4, 58, 8, 3);
  ctx.fillStyle = active ? '#42e89d' : bladeGrad;
  ctx.fill();
  // Insulated dark-red handle knob
  ctx.beginPath();
  ctx.arc(62, 0, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = closed ? '#23b574' : '#e07a24';
  ctx.fill();
  ctx.strokeStyle = '#fff5e0';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  if (!closed && scienceView) {
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffb742';
    ctx.textAlign = 'center';
    ctx.fillText('AIR GAP (OPEN)', 0, 29);
  }

  ctx.restore();
}

export function drawWireSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  active: boolean,
  damaged: boolean,
  simTime: number,
  scienceView: boolean,
  currentStrength = 1
): void {
  ctx.save();
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  if (damaged) {
    const gap = 18;
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#6e232c';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(mx - ux * gap, my - uy * gap);
    ctx.moveTo(mx + ux * gap, my + uy * gap);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#ff6b7a';
    ctx.stroke();

    // Exposed frayed copper strands
    ctx.strokeStyle = '#ffb742';
    ctx.lineWidth = 2;
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      ctx.moveTo(mx - ux * gap, my - uy * gap);
      ctx.lineTo(mx - ux * (gap - 9) - uy * s * 6, my - uy * (gap - 9) + ux * s * 6);
      ctx.moveTo(mx + ux * gap, my + uy * gap);
      ctx.lineTo(mx + ux * (gap - 9) + uy * s * 6, my + uy * (gap - 9) - ux * s * 6);
      ctx.stroke();
    }

    // Warning badge
    drawRoundRect(ctx, mx - 34, my - 13, 68, 26, 6);
    ctx.fillStyle = 'rgba(58, 16, 24, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#ff6b7a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffb3bc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FAULT!', mx, my + 1);
    ctx.restore();
    return;
  }

  // Outer insulation jacket
  ctx.lineCap = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = active ? '#0d6073' : '#26435e';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Inner copper / energized core
  ctx.lineWidth = 5;
  ctx.strokeStyle = active ? '#38e0f5' : '#b87042';
  ctx.stroke();

  // Glossy specular thread
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = active ? 'rgba(220, 252, 255, 0.7)' : 'rgba(255, 214, 176, 0.45)';
  ctx.stroke();

  // Animated electron / current flow beads
  if (active && currentStrength > 0.05) {
    const spacing = 26;
    const speed = 55 * clamp(currentStrength, 0.4, 1.5);
    const offset = (simTime * speed) % spacing;
    for (let d = offset; d < len; d += spacing) {
      const px = x1 + ux * d;
      const py = y1 + uy * d;
      ctx.beginPath();
      ctx.arc(px, py, scienceView ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = scienceView ? '#38e0f5' : '#ffd27d';
      ctx.fill();
      if (scienceView) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.font = '700 9px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#061322';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('−', px, py + 0.5);
      }
    }
  }
  ctx.restore();
}

export function drawAnalogAmmeter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  readingPct: number, // 0..100
  label = 'CURRENT METER'
): void {
  ctx.save();
  ctx.translate(x, y);

  // Housing
  drawRoundRect(ctx, -84, -48, 168, 96, 12);
  ctx.fillStyle = '#0d2238';
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = readingPct > 0 ? '#42e89d' : 'rgba(56, 224, 245, 0.45)';
  ctx.stroke();

  // Dial arc
  ctx.beginPath();
  ctx.arc(0, 12, 42, Math.PI * 1.15, Math.PI * 1.85);
  ctx.strokeStyle = 'rgba(158, 187, 212, 0.35)';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Active arc fill
  if (readingPct > 0) {
    const endAng = Math.PI * 1.15 + (Math.PI * 0.7 * clamp(readingPct, 0, 100)) / 100;
    ctx.beginPath();
    ctx.arc(0, 12, 42, Math.PI * 1.15, endAng);
    ctx.strokeStyle = '#42e89d';
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  // Needle
  const needleAng = Math.PI * 1.15 + (Math.PI * 0.7 * clamp(readingPct, 0, 100)) / 100;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(Math.cos(needleAng) * 38, 12 + Math.sin(needleAng) * 38);
  ctx.strokeStyle = '#ffb742';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 12, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#eef7ff';
  ctx.fill();

  // Labels
  ctx.font = '700 11px "Chakra Petch", sans-serif';
  ctx.fillStyle = '#9ceeff';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, -32);

  ctx.font = '700 15px "Chakra Petch", sans-serif';
  ctx.fillStyle = readingPct > 0 ? '#42e89d' : '#9ebbd4';
  ctx.fillText(`${Math.round(readingPct)} mA`, 0, 36);

  ctx.restore();
}

export function drawMaterialSampleShape(
  ctx: CanvasRenderingContext2D,
  id: string,
  color: string,
  stroke: string,
  x: number,
  y: number,
  w: number,
  h: number,
  conducting = false,
  simTime = 0,
  scienceView = false
): void {
  ctx.save();
  ctx.translate(x, y);

  // Subtle drop shadow
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  const hw = w * 0.5;
  const hh = h * 0.5;

  if (id === 'copper_wire') {
    // Braided reddish-orange copper wire bundle
    ctx.strokeStyle = '#9c4e21';
    ctx.lineWidth = Math.max(8, h * 0.42);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-hw + 8, 0);
    ctx.lineTo(hw - 8, 0);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#e6884c';
    ctx.lineWidth = Math.max(5, h * 0.28);
    ctx.stroke();

    // Twisted copper strands
    ctx.strokeStyle = '#ffd1a6';
    ctx.lineWidth = 2;
    for (let sx = -hw + 14; sx < hw - 14; sx += 14) {
      ctx.beginPath();
      ctx.moveTo(sx, -hh * 0.35);
      ctx.lineTo(sx + 8, hh * 0.35);
      ctx.stroke();
    }
  } else if (id === 'paper_clip') {
    // Authentic double-loop steel paper clip
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#c8dae8';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-hw + 22, -hh * 0.25);
    ctx.lineTo(hw - 16, -hh * 0.25);
    ctx.arc(hw - 16, 0, hh * 0.48, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.lineTo(-hw + 14, hh * 0.48);
    ctx.arc(-hw + 14, 0, hh * 0.48, Math.PI * 0.5, -Math.PI * 0.5);
    ctx.lineTo(hw - 26, -hh * 0.48);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (id === 'aluminum_strip') {
    // Brushed metallic aluminum bar
    const g = ctx.createLinearGradient(-hw, -hh, hw, hh);
    g.addColorStop(0, '#eef7ff');
    g.addColorStop(0.4, '#a6bccf');
    g.addColorStop(0.7, '#d9e8f5');
    g.addColorStop(1, '#7a94ab');
    drawRoundRect(ctx, -hw, -hh * 0.72, w, h * 0.72, 5);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (id === 'plastic_strip') {
    // Glossy translucent blue polymer bar
    const g = ctx.createLinearGradient(0, -hh, 0, hh);
    g.addColorStop(0, '#5bb5f5');
    g.addColorStop(0.45, '#2572ad');
    g.addColorStop(1, '#164b78');
    drawRoundRect(ctx, -hw, -hh * 0.7, w, h * 0.7, 9);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#99dcff';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Specular streak
    drawRoundRect(ctx, -hw + 10, -hh * 0.44, w - 20, 4, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fill();
  } else if (id === 'rubber') {
    // Matte dark flexible rubber strip with grip ridges
    drawRoundRect(ctx, -hw, -hh * 0.75, w, h * 0.75, 8);
    ctx.fillStyle = '#303945';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#68788c';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160, 180, 200, 0.25)';
    ctx.lineWidth = 2;
    for (let rx = -hw + 16; rx < hw - 12; rx += 14) {
      ctx.beginPath();
      ctx.moveTo(rx, -hh * 0.48);
      ctx.lineTo(rx, hh * 0.48);
      ctx.stroke();
    }
  } else if (id === 'wood_stick') {
    // Natural dry wooden dowel with grain
    const g = ctx.createLinearGradient(0, -hh, 0, hh);
    g.addColorStop(0, '#cfa06e');
    g.addColorStop(0.5, '#a87848');
    g.addColorStop(1, '#7a522c');
    drawRoundRect(ctx, -hw, -hh * 0.68, w, h * 0.68, 10);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#e5bd91';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(72, 42, 18, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-hw + 10, -3);
    ctx.quadraticCurveTo(0, -7, hw - 10, -2);
    ctx.moveTo(-hw + 14, 5);
    ctx.quadraticCurveTo(4, 2, hw - 14, 6);
    ctx.stroke();
  } else if (id === 'glass') {
    // Clear crystalline glass rod with refractive sheen
    const g = ctx.createLinearGradient(0, -hh, 0, hh);
    g.addColorStop(0, 'rgba(210, 250, 255, 0.72)');
    g.addColorStop(0.5, 'rgba(110, 196, 217, 0.42)');
    g.addColorStop(1, 'rgba(180, 244, 255, 0.68)');
    drawRoundRect(ctx, -hw, -hh * 0.66, w, h * 0.66, 11);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#d9fcff';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Diagonal refractive glints
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-hw + 22, -hh * 0.5);
    ctx.lineTo(-hw + 34, hh * 0.5);
    ctx.moveTo(hw - 36, -hh * 0.5);
    ctx.lineTo(hw - 24, hh * 0.5);
    ctx.stroke();
  } else if (id === 'cloth_string') {
    // Woven natural dry cotton string
    ctx.strokeStyle = '#d4c3a7';
    ctx.lineWidth = Math.max(9, h * 0.44);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-hw + 8, 0);
    ctx.quadraticCurveTo(-hw * 0.3, -6, 0, 2);
    ctx.quadraticCurveTo(hw * 0.3, 8, hw - 8, 0);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#998464';
    ctx.lineWidth = 1.6;
    for (let sx = -hw + 14; sx < hw - 12; sx += 10) {
      ctx.beginPath();
      ctx.moveTo(sx, -5);
      ctx.lineTo(sx + 5, 5);
      ctx.stroke();
    }
  } else if (id === 'mystery_brass') {
    // Ornate gold-tinted brass key
    ctx.fillStyle = '#d9ae43';
    ctx.strokeStyle = '#fff0b3';
    ctx.lineWidth = 2;
    // Key bow (ring)
    ctx.beginPath();
    ctx.arc(-hw + 22, 0, hh * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(-hw + 22, 0, hh * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = '#081a2e';
    ctx.fill();
    // Key shaft & teeth
    ctx.fillStyle = '#d9ae43';
    drawRoundRect(ctx, -hw + 36, -5, w - 42, 10, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(hw - 28, 5, 6, 10);
    ctx.fillRect(hw - 18, 5, 6, 13);
  } else if (id === 'mystery_ceramic') {
    // Glazed white ceramic tile
    const g = ctx.createLinearGradient(-hw, -hh, hw, hh);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#dce8f2');
    g.addColorStop(1, '#b5c8d9');
    drawRoundRect(ctx, -hw + 4, -hh * 0.85, w - 8, h * 0.85, 6);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (id === 'mystery_graphite') {
    // Matte dark-gray hexagonal graphite rod
    const g = ctx.createLinearGradient(0, -hh, 0, hh);
    g.addColorStop(0, '#788494');
    g.addColorStop(0.45, '#47505c');
    g.addColorStop(1, '#2b313a');
    drawRoundRect(ctx, -hw + 2, -hh * 0.62, w - 4, h * 0.62, 4);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#9aa7b8';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    drawRoundRect(ctx, -hw, -hh * 0.7, w, h * 0.7, 7);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Science View overlay inside the material sample
  if (scienceView) {
    ctx.shadowBlur = 0;
    if (conducting) {
      const sp = 24;
      const off = (simTime * 60) % sp;
      for (let ex = -hw + 10 + off; ex < hw - 10; ex += sp) {
        ctx.beginPath();
        ctx.arc(ex, 0, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#38e0f5';
        ctx.fill();
        ctx.font = '700 9px "Chakra Petch", sans-serif';
        ctx.fillStyle = '#061322';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('−', ex, 0.5);
      }
    } else {
      // Tightly bound oscillating electrons
      for (let bx = -hw + 22; bx <= hw - 22; bx += 28) {
        const jx = Math.sin(simTime * 10 + bx) * 1.5;
        ctx.beginPath();
        ctx.arc(bx + jx, 0, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffb742';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 210, 125, 0.6)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}
