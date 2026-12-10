import { rand, randInt } from './utils';

export type ParticleShape = 'circle' | 'square' | 'spark' | 'star' | 'ring';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  drag: number;
  shape: ParticleShape;
  rotation: number;
  spin: number;
  glow: boolean;
}

interface SpawnOptions {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  life?: number;
  size?: number;
  color?: string;
  gravity?: number;
  drag?: number;
  shape?: ParticleShape;
  rotation?: number;
  spin?: number;
  glow?: boolean;
}

const MAX_PARTICLES = 520;

function drawStar(ctx: CanvasRenderingContext2D, size: number): void {
  const outer = size;
  const inner = size * 0.45;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

export class Particles {
  list: Particle[] = [];

  clear(): void {
    this.list.length = 0;
  }

  spawn(options: SpawnOptions): void {
    const life = options.life ?? 0.7;
    this.list.push({
      x: options.x,
      y: options.y,
      vx: options.vx ?? 0,
      vy: options.vy ?? 0,
      life,
      maxLife: life,
      size: options.size ?? 3,
      color: options.color ?? '#ffffff',
      gravity: options.gravity ?? 0,
      drag: options.drag ?? 0.98,
      shape: options.shape ?? 'circle',
      rotation: options.rotation ?? 0,
      spin: options.spin ?? 0,
      glow: options.glow ?? false,
    });
    if (this.list.length > MAX_PARTICLES) {
      this.list.splice(0, this.list.length - MAX_PARTICLES);
    }
  }

  burst(
    x: number,
    y: number,
    count: number,
    options: {
      colors?: string[];
      speed?: number;
      speedMin?: number;
      angle?: number;
      spread?: number;
      gravity?: number;
      life?: number;
      size?: number;
      shape?: ParticleShape;
      glow?: boolean;
    } = {},
  ): void {
    const colors = options.colors ?? ['#ff6b9d', '#ffd166', '#6be7ff', '#ffffff'];
    const angle = options.angle ?? -Math.PI / 2;
    const spread = options.spread ?? Math.PI * 2;
    const speed = options.speed ?? 140;
    const speedMin = options.speedMin ?? 30;
    for (let i = 0; i < count; i += 1) {
      const a = angle + rand(-spread / 2, spread / 2);
      const s = rand(speedMin, speed);
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: rand((options.life ?? 0.7) * 0.55, (options.life ?? 0.7) * 1.2),
        size: rand((options.size ?? 3) * 0.6, (options.size ?? 3) * 1.5),
        color: colors[randInt(0, colors.length - 1)],
        gravity: options.gravity ?? 260,
        drag: 0.985,
        shape: options.shape ?? 'circle',
        rotation: rand(0, Math.PI * 2),
        spin: rand(-8, 8),
        glow: options.glow ?? false,
      });
    }
  }

  jumpDust(x: number, y: number): void {
    this.burst(x, y, 7, {
      colors: ['#9b93b8', '#cfc8e8', '#ffffff'],
      speed: 55,
      speedMin: 10,
      angle: Math.PI / 2,
      spread: Math.PI * 1.4,
      gravity: -20,
      life: 0.45,
      size: 2.2,
    });
  }

  landDust(x: number, y: number): void {
    this.burst(x, y, 9, {
      colors: ['#9b93b8', '#cfc8e8', '#ffffff'],
      speed: 70,
      speedMin: 15,
      angle: Math.PI / 2,
      spread: Math.PI * 1.6,
      gravity: 40,
      life: 0.4,
      size: 2.4,
    });
  }

  death(x: number, y: number): void {
    this.burst(x, y, 34, {
      colors: ['#ff4d6d', '#ff6b9d', '#ffd166', '#ffffff'],
      speed: 230,
      speedMin: 40,
      gravity: 520,
      life: 1,
      size: 3.4,
      shape: 'square',
      glow: true,
    });
    this.burst(x, y, 14, {
      colors: ['#ff4d6d', '#ffd166'],
      speed: 150,
      speedMin: 20,
      gravity: 180,
      life: 0.8,
      size: 2,
      shape: 'spark',
      glow: true,
    });
  }

  starBurst(x: number, y: number, count = 26): void {
    this.burst(x, y, count, {
      colors: ['#ffd166', '#ffe9a8', '#ffffff', '#ffb703'],
      speed: 170,
      speedMin: 30,
      gravity: 90,
      life: 1.1,
      size: 4.5,
      shape: 'star',
      glow: true,
    });
  }

  confetti(x: number, y: number): void {
    const colors = ['#ff6b9d', '#ffd166', '#6be7ff', '#a78bfa', '#ffffff', '#ff9f1c'];
    for (let i = 0; i < 70; i += 1) {
      this.spawn({
        x: x + rand(-30, 30),
        y: y + rand(-20, 20),
        vx: rand(-170, 170),
        vy: rand(-260, -40),
        life: rand(1.4, 2.6),
        size: rand(2.5, 5.5),
        color: colors[randInt(0, colors.length - 1)],
        gravity: 420,
        drag: 0.99,
        shape: 'square',
        rotation: rand(0, Math.PI * 2),
        spin: rand(-12, 12),
        glow: false,
      });
    }
  }

  firework(x: number, y: number, color: string): void {
    this.burst(x, y, 42, {
      colors: [color, '#ffffff', '#ffd166'],
      speed: 220,
      speedMin: 40,
      gravity: 130,
      life: 1.4,
      size: 2.6,
      shape: 'spark',
      glow: true,
    });
    this.burst(x, y, 12, {
      colors: [color, '#ffffff'],
      speed: 120,
      speedMin: 20,
      gravity: 80,
      life: 1,
      size: 3.2,
      shape: 'star',
      glow: true,
    });
  }

  trail(x: number, y: number, color = '#6be7ff'): void {
    this.spawn({
      x: x + rand(-3, 3),
      y: y + rand(-2, 2),
      vx: rand(-12, 12),
      vy: rand(-8, 8),
      life: rand(0.18, 0.35),
      size: rand(1, 2.4),
      color,
      gravity: 0,
      drag: 0.96,
      shape: 'circle',
      glow: true,
    });
  }

  update(dt: number): void {
    for (let i = this.list.length - 1; i >= 0; i -= 1) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.list.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.spin * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.list) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      if (p.glow) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.size * 3;
      }
      switch (p.shape) {
        case 'square':
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
          break;
        case 'spark':
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1, p.size * 0.5);
          ctx.beginPath();
          ctx.moveTo(-p.size * 1.4, 0);
          ctx.lineTo(p.size * 1.4, 0);
          ctx.stroke();
          break;
        case 'star':
          drawStar(ctx, p.size);
          break;
        case 'ring':
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1, p.size * 0.35);
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'circle':
        default:
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
          break;
      }
      ctx.restore();
    }
  }
}
