import type { Entity, SpikeDir } from './types';
import { uid } from './utils';

type Opts = Partial<Entity>;

export function solid(x: number, y: number, w: number, h: number, opts: Opts = {}): Entity {
  return { id: uid('solid'), kind: 'solid', solidKind: 'solid', x, y, w, h, ...opts };
}

export function oneway(x: number, y: number, w: number, h: number, opts: Opts = {}): Entity {
  return { id: uid('oneway'), kind: 'solid', solidKind: 'oneway', x, y, w, h, ...opts };
}

export function fake(x: number, y: number, w: number, h: number, opts: Opts = {}): Entity {
  return { id: uid('fake'), kind: 'solid', solidKind: 'fake', x, y, w, h, alpha: 0.55, ...opts };
}

export function hidden(x: number, y: number, w: number, h: number, revealRadius = 74, opts: Opts = {}): Entity {
  return {
    id: uid('hidden'),
    kind: 'solid',
    solidKind: 'hidden',
    x,
    y,
    w,
    h,
    revealed: false,
    revealRadius,
    alpha: 0,
    ...opts,
  };
}

export function falling(x: number, y: number, w: number, h: number, delay = 0.24, opts: Opts = {}): Entity {
  return {
    id: uid('falling'),
    kind: 'solid',
    solidKind: 'falling',
    x,
    y,
    w,
    h,
    state: 'idle',
    delay,
    vy: 0,
    ...opts,
  };
}

export function crumble(x: number, y: number, w: number, h: number, delay = 0.2, opts: Opts = {}): Entity {
  return {
    id: uid('crumble'),
    kind: 'solid',
    solidKind: 'crumble',
    x,
    y,
    w,
    h,
    state: 'idle',
    delay,
    ...opts,
  };
}

export function mover(
  x: number,
  y: number,
  w: number,
  h: number,
  toX: number,
  toY: number,
  speed = 45,
  opts: Opts = {},
): Entity {
  return {
    id: uid('mover'),
    kind: 'solid',
    solidKind: 'moving',
    x,
    y,
    w,
    h,
    from: { x, y },
    to: { x: toX, y: toY },
    speed,
    phase: 0,
    pingPong: true,
    dx: 0,
    dy: 0,
    ...opts,
  };
}

export function spike(x: number, y: number, w: number, h: number, dir: SpikeDir = 'up', opts: Opts = {}): Entity {
  return { id: uid('spike'), kind: 'hazard', hazardKind: 'spike', x, y, w, h, dir, ...opts };
}

export function saw(x: number, y: number, size: number, opts: Opts = {}): Entity {
  return {
    id: uid('saw'),
    kind: 'hazard',
    hazardKind: 'saw',
    x,
    y,
    w: size,
    h: size,
    radius: size / 2,
    angle: 0,
    spin: 4.5,
    ...opts,
  };
}

export function crusher(
  x: number,
  y: number,
  w: number,
  h: number,
  toY: number,
  period = 2.8,
  offset = 0,
  opts: Opts = {},
): Entity {
  return {
    id: uid('crusher'),
    kind: 'hazard',
    hazardKind: 'crusher',
    x,
    y,
    w,
    h,
    from: { x, y },
    to: { x, y: toY },
    period,
    offset,
    dy: 0,
    state: 'idle',
    ...opts,
  };
}

export function laser(
  x: number,
  y: number,
  w: number,
  h: number,
  period = 2.6,
  duty = 0.42,
  offset = 0,
  opts: Opts = {},
): Entity {
  return {
    id: uid('laser'),
    kind: 'hazard',
    hazardKind: 'laser',
    x,
    y,
    w,
    h,
    period,
    duty,
    offset,
    active: false,
    ...opts,
  };
}

export function arrow(x: number, y: number, dir: SpikeDir, speed = 190, opts: Opts = {}): Entity {
  let vx = 0;
  let vy = 0;
  if (dir === 'left') vx = -speed;
  if (dir === 'right') vx = speed;
  if (dir === 'up') vy = -speed;
  if (dir === 'down') vy = speed;
  return {
    id: uid('arrow'),
    kind: 'hazard',
    hazardKind: 'arrow',
    x,
    y,
    w: 12,
    h: 7,
    dir,
    vx,
    vy,
    ttl: 5,
    ...opts,
  };
}

export function arrowEmitter(
  x: number,
  y: number,
  dir: SpikeDir,
  interval = 1.4,
  speed = 190,
  opts: Opts = {},
): Entity {
  const emitter: Entity = {
    id: uid('emitter'),
    kind: 'decor',
    x,
    y,
    w: 14,
    h: 14,
    dir,
    timer: 0,
    ...opts,
  };
  emitter.update = (dt, game, level, self) => {
    self.timer = (self.timer ?? 0) + dt;
    if (self.timer >= interval) {
      self.timer = 0;
      level.add(arrow(self.x + self.w / 2 - 6, self.y + self.h / 2 - 3, dir, speed));
      game.audio.trap();
    }
  };
  return emitter;
}

export function goal(x: number, y: number, w = 34, h = 44, opts: Opts = {}): Entity {
  return { id: uid('goal'), kind: 'goal', x, y, w, h, glow: true, ...opts };
}

export function trigger(
  x: number,
  y: number,
  w: number,
  h: number,
  onEnter: (game: import('./game').Game, level: import('./level').Level, self: Entity) => void,
  opts: Opts = {},
): Entity {
  return {
    id: uid('trigger'),
    kind: 'trigger',
    x,
    y,
    w,
    h,
    onEnter,
    used: false,
    ...opts,
  };
}

export function sign(x: number, y: number, text: string, opts: Opts = {}): Entity {
  return { id: uid('sign'), kind: 'decor', x, y, w: 8, h: 8, label: text, ...opts };
}

export function light(x: number, y: number, radius: number, color = '#ffd166', opts: Opts = {}): Entity {
  return { id: uid('light'), kind: 'light', x, y, w: 4, h: 4, radius, color, ...opts };
}
