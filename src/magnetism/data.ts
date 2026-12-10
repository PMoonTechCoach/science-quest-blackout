import { clamp, drawRoundRect, getWorkbenchImage } from '../ui/workbenchCanvas';

export interface MagneticMaterialSample {
  id: string;
  name: string;
  shortLabel: string;
  category: 'metal' | 'non_metal';
  magnetic: boolean;
  pullStrength: number; // 0 for non-magnetic, 0.7..1.0 for ferromagnetic
  appearanceNote: string;
  scienceNote: string;
  colorTop: string;
  colorMid: string;
  colorBot: string;
  stroke: string;
  shape: 'bar' | 'coin' | 'rod' | 'plate' | 'block';
  spriteSheet: 'row1' | 'row2' | 'glass';
  spriteIndex: number;
}

export const MAGNETIC_SAMPLES: MagneticMaterialSample[] = [
  {
    id: 'iron',
    name: 'Iron Nails',
    shortLabel: 'Iron Nails',
    category: 'metal',
    magnetic: true,
    pullStrength: 1.0,
    appearanceNote: 'Cluster of heavy dark forged iron nails.',
    scienceNote:
      'Iron is strongly ferromagnetic—its magnetic domains align quickly inside a magnetic field!',
    colorTop: '#8e9aa8',
    colorMid: '#5a6675',
    colorBot: '#343d47',
    stroke: '#c6d4e3',
    shape: 'bar',
    spriteSheet: 'row1',
    spriteIndex: 0,
  },
  {
    id: 'steel',
    name: 'Magnetic Steel Paper Clips',
    shortLabel: 'Steel Clips',
    category: 'metal',
    magnetic: true,
    pullStrength: 0.92,
    appearanceNote: 'Shiny bent ordinary steel paper clips (iron-based alloy).',
    scienceNote:
      'Ordinary iron-based steel paper clips are magnetic because steel is mostly iron—though some special stainless steels are non-magnetic!',
    colorTop: '#d2dde8',
    colorMid: '#8a99a8',
    colorBot: '#4c5966',
    stroke: '#eef7ff',
    shape: 'bar',
    spriteSheet: 'row1',
    spriteIndex: 1,
  },
  {
    id: 'nickel',
    name: 'Nickel Discs',
    shortLabel: 'Nickel',
    category: 'metal',
    magnetic: true,
    pullStrength: 0.85,
    appearanceNote: 'Lustrous warm-silvery nickel metal discs.',
    scienceNote:
      'Nickel is one of the three classic ferromagnetic elements (iron, nickel, and cobalt) attracted to magnets.',
    colorTop: '#e8e2d5',
    colorMid: '#b8b0a0',
    colorBot: '#736c5f',
    stroke: '#fff7e6',
    shape: 'coin',
    spriteSheet: 'row1',
    spriteIndex: 2,
  },
  {
    id: 'cobalt',
    name: 'Cobalt Ingot',
    shortLabel: 'Cobalt',
    category: 'metal',
    magnetic: true,
    pullStrength: 0.9,
    appearanceNote: 'Dense cool bluish-silver cobalt cylinder.',
    scienceNote:
      'Cobalt is strongly attracted to magnets and is even used to manufacture powerful permanent magnets!',
    colorTop: '#b8d0eb',
    colorMid: '#6b89ad',
    colorBot: '#39506e',
    stroke: '#d9ecff',
    shape: 'rod',
    spriteSheet: 'row1',
    spriteIndex: 3,
  },
  {
    id: 'copper',
    name: 'Copper Wire',
    shortLabel: 'Copper Wire',
    category: 'metal',
    magnetic: false,
    pullStrength: 0,
    appearanceNote: 'Coiled bright reddish-orange bare copper wire.',
    scienceNote:
      'Copper is an excellent electrical conductor and a true metal—yet it is NOT attracted to a magnet!',
    colorTop: '#f5a976',
    colorMid: '#c96f38',
    colorBot: '#7d3c16',
    stroke: '#ffd7b8',
    shape: 'bar',
    spriteSheet: 'row2',
    spriteIndex: 0,
  },
  {
    id: 'aluminum',
    name: 'Aluminum Pieces',
    shortLabel: 'Aluminum',
    category: 'metal',
    magnetic: false,
    pullStrength: 0,
    appearanceNote: 'Lightweight shiny silver-white aluminum pieces.',
    scienceNote:
      'Aluminum is a shiny metal, but NOT all metals are magnetic—magnets do not attract aluminum!',
    colorTop: '#edf5fc',
    colorMid: '#b5c8d9',
    colorBot: '#798fa3',
    stroke: '#ffffff',
    shape: 'plate',
    spriteSheet: 'row2',
    spriteIndex: 1,
  },
  {
    id: 'plastic',
    name: 'Plastic Strip',
    shortLabel: 'Plastic',
    category: 'non_metal',
    magnetic: false,
    pullStrength: 0,
    appearanceNote: 'Smooth translucent blue molded polymer strip.',
    scienceNote:
      'Plastic is a non-metal polymer whose atoms do not form magnetic domains, so it is not attracted to magnets.',
    colorTop: '#6ec4ff',
    colorMid: '#2479bd',
    colorBot: '#124673',
    stroke: '#b3e5ff',
    shape: 'plate',
    spriteSheet: 'row2',
    spriteIndex: 2,
  },
  {
    id: 'wood',
    name: 'Wood Block',
    shortLabel: 'Wood',
    category: 'non_metal',
    magnetic: false,
    pullStrength: 0,
    appearanceNote: 'Natural warm-grained hardwood block.',
    scienceNote:
      'Wood is an organic non-metal and shows no magnetic attraction to a bar magnet.',
    colorTop: '#d4a36e',
    colorMid: '#a36e3b',
    colorBot: '#6b431f',
    stroke: '#edd0ad',
    shape: 'block',
    spriteSheet: 'row2',
    spriteIndex: 3,
  },
  {
    id: 'glass',
    name: 'Glass Rod',
    shortLabel: 'Glass',
    category: 'non_metal',
    magnetic: false,
    pullStrength: 0,
    appearanceNote: 'Clear crystalline borosilicate laboratory glass rod.',
    scienceNote:
      'Glass is a non-metallic silicate material and is not attracted to magnets.',
    colorTop: 'rgba(220,252,255,0.82)',
    colorMid: 'rgba(116,204,224,0.46)',
    colorBot: 'rgba(176,242,255,0.72)',
    stroke: '#e3fdff',
    shape: 'rod',
    spriteSheet: 'glass',
    spriteIndex: 0,
  },
];

