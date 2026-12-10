import type { Game } from './game';
import type { Level } from './level';

export interface Vec {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SolidKind = 'solid' | 'oneway' | 'fake' | 'falling' | 'crumble' | 'moving' | 'hidden';
export type HazardKind = 'spike' | 'saw' | 'crusher' | 'laser' | 'arrow';
export type EntityKind = 'solid' | 'hazard' | 'goal' | 'trigger' | 'decor' | 'light';
export type SpikeDir = 'up' | 'down' | 'left' | 'right';

export interface Entity extends Rect {
  id: string;
  kind: EntityKind;

  solidKind?: SolidKind;
  hazardKind?: HazardKind;

  // motion
  from?: Vec;
  to?: Vec;
  speed?: number;
  phase?: number;
  pingPong?: boolean;
  prevX?: number;
  prevY?: number;
  dx?: number;
  dy?: number;

  // state
  state?: string;
  timer?: number;
  active?: boolean;
  revealed?: boolean;
  used?: boolean;
  startY?: number;
  endY?: number;

  // falling / crumbling
  delay?: number;
  fallSpeed?: number;

  // hidden
  revealRadius?: number;

  // hazard
  dir?: SpikeDir;
  radius?: number;
  angle?: number;
  spin?: number;
  period?: number;
  duty?: number;
  activeFrom?: number;
  activeTo?: number;
  offset?: number;

  // arrows
  vx?: number;
  vy?: number;
  ttl?: number;

  // lasers
  x2?: number;
  y2?: number;

  // triggers
  triggerId?: string;
  onEnter?: (game: Game, level: Level, self: Entity) => void;

  // custom behaviour
  update?: (dt: number, game: Game, level: Level, self: Entity) => void;

  // visuals
  color?: string;
  glow?: boolean;
  label?: string;
  alpha?: number;
}

export interface Palette {
  skyTop: string;
  skyBottom: string;
  hillFar: string;
  hillNear: string;
  ground: string;
  groundTop: string;
  accent: string;
  hazard: string;
  moon: string;
}

export interface WindZone extends Rect {
  ax: number;
  ay: number;
}

export interface LevelDef {
  index: number;
  name: string;
  hint: string;
  intro: string;
  starMessage: string;
  palette: Palette;
  build: (level: Level) => void;
  buildPhase2?: (level: Level) => void;
}

export type GameState =
  | 'menu'
  | 'levels'
  | 'intro'
  | 'playing'
  | 'paused'
  | 'complete'
  | 'letter'
  | 'fakewin'
  | 'cutscene';

export interface Progress {
  unlocked: number;
  completed: boolean[];
  totalDeaths: number;
  bestDeaths: number[];
  muted: boolean;
  mercyUsed: boolean[];
}

export interface GameCallbacks {
  onHud: (data: { levelIndex: number; levelName: string; deaths: number; stars: number }) => void;
  onToast: (message: string, duration?: number) => void;
  onDeath: (data: { deaths: number; totalDeaths: number; quip: string; mercyAvailable: boolean }) => void;
  onComplete: (data: {
    levelIndex: number;
    levelName: string;
    message: string;
    deaths: number;
    mercyUsed: boolean;
    isFinal: boolean;
  }) => void;
  onState: (state: GameState) => void;
  onFakeWin: () => void;
  onLetter: (data: { text: string; deaths: number; stars: number }) => void;
  onMute: (muted: boolean) => void;
  onLevels: (progress: Progress) => void;
}
