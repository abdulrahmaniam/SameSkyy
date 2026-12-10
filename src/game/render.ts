import type { Entity, Palette } from './types';
import type { Game } from './game';
import type { Level } from './level';
import { clamp, easeOutCubic } from './utils';

const W = 360;
const H = 640;

const MENU_PALETTE: Palette = {
  skyTop: '#05040f',
  skyBottom: '#191033',
  hillFar: '#241a46',
  hillNear: '#100a22',
  ground: '#1d1836',
  groundTop: '#6be7ff',
  accent: '#ff6b9d',
  hazard: '#ff4d6d',
  moon: '#ffd166',
};

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  alpha: number;
}

const STARS: Star[] = Array.from({ length: 90 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H * 0.85,
  r: Math.random() * 1.2 + 0.35,
  phase: Math.random() * Math.PI * 2,
  speed: Math.random() * 1.4 + 0.4,
  alpha: Math.random() * 0.5 + 0.35,
}));

let darkCanvas: HTMLCanvasElement | null = null;
function getDarkCanvas(): CanvasRenderingContext2D | null {
  if (!darkCanvas) {
    darkCanvas = document.createElement('canvas');
    darkCanvas.width = W;
    darkCanvas.height = H;
  }
  return darkCanvas.getContext('2d');
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number, points = 5, innerRatio = 0.45): void {
  const inner = outer * innerRatio;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const angle = (Math.PI / points) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawStars(ctx: CanvasRenderingContext2D, time: number, alphaScale = 1): void {
  for (const star of STARS) {
    const twinkle = 0.5 + 0.5 * Math.sin(time * star.speed + star.phase);
    ctx.globalAlpha = star.alpha * (0.45 + twinkle * 0.55) * alphaScale;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
    if (star.r > 1.2) {
      ctx.globalAlpha *= 0.5;
      ctx.fillStyle = '#9fe9ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawMoon(ctx: CanvasRenderingContext2D, palette: Palette, x: number, y: number, radius: number, time: number): void {
  ctx.save();
  const pulse = 0.9 + Math.sin(time * 0.8) * 0.08;
  ctx.shadowColor = palette.moon;
  ctx.shadowBlur = 36 * pulse;
  ctx.fillStyle = palette.moon;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = '#6b5a2a';
  ctx.beginPath();
  ctx.arc(x - radius * 0.3, y - radius * 0.1, radius * 0.22, 0, Math.PI * 2);
  ctx.arc(x + radius * 0.25, y + radius * 0.25, radius * 0.16, 0, Math.PI * 2);
  ctx.arc(x + radius * 0.1, y - radius * 0.4, radius * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHills(ctx: CanvasRenderingContext2D, palette: Palette, time: number, baseY: number, amplitude: number, color: string, speed: number, offset: number): void {
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W + 8; x += 8) {
    const y =
      baseY +
      Math.sin(x * 0.012 + time * speed + offset) * amplitude +
      Math.sin(x * 0.031 + time * speed * 0.6 + offset * 2) * amplitude * 0.35;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawAurora(ctx: CanvasRenderingContext2D, time: number, colorA: string, colorB: string): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let band = 0; band < 3; band += 1) {
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 10) {
      const y =
        90 +
        band * 44 +
        Math.sin(x * 0.014 + time * 0.22 + band) * 26 +
        Math.sin(x * 0.03 - time * 0.15 + band * 2) * 12;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band % 2 === 0 ? colorA : colorB;
    ctx.globalAlpha = 0.055 + band * 0.01;
    ctx.lineWidth = 26 - band * 4;
    ctx.lineCap = 'round';
    ctx.shadowColor = band % 2 === 0 ? colorA : colorB;
    ctx.shadowBlur = 24;
    ctx.stroke();
  }
  ctx.restore();
}

function drawBackground(ctx: CanvasRenderingContext2D, palette: Palette, time: number, variant: number): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, palette.skyTop);
  gradient.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  if (variant === 3) {
    drawAurora(ctx, time, '#6be7ff', '#ff6b9d');
  } else if (variant === 9) {
    drawAurora(ctx, time * 0.6, '#ff6b9d', '#6be7ff');
  }

  drawStars(ctx, time);

  if (variant === 3) {
    // Storm clouds.
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#071019';
    for (let i = 0; i < 5; i += 1) {
      const x = ((i * 97 + time * 7) % (W + 120)) - 60;
      const y = 70 + (i % 3) * 28;
      ctx.beginPath();
      ctx.ellipse(x, y, 70, 24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const moonX = variant === 9 ? 250 : 292;
  const moonY = variant === 9 ? 78 : 92;
  drawMoon(ctx, palette, moonX, moonY, variant === 9 ? 34 : 26, time);

  drawHills(ctx, palette, time, 470, 26, palette.hillFar, 0.08, 0.5);
  drawHills(ctx, palette, time, 535, 20, palette.hillNear, 0.12, 2.2);

  // A thin horizon glow.
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = palette.groundTop;
  ctx.shadowColor = palette.groundTop;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(0, 548);
  ctx.lineTo(W, 548);
  ctx.stroke();
  ctx.restore();
}

function drawWind(ctx: CanvasRenderingContext2D, level: Level, time: number): void {
  if (level.index === 3) {
    const wind = level.wind[0]?.ax ?? 0;
    ctx.save();
    ctx.strokeStyle = '#bdefff';
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.22;
    for (let i = 0; i < 26; i += 1) {
      const base = (i * 53 + time * (70 + Math.abs(wind))) % (W + 80);
      const x = wind >= 0 ? base - 40 : W + 40 - base;
      const y = 30 + ((i * 37) % 500);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (wind >= 0 ? 24 : -24), y + 1);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (level.index === 6) {
    // Conveyor belts: little arrows crawling left.
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 2;
    for (let belt = 0; belt < 2; belt += 1) {
      const start = belt === 0 ? 84 : 224;
      const width = belt === 0 ? 92 : 92;
      for (let i = 0; i < 5; i += 1) {
        const x = start + ((i * 22 - time * 38) % width + width) % width;
        ctx.beginPath();
        ctx.moveTo(x + 6, 585);
        ctx.lineTo(x, 590);
        ctx.lineTo(x + 6, 595);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawSign(ctx: CanvasRenderingContext2D, entity: Entity, palette: Palette): void {
  if (!entity.label) return;
  const text = entity.label;
  ctx.save();
  ctx.font = '7px "Press Start 2P", monospace';
  const textWidth = ctx.measureText(text).width;
  const padding = 6;
  const plaqueW = Math.min(W - 16, textWidth + padding * 2);
  const plaqueH = 16;
  const px = clamp(entity.x + 4 - plaqueW / 2, 8, W - plaqueW - 8);
  const py = entity.y - 14;

  // Post
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(entity.x + 4, entity.y + 8);
  ctx.lineTo(entity.x + 4, Math.min(entity.y + 30, py + plaqueH));
  ctx.stroke();

  // Plaque
  ctx.fillStyle = 'rgba(10,8,20,0.82)';
  ctx.strokeStyle = `${palette.accent}66`;
  ctx.lineWidth = 1;
  roundRect(ctx, px, py, plaqueW, plaqueH, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f4eefc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, px + plaqueW / 2, py + plaqueH / 2 + 0.5);
  ctx.restore();
}

function drawSolid(ctx: CanvasRenderingContext2D, entity: Entity, palette: Palette, time: number): void {
  if (entity.solidKind === 'fake') {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = palette.ground;
    roundRect(ctx, entity.x, entity.y, entity.w, entity.h, 3);
    ctx.fill();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = palette.hazard;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (entity.solidKind === 'hidden' && !entity.revealed) {
    ctx.save();
    ctx.globalAlpha = 0.08 + Math.sin(time * 3) * 0.03;
    ctx.fillStyle = palette.groundTop;
    roundRect(ctx, entity.x, entity.y, entity.w, entity.h, 3);
    ctx.fill();
    ctx.restore();
    return;
  }

  const shake = entity.state === 'shaking' ? Math.sin(time * 70) * 1.5 : 0;
  const x = entity.x + shake;
  const y = entity.y;
  const isSmall = entity.h <= 14;

  ctx.save();
  if (entity.solidKind === 'moving') {
    ctx.shadowColor = palette.accent;
    ctx.shadowBlur = 10;
  }

  ctx.fillStyle = palette.ground;
  roundRect(ctx, x, y, entity.w, entity.h, isSmall ? 3 : 5);
  ctx.fill();

  // Top edge glow.
  ctx.shadowColor = palette.groundTop;
  ctx.shadowBlur = isSmall ? 6 : 9;
  ctx.strokeStyle = palette.groundTop;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 3, y + 1);
  ctx.lineTo(x + entity.w - 3, y + 1);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 0.5, y + 0.5, entity.w - 1, entity.h - 1, isSmall ? 3 : 5);
  ctx.stroke();

  if (entity.solidKind === 'falling' || entity.solidKind === 'crumble') {
    ctx.strokeStyle = `${palette.hazard}88`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + entity.w * 0.25, y + 2);
    ctx.lineTo(x + entity.w * 0.4, y + entity.h * 0.5);
    ctx.lineTo(x + entity.w * 0.32, y + entity.h - 2);
    ctx.moveTo(x + entity.w * 0.7, y + 2);
    ctx.lineTo(x + entity.w * 0.6, y + entity.h * 0.55);
    ctx.stroke();
  }

  if (entity.solidKind === 'moving') {
    ctx.fillStyle = `${palette.accent}bb`;
    ctx.beginPath();
    ctx.arc(x + entity.w / 2, y + entity.h / 2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSpike(ctx: CanvasRenderingContext2D, entity: Entity, palette: Palette): void {
  const count = Math.max(1, Math.round(entity.w / 9));
  const step = entity.w / count;
  ctx.save();
  ctx.shadowColor = palette.hazard;
  ctx.shadowBlur = 8;
  ctx.fillStyle = palette.hazard;
  ctx.beginPath();
  for (let i = 0; i < count; i += 1) {
    const x0 = entity.x + i * step;
    if (entity.dir === 'down') {
      ctx.moveTo(x0, entity.y);
      ctx.lineTo(x0 + step / 2, entity.y + entity.h);
      ctx.lineTo(x0 + step, entity.y);
    } else {
      ctx.moveTo(x0, entity.y + entity.h);
      ctx.lineTo(x0 + step / 2, entity.y);
      ctx.lineTo(x0 + step, entity.y + entity.h);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < count; i += 1) {
    const x0 = entity.x + i * step;
    ctx.beginPath();
    ctx.moveTo(x0 + step / 2, entity.y + 1);
    ctx.lineTo(x0 + step / 2 - 1.5, entity.y + entity.h * 0.55);
    ctx.lineTo(x0 + step / 2 + 1.5, entity.y + entity.h * 0.55);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSaw(ctx: CanvasRenderingContext2D, entity: Entity, palette: Palette): void {
  const cx = entity.x + entity.w / 2;
  const cy = entity.y + entity.h / 2;
  const r = entity.radius ?? entity.w / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(entity.angle ?? 0);
  ctx.shadowColor = palette.hazard;
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#2a2233';
  ctx.strokeStyle = palette.hazard;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = palette.hazard;
  for (let i = 0; i < 8; i += 1) {
    const a = (Math.PI / 4) * i;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.18) * r, Math.sin(a - 0.18) * r);
    ctx.lineTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6));
    ctx.lineTo(Math.cos(a + 0.18) * r, Math.sin(a + 0.18) * r);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a2233';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrusher(ctx: CanvasRenderingContext2D, entity: Entity, palette: Palette): void {
  const slam = entity.state === 'slam';
  ctx.save();
  if (slam) {
    ctx.shadowColor = palette.hazard;
    ctx.shadowBlur = 18;
  }
  ctx.fillStyle = '#211b2c';
  roundRect(ctx, entity.x, entity.y, entity.w, entity.h, 5);
  ctx.fill();
  ctx.strokeStyle = palette.hazard;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Warning teeth at the bottom.
  ctx.fillStyle = slam ? '#ff4d6d' : '#b98b2e';
  for (let x = entity.x + 4; x < entity.x + entity.w - 4; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, entity.y + entity.h - 2);
    ctx.lineTo(x + 5, entity.y + entity.h + 7);
    ctx.lineTo(x + 10, entity.y + entity.h - 2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(entity.x + 5, entity.y + 8);
  ctx.lineTo(entity.x + entity.w - 5, entity.y + 8);
  ctx.moveTo(entity.x + 5, entity.y + 16);
  ctx.lineTo(entity.x + entity.w - 5, entity.y + 16);
  ctx.stroke();
  ctx.restore();
}

function drawLaser(ctx: CanvasRenderingContext2D, entity: Entity, palette: Palette, time: number): void {
  const vertical = entity.h > entity.w;
  const cx = entity.x + entity.w / 2;
  const cy = entity.y + entity.h / 2;
  ctx.save();
  if (entity.active) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `${palette.hazard}55`;
    ctx.lineWidth = 12;
    ctx.shadowColor = palette.hazard;
    ctx.shadowBlur = 22;
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(cx, entity.y);
      ctx.lineTo(cx, entity.y + entity.h);
    } else {
      ctx.moveTo(entity.x, cy);
      ctx.lineTo(entity.x + entity.w, cy);
    }
    ctx.stroke();

    ctx.strokeStyle = '#fff4f6';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(cx, entity.y);
      ctx.lineTo(cx, entity.y + entity.h);
    } else {
      ctx.moveTo(entity.x, cy);
      ctx.lineTo(entity.x + entity.w, cy);
    }
    ctx.stroke();
  } else if (entity.state === 'warning') {
    const pulse = 0.25 + 0.25 * Math.sin(time * 18);
    ctx.strokeStyle = `rgba(255,77,109,${pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(cx, entity.y);
      ctx.lineTo(cx, entity.y + entity.h);
    } else {
      ctx.moveTo(entity.x, cy);
      ctx.lineTo(entity.x + entity.w, cy);
    }
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(255,77,109,0.12)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 10]);
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(cx, entity.y);
      ctx.lineTo(cx, entity.y + entity.h);
    } else {
      ctx.moveTo(entity.x, cy);
      ctx.lineTo(entity.x + entity.w, cy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawArrow(ctx: CanvasRenderingContext2D, entity: Entity, palette: Palette): void {
  const cx = entity.x + entity.w / 2;
  const cy = entity.y + entity.h / 2;
  let angle = 0;
  if (entity.dir === 'left') angle = Math.PI;
  else if (entity.dir === 'down') angle = Math.PI / 2;
  else if (entity.dir === 'up') angle = -Math.PI / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.shadowColor = palette.hazard;
  ctx.shadowBlur = 8;
  ctx.fillStyle = palette.hazard;
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(-14, 0);
  ctx.stroke();
  ctx.restore();
}

function drawEmitter(ctx: CanvasRenderingContext2D, entity: Entity, palette: Palette): void {
  ctx.save();
  ctx.fillStyle = '#2a2233';
  roundRect(ctx, entity.x, entity.y, entity.w, entity.h, 3);
  ctx.fill();
  ctx.strokeStyle = palette.hazard;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = palette.hazard;
  ctx.beginPath();
  ctx.arc(entity.x + entity.w / 2, entity.y + entity.h / 2, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSpring(ctx: CanvasRenderingContext2D, entity: Entity, time: number): void {
  ctx.save();
  const pulse = 0.6 + 0.4 * Math.sin(time * 4);
  ctx.shadowColor = '#6be7ff';
  ctx.shadowBlur = 16 * pulse;
  ctx.fillStyle = '#6be7ff';
  roundRect(ctx, entity.x, entity.y + 4, entity.w, entity.h - 4, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(5,5,15,0.55)';
  ctx.beginPath();
  ctx.moveTo(entity.x + 7, entity.y + 10);
  ctx.lineTo(entity.x + entity.w / 2, entity.y + 5);
  ctx.lineTo(entity.x + entity.w - 7, entity.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFlower(ctx: CanvasRenderingContext2D, entity: Entity, time: number): void {
  const cx = entity.x + entity.w / 2;
  const cy = entity.y + entity.h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(time * 1.5) * 0.08);
  ctx.strokeStyle = '#5cbf7a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(0, 0);
  ctx.stroke();
  ctx.fillStyle = '#ff6b9d';
  for (let i = 0; i < 5; i += 1) {
    const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 4, Math.sin(a) * 4, 3.5, 2.5, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGoal(ctx: CanvasRenderingContext2D, entity: Entity, palette: Palette, time: number): void {
  const cx = entity.x + entity.w / 2;
  const cy = entity.y + entity.h / 2;
  if (entity.label === 'guide') {
    drawGuide(ctx, cx - 9, entity.y + entity.h - 30, -1, time, palette, 1.05);
    ctx.save();
    ctx.globalAlpha = 0.7 + Math.sin(time * 2.5) * 0.2;
    ctx.fillStyle = palette.accent;
    starPath(ctx, cx, entity.y - 8, 7, 5, 0.45);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.save();
  const pulse = 0.85 + Math.sin(time * 2.2) * 0.12;
  ctx.translate(cx, cy);
  ctx.shadowColor = palette.accent;
  ctx.shadowBlur = 24 * pulse;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, entity.w * 0.46, entity.h * 0.48, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.18;
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.ellipse(0, 0, entity.w * 0.6, entity.h * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = palette.moon;
  starPath(ctx, 0, 0, 9 * pulse, 5, 0.45);
  ctx.fill();

  // Orbiting sparkles.
  for (let i = 0; i < 5; i += 1) {
    const a = time * 1.7 + (Math.PI * 2 * i) / 5;
    const rx = Math.cos(a) * entity.w * 0.58;
    const ry = Math.sin(a) * entity.h * 0.58;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : palette.moon;
    ctx.globalAlpha = 0.5 + Math.sin(time * 3 + i) * 0.3;
    ctx.beginPath();
    ctx.arc(rx, ry, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  time: number,
  palette: Palette,
  scale = 1,
): void {
  const w = 18;
  const h = 26;
  const run = Math.sin(time * 12);
  ctx.save();
  ctx.translate(x + w / 2, y + h);
  ctx.scale(facing * scale, scale);

  // Shadow
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.ellipse(0, 2, 10, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Legs
  ctx.strokeStyle = '#2b1b2f';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3, -8);
  ctx.lineTo(-4 + run * 2, -1);
  ctx.moveTo(3, -8);
  ctx.lineTo(4 - run * 2, -1);
  ctx.stroke();

  // Body
  ctx.fillStyle = palette.accent;
  roundRect(ctx, -7, -21, 14, 14, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, -5, -19, 4, 6, 2);
  ctx.fill();

  // Scarf
  ctx.fillStyle = '#6be7ff';
  roundRect(ctx, -7, -22, 14, 4, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(5, -20);
  ctx.lineTo(12 + Math.sin(time * 6) * 2, -17);
  ctx.lineTo(5, -16);
  ctx.closePath();
  ctx.fill();

  // Head
  ctx.fillStyle = '#ffd9c0';
  ctx.beginPath();
  ctx.arc(0, -28, 8, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = '#2b1b2f';
  ctx.beginPath();
  ctx.arc(0, -30, 8.2, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-7, -27, 2.5, 5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#22162a';
  ctx.beginPath();
  ctx.arc(-3, -27.5, 1.15, 0, Math.PI * 2);
  ctx.arc(3, -27.5, 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(-3.3, -28, 0.35, 0, Math.PI * 2);
  ctx.arc(2.7, -28, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.strokeStyle = '#8f4b57';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, -25, 2.4, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Cheek
  ctx.fillStyle = 'rgba(255,107,157,0.35)';
  ctx.beginPath();
  ctx.arc(-5, -25, 1.8, 0, Math.PI * 2);
  ctx.arc(5, -25, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawGuide(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  time: number,
  palette: Palette,
  scale = 1,
): void {
  const w = 18;
  const h = 28;
  ctx.save();
  ctx.translate(x + w / 2, y + h);
  ctx.scale(facing * scale, scale);

  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.ellipse(0, 2, 10, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Legs
  ctx.strokeStyle = '#241b30';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3, -8);
  ctx.lineTo(-4, -1);
  ctx.moveTo(3, -8);
  ctx.lineTo(4, -1);
  ctx.stroke();

  // Body
  ctx.fillStyle = '#3b2b55';
  roundRect(ctx, -7, -22, 14, 15, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(107,231,255,0.25)';
  roundRect(ctx, -5, -20, 4, 7, 2);
  ctx.fill();

  // Scarf
  ctx.fillStyle = palette.accent;
  roundRect(ctx, -7, -23, 14, 4, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(5, -21);
  ctx.lineTo(13 + Math.sin(time * 4) * 2, -18);
  ctx.lineTo(5, -17);
  ctx.closePath();
  ctx.fill();

  // Head
  ctx.fillStyle = '#e8b98f';
  ctx.beginPath();
  ctx.arc(0, -29, 8, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = '#241b30';
  ctx.beginPath();
  ctx.arc(0, -31, 8.2, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-6, -28, 2.2, 4.5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#1a1220';
  ctx.beginPath();
  ctx.arc(-3, -28.5, 1.1, 0, Math.PI * 2);
  ctx.arc(3, -28.5, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.strokeStyle = '#7a463c';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, -26, 2.2, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // A little star in the guide's hand.
  ctx.fillStyle = palette.moon;
  ctx.shadowColor = palette.moon;
  ctx.shadowBlur = 8;
  starPath(ctx, 9, -16, 3.2, 5, 0.45);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, game: Game): void {
  game.particles.draw(ctx);
}

function drawDarkness(ctx: CanvasRenderingContext2D, level: Level, game: Game): void {
  if (level.darkness <= 0) return;
  const dctx = getDarkCanvas();
  if (!dctx) return;

  dctx.clearRect(0, 0, W, H);
  dctx.fillStyle = `rgba(0,0,0,${level.darkness})`;
  dctx.fillRect(0, 0, W, H);
  dctx.globalCompositeOperation = 'destination-out';

  const punch = (x: number, y: number, radius: number, strength = 1): void => {
    const gradient = dctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(0,0,0,${strength})`);
    gradient.addColorStop(0.45, `rgba(0,0,0,${strength * 0.92})`);
    gradient.addColorStop(0.75, `rgba(0,0,0,${strength * 0.35})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = gradient;
    dctx.beginPath();
    dctx.arc(x, y, radius, 0, Math.PI * 2);
    dctx.fill();
  };

  punch(game.player.centerX, game.player.centerY, 98);
  for (const entity of level.entities) {
    if (entity.kind === 'light') {
      punch(entity.x, entity.y, entity.radius ?? 60, 0.9);
    }
  }
  if (level.goal) {
    punch(level.goal.x + level.goal.w / 2, level.goal.y + level.goal.h / 2, 52, 0.9);
  }

  dctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(darkCanvas!, 0, 0);

  // Soft additive light glows.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const entity of level.entities) {
    if (entity.kind === 'light') {
      const r = entity.radius ?? 60;
      const g = ctx.createRadialGradient(entity.x, entity.y, 0, entity.x, entity.y, r);
      g.addColorStop(0, `${entity.color ?? '#ffd166'}22`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(entity.x, entity.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawGlitch(ctx: CanvasRenderingContext2D, level: Level, time: number): void {
  if (level.glitch <= 0) return;
  const strength = clamp(level.glitch * 1.6, 0, 1);
  ctx.save();
  ctx.globalAlpha = strength * 0.55;
  for (let i = 0; i < 6; i += 1) {
    const sy = Math.floor(Math.random() * H);
    const sh = Math.floor(4 + Math.random() * 18);
    const dx = (Math.random() - 0.5) * 22 * strength;
    ctx.drawImage(ctx.canvas, 0, sy, W, sh, dx, sy, W, sh);
  }
  ctx.globalAlpha = strength * 0.18;
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#6be7ff' : '#ff6b9d';
    ctx.fillRect(0, (time * 70 + i * 90) % H, W, 2);
  }
  ctx.restore();
}

function drawVignette(ctx: CanvasRenderingContext2D): void {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.78);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawMenuScene(ctx: CanvasRenderingContext2D, game: Game): void {
  const time = game.time;
  drawBackground(ctx, MENU_PALETTE, time, 10);
  drawAurora(ctx, time * 0.5, '#ff6b9d', '#6be7ff');

  // Floating platforms and two tiny characters on separate paths.
  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = 'rgba(12,9,24,0.92)';
  roundRect(ctx, 62, 356, 92, 10, 4);
  ctx.fill();
  roundRect(ctx, 220, 326, 92, 10, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(107,231,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(66, 357);
  ctx.lineTo(150, 357);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,107,157,0.5)';
  ctx.beginPath();
  ctx.moveTo(224, 327);
  ctx.lineTo(308, 327);
  ctx.stroke();

  drawPlayer(ctx, 100, 330, 1, time, MENU_PALETTE, 1.15);
  drawGuide(ctx, 258, 298, -1, time, MENU_PALETTE, 1.15);

  // A little bridge of stars between the platforms.
  for (let i = 0; i < 7; i += 1) {
    const t = i / 6;
    const x = 155 + t * 70;
    const y = 342 - Math.sin(t * Math.PI) * 22;
    const pulse = 0.4 + 0.6 * Math.sin(time * 2 + i);
    ctx.globalAlpha = 0.35 + pulse * 0.5;
    ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#ff6b9d';
    starPath(ctx, x, y, 2.4 + pulse * 1.4, 5, 0.45);
    ctx.fill();
  }
  ctx.restore();

  // Floating stars.
  ctx.save();
  for (let i = 0; i < 9; i += 1) {
    const x = 40 + ((i * 41 + time * 8) % 280);
    const y = 420 - ((time * 16 + i * 47) % 180);
    ctx.globalAlpha = 0.15 + 0.2 * Math.sin(time + i);
    ctx.fillStyle = i % 2 === 0 ? '#ff6b9d' : '#ffd166';
    starPath(ctx, x, y, 5 + (i % 3), 5, 0.45);
    ctx.fill();
  }
  ctx.restore();

  drawVignette(ctx);
}

export function renderScene(ctx: CanvasRenderingContext2D, game: Game): void {
  const level = game.level;
  const showMenu = !level || game.state === 'menu' || game.state === 'levels';
  if (showMenu) {
    drawMenuScene(ctx, game);
    return;
  }

  ctx.save();
  if (game.shake > 0) {
    const s = game.shake * 6;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }

  if (game.state === 'cutscene') {
    const t = clamp(game.cutsceneTime / 3.2, 0, 1);
    const zoom = 1 - easeOutCubic(t) * 0.16;
    ctx.translate(W / 2, H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-W / 2, -H / 2);
  }

  drawBackground(ctx, level.palette, game.time, level.index);
  drawWind(ctx, level, game.time);

  // Decor first.
  for (const entity of level.entities) {
    if (entity.kind !== 'decor') continue;
    if (entity.label === 'spring') drawSpring(ctx, entity, game.time);
    else if (entity.label === 'flower') drawFlower(ctx, entity, game.time);
    else if (entity.label === 'fake-spike') {
      // A fake spike that becomes a flower when she walks past.
      if (entity.x < game.player.x) drawFlower(ctx, entity, game.time);
      else drawSpike(ctx, { ...entity, kind: 'hazard', hazardKind: 'spike', dir: 'up' }, level.palette);
    } else if (entity.label) {
      drawSign(ctx, entity, level.palette);
    } else if (entity.dir && entity.w > 0) {
      drawEmitter(ctx, entity, level.palette);
    }
  }

  // Solids.
  for (const entity of level.entities) {
    if (entity.kind === 'solid') drawSolid(ctx, entity, level.palette, game.time);
  }

  // Hazards.
  for (const entity of level.entities) {
    if (entity.kind !== 'hazard') continue;
    if (entity.hazardKind === 'spike') drawSpike(ctx, entity, level.palette);
    else if (entity.hazardKind === 'saw') drawSaw(ctx, entity, level.palette);
    else if (entity.hazardKind === 'crusher') drawCrusher(ctx, entity, level.palette);
    else if (entity.hazardKind === 'laser') drawLaser(ctx, entity, level.palette, game.time);
    else if (entity.hazardKind === 'arrow') drawArrow(ctx, entity, level.palette);
  }

  // Goal (before darkness; the beacon is re-drawn after the overlay).
  if (level.goal) drawGoal(ctx, level.goal, level.palette, game.time);

  // Player.
  drawPlayer(ctx, game.player.x, game.player.y, game.player.facing, game.player.runTime, level.palette, 1);

  drawParticles(ctx, game);

  if (level.darkness > 0) {
    drawDarkness(ctx, level, game);
    if (level.goal) drawGoal(ctx, level.goal, level.palette, game.time);
  }

  drawGlitch(ctx, level, game.time);
  drawVignette(ctx);

  if (game.state === 'cutscene') {
    ctx.save();
    ctx.globalAlpha = 0.12 + Math.sin(game.time * 3) * 0.03;
    ctx.fillStyle = level.palette.accent;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  ctx.restore();
}

export function renderStar(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = size * 2;
  starPath(ctx, x, y, size, 5, 0.45);
  ctx.fill();
  ctx.restore();
}