export interface BarMagnetState {
  x: number;
  y: number;
  angle: number; // radians; 0 = S on left (-x), N on right (+x)
  halfLen: number;
  halfThick: number;
}

export function getMagnetPoles(m: BarMagnetState): {
  nx: number;
  ny: number;
  sx: number;
  sy: number;
} {
  const cos = Math.cos(m.angle);
  const sin = Math.sin(m.angle);
  const poleOffset = m.halfLen * 0.78;
  return {
    nx: m.x + cos * poleOffset,
    ny: m.y + sin * poleOffset,
    sx: m.x - cos * poleOffset,
    sy: m.y - sin * poleOffset,
  };
}

/**
 * Computes physically accurate 2D magnetic dipole field vector (Bx, By)
 * from one or more bar magnets modeled as north (+q) and south (-q) pole pairs.
 * Field lines exit North (+) and enter South (-).
 */
export function computeMagneticField(
  px: number,
  py: number,
  magnets: BarMagnetState[]
): { bx: number; by: number; mag: number } {
  let bx = 0;
  let by = 0;
  const softeningSq = 480;
  for (const m of magnets) {
    const { nx, ny, sx, sy } = getMagnetPoles(m);
    const dnx = px - nx;
    const dny = py - ny;
    const rn2 = dnx * dnx + dny * dny + softeningSq;
    const rn3 = rn2 * Math.sqrt(rn2);
    bx += dnx / rn3;
    by += dny / rn3;

    const dsx = px - sx;
    const dsy = py - sy;
    const rs2 = dsx * dsx + dsy * dsy + softeningSq;
    const rs3 = rs2 * Math.sqrt(rs2);
    bx -= dsx / rs3;
    by -= dsy / rs3;
  }
  const mag = Math.hypot(bx, by);
  return { bx, by, mag };
}

/**
 * Computes net magnetic interaction force on magnet B caused by magnet A
 * by summing pairwise pole-to-pole Coulomb-like magnetic interactions.
 * Like poles (N-N, S-S) repel; opposite poles (N-S, S-N) attract.
 */
export function computeMagnetPairForce(
  a: BarMagnetState,
  b: BarMagnetState
): { fx: number; fy: number; strength: number; mode: 'attract' | 'repel' | 'neutral' } {
  const pa = getMagnetPoles(a);
  const pb = getMagnetPoles(b);
  const pairs: Array<[number, number, number, number, number]> = [
    [pa.nx, pa.ny, pb.nx, pb.ny, 1],
    [pa.sx, pa.sy, pb.sx, pb.sy, 1],
    [pa.nx, pa.ny, pb.sx, pb.sy, -1],
    [pa.sx, pa.sy, pb.nx, pb.ny, -1],
  ];

  let fx = 0;
  let fy = 0;
  const softSq = 1200;
  const k = 380000;

  for (const [ax, ay, bx, by, sign] of pairs) {
    const dx = bx - ax;
    const dy = by - ay;
    const r2 = dx * dx + dy * dy + softSq;
    const r = Math.sqrt(r2);
    const f = (sign * k) / (r2 * r);
    fx += dx * f;
    fy += dy * f;
  }

  const cdx = b.x - a.x;
  const cdy = b.y - a.y;
  const cdist = Math.hypot(cdx, cdy) || 1;
  const radial = (fx * cdx + fy * cdy) / cdist;
  const strength = Math.hypot(fx, fy);

  let mode: 'attract' | 'repel' | 'neutral' = 'neutral';
  if (Math.abs(radial) > 0.14) {
    mode = radial > 0 ? 'repel' : 'attract';
  }
  return { fx, fy, strength, mode };
}

/**
 * Renders our realistic illustrated laboratory bar magnet sprite (bar_magnet_lab.png)
 * with soft drop shadow, Science View pole field halos, and crisp highlight ring.
 */
export function drawBarMagnet(
  ctx: CanvasRenderingContext2D,
  m: BarMagnetState,
  opts?: {
    highlight?: boolean;
    label?: string;
    scienceView?: boolean;
    simTime?: number;
  }
): void {
  const { x, y, angle, halfLen, halfThick } = m;
  const w = halfLen * 2;
  const h = halfThick * 2;
  const magnetImg = getWorkbenchImage('assets/sprites/bar_magnet_lab.png');

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Subtle field aura in Science View
  if (opts?.scienceView) {
    const pulse = 1 + Math.sin((opts.simTime ?? 0) * 3.5) * 0.04;
    const gN = ctx.createRadialGradient(halfLen * 0.72, 0, 6, halfLen * 0.72, 0, halfLen * 0.95 * pulse);
    gN.addColorStop(0, 'rgba(255, 92, 110, 0.34)');
    gN.addColorStop(1, 'rgba(255, 92, 110, 0)');
    ctx.fillStyle = gN;
    ctx.beginPath();
    ctx.arc(halfLen * 0.72, 0, halfLen * 0.95 * pulse, 0, Math.PI * 2);
    ctx.fill();

    const gS = ctx.createRadialGradient(-halfLen * 0.72, 0, 6, -halfLen * 0.72, 0, halfLen * 0.95 * pulse);
    gS.addColorStop(0, 'rgba(56, 178, 255, 0.34)');
    gS.addColorStop(1, 'rgba(56, 178, 255, 0)');
    ctx.fillStyle = gS;
    ctx.beginPath();
    ctx.arc(-halfLen * 0.72, 0, halfLen * 0.95 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drop shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 6;

  if (magnetImg.complete && magnetImg.naturalWidth > 0) {
    // Source trim: x0:14, y0:28, w:484, h:194 (cobalt-blue S left, crimson-red N right)
    ctx.drawImage(magnetImg, 14, 28, 484, 194, -halfLen, -halfThick, w, h);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    if (opts?.highlight) {
      drawRoundRect(ctx, -halfLen - 2, -halfThick - 2, w + 4, h + 4, 10);
      ctx.strokeStyle = '#ffd27d';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else {
    // Clean fallback while image loads
    ctx.shadowBlur = 0;
    drawRoundRect(ctx, -halfLen, -halfThick, w, h, 8);
    ctx.fillStyle = '#1f74c7';
    ctx.fill();
    ctx.fillStyle = '#d93248';
    ctx.fillRect(0, -halfThick, halfLen, h);
    ctx.strokeStyle = opts?.highlight ? '#ffd27d' : '#d6e9fa';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  ctx.restore();

  if (opts?.label) {
    ctx.save();
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    const tw = ctx.measureText(opts.label).width;
    drawRoundRect(ctx, x - tw * 0.5 - 8, y + halfThick + 10, tw + 16, 22, 6);
    ctx.fillStyle = 'rgba(7, 21, 37, 0.88)';
    ctx.fill();
    ctx.fillStyle = '#eef7ff';
    ctx.textAlign = 'center';
    ctx.fillText(opts.label, x, y + halfThick + 25);
    ctx.restore();
  }
}

/**
 * Draws mathematically traced 2D magnetic field streamlines around one or more magnets
 * using RK2 integration from North poles toward South poles, with directional arrowheads.
 */
export function drawMagneticFieldLines(
  ctx: CanvasRenderingContext2D,
  magnets: BarMagnetState[],
  vw: number,
  vh: number,
  simTime = 0,
  alpha = 0.72
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const seedsPerPole = 10;
  const stepSize = 8;
  const maxSteps = 120;

  for (const m of magnets) {
    const { nx, ny } = getMagnetPoles(m);
    for (let i = 0; i < seedsPerPole; i++) {
      const a = m.angle + ((i + 0.5) / seedsPerPole) * Math.PI * 2;
      let x = nx + Math.cos(a) * 18;
      let y = ny + Math.sin(a) * 18;

      const pts: Array<{ x: number; y: number }> = [{ x, y }];
      for (let step = 0; step < maxSteps; step++) {
        const f1 = computeMagneticField(x, y, magnets);
        if (f1.mag < 1e-9) break;
        const ux1 = f1.bx / f1.mag;
        const uy1 = f1.by / f1.mag;

        const mx = x + ux1 * (stepSize * 0.5);
        const my = y + uy1 * (stepSize * 0.5);
        const f2 = computeMagneticField(mx, my, magnets);
        if (f2.mag < 1e-9) break;
        const ux2 = f2.bx / f2.mag;
        const uy2 = f2.by / f2.mag;

        x += ux2 * stepSize;
        y += uy2 * stepSize;
        pts.push({ x, y });

        if (x < -40 || x > vw + 40 || y < -40 || y > vh + 40) break;

        let reachedSouth = false;
        for (const om of magnets) {
          const op = getMagnetPoles(om);
          if (Math.hypot(x - op.sx, y - op.sy) < 18) {
            pts.push({ x: op.sx, y: op.sy });
            reachedSouth = true;
            break;
          }
        }
        if (reachedSouth) break;
      }

      if (pts.length < 4) continue;

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let p = 1; p < pts.length; p++) {
        ctx.lineTo(pts[p].x, pts[p].y);
      }
      ctx.strokeStyle = `rgba(92, 232, 255, ${alpha * 0.72})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -(simTime * 22);
      ctx.stroke();
      ctx.setLineDash([]);

      const midIdx = Math.floor(pts.length * 0.45);
      if (midIdx > 1 && midIdx < pts.length - 1) {
        const p0 = pts[midIdx - 1];
        const p1 = pts[midIdx];
        const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        ctx.save();
        ctx.translate(p1.x, p1.y);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-5, -4.5);
        ctx.lineTo(-5, 4.5);
        ctx.closePath();
        ctx.fillStyle = `rgba(255, 210, 125, ${alpha})`;
        ctx.fill();
        ctx.restore();
      }
    }
  }

  ctx.restore();
}

/**
 * Draws our realistic illustrated brass scientific laboratory compass (compass_housing.png)
 * with a gleaming physics-driven magnetized needle centered accurately on the sapphire dial.
 */
export function drawLabCompass(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  needleAngle: number,
  highlighted = false
): void {
  const compassImg = getWorkbenchImage('assets/sprites/compass_housing.png');

  ctx.save();
  ctx.translate(x, y);

  if (highlighted) {
    ctx.beginPath();
    ctx.arc(0, 0, radius + 9, 0, Math.PI * 2);
    ctx.strokeStyle = '#38e0f5';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  if (compassImg.complete && compassImg.naturalWidth > 0) {
    // In compass_housing.png (512x512): body is x:124..387, y:151..414 (dial center = 255.5, 282.5, outer radius = 131.5)
    // Scale so outer bezel radius (131.5px) maps to (radius + 6)
    const scale = (radius + 6) / 131.5;
    const drawW = 512 * scale;
    const drawH = 512 * scale;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
    ctx.drawImage(compassImg, -255.5 * scale, -282.5 * scale, drawW, drawH);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, radius + 4, 0, Math.PI * 2);
    ctx.fillStyle = '#c99436';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, radius - 2, 0, Math.PI * 2);
    ctx.fillStyle = '#0d2642';
    ctx.fill();
  }

  // Magnetized compass needle (red North-seeking tip points along local field direction)
  ctx.save();
  ctx.rotate(needleAngle);

  const nLen = radius * 0.72;
  // Subtle needle shadow
  ctx.beginPath();
  ctx.moveTo(nLen, 2);
  ctx.lineTo(0, -4.5);
  ctx.lineTo(-nLen, 2);
  ctx.lineTo(0, 8.5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();

  // Red North-pointing half
  ctx.beginPath();
  ctx.moveTo(nLen, 0);
  ctx.lineTo(0, -6);
  ctx.lineTo(0, 6);
  ctx.closePath();
  ctx.fillStyle = '#ff4d61';
  ctx.fill();
  ctx.strokeStyle = '#ffd6dc';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Silver-white South-pointing half
  ctx.beginPath();
  ctx.moveTo(-nLen, 0);
  ctx.lineTo(0, -6);
  ctx.lineTo(0, 6);
  ctx.closePath();
  ctx.fillStyle = '#e6f3ff';
  ctx.fill();
  ctx.strokeStyle = '#7ba1c2';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Brass center jewel pivot pin
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd27d';
  ctx.fill();
  ctx.strokeStyle = '#6e4910';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * Draws a realistic illustrated material sample sprite for the Magnetic Materials Lab.
 */
export function drawMagneticMaterialSample(
  ctx: CanvasRenderingContext2D,
  sample: MagneticMaterialSample,
  x: number,
  y: number,
  w: number,
  h: number,
  highlighted = false,
  tiltAngle = 0
): void {
  const row1 = getWorkbenchImage('assets/sprites/mag_samples_row1_4x1.png');
  const row2 = getWorkbenchImage('assets/sprites/mag_samples_row2_4x1.png');
  const glass = getWorkbenchImage('assets/sprites/charged_glass_rod.png');

  ctx.save();
  ctx.translate(x, y);
  if (tiltAngle !== 0) ctx.rotate(tiltAngle);

  ctx.shadowColor = highlighted ? 'rgba(66, 232, 157, 0.5)' : 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = highlighted ? 14 : 8;
  ctx.shadowOffsetY = 4;

  if (sample.spriteSheet === 'row1' && row1.complete && row1.naturalWidth > 0) {
    // 4x1 strip of 256x256 cells
    const sx = sample.spriteIndex * 256;
    const drawSize = Math.max(w, h) * 0.9;
    ctx.drawImage(row1, sx, 24, 256, 232, -drawSize * 0.5, -drawSize * 0.45, drawSize, drawSize * 0.9);
  } else if (sample.spriteSheet === 'row2' && row2.complete && row2.naturalWidth > 0) {
    // 4x1 strip of 512x512 cells (content sits nicely in lower-center of each cell)
    const sx = sample.spriteIndex * 512;
    const drawSize = Math.max(w, h) * 0.96;
    ctx.drawImage(row2, sx + 48, 220, 416, 292, -drawSize * 0.52, -drawSize * 0.38, drawSize * 1.04, drawSize * 0.74);
  } else if (sample.spriteSheet === 'glass' && glass.complete && glass.naturalWidth > 0) {
    ctx.drawImage(glass, 40, 0, 432, 32, -w * 0.62, -13, w * 1.24, 26);
  } else {
    drawRoundRect(ctx, -w * 0.45, -h * 0.38, w * 0.9, h * 0.76, 8);
    ctx.fillStyle = sample.colorMid;
    ctx.fill();
    ctx.strokeStyle = sample.stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws realistic illustrated industrial transport containers from industrial_containers_4x1.png.
 * index 0 = Iron Sensor Crate, 1 = Polarized Magnet Pod [N | S], 2 = Aluminum Shielding Case
 */
export function drawIndustrialContainer(
  ctx: CanvasRenderingContext2D,
  frameIdx: 0 | 1 | 2,
  x: number,
  y: number,
  w = 148,
  h = 104
): void {
  const sheet = getWorkbenchImage('assets/sprites/industrial_containers_4x1.png');
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;
  if (sheet.complete && sheet.naturalWidth > 0) {
    const sx = frameIdx * 256;
    ctx.drawImage(sheet, sx + 6, 76, 244, 176, -w * 0.5, -h * 0.5, w, h);
  } else {
    drawRoundRect(ctx, -w * 0.5, -h * 0.5, w, h, 10);
    ctx.fillStyle = frameIdx === 2 ? '#9bb2c7' : '#485666';
    ctx.fill();
  }
  ctx.restore();
}
