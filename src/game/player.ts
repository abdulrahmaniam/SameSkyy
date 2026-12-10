import type { Game } from './game';
import type { Level } from './level';
import { approach, clamp, overlap } from './utils';

export const PLAYER_W = 18;
export const PLAYER_H = 26;

const MOVE_ACCEL = 1500;
const AIR_ACCEL = 1050;
const MAX_SPEED = 176;
const FRICTION = 1900;
const AIR_FRICTION = 380;
const GRAVITY = 1550;
const MAX_FALL = 760;
const JUMP_VEL = -480;
const COYOTE_TIME = 0.1;
const JUMP_BUFFER = 0.12;

export class Player {
  x: number;
  y: number;
  w = PLAYER_W;
  h = PLAYER_H;
  vx = 0;
  vy = 0;
  grounded = false;
  groundId: string | null = null;
  facing = 1;
  animTime = 0;
  runTime = 0;
  coyote = 0;
  jumpBuffer = 0;
  boostTimer = 0;
  boostVx = 0;

  constructor(spawn: { x: number; y: number }) {
    this.x = spawn.x;
    this.y = spawn.y;
  }

  reset(spawn: { x: number; y: number }): void {
    this.x = spawn.x;
    this.y = spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.groundId = null;
    this.facing = 1;
    this.animTime = 0;
    this.runTime = 0;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.boostTimer = 0;
    this.boostVx = 0;
  }

  get centerX(): number {
    return this.x + this.w / 2;
  }

  get centerY(): number {
    return this.y + this.h / 2;
  }

  carryWith(level: Level): void {
    if (!this.groundId) return;
    const ground = level.find(this.groundId);
    if (!ground) {
      this.groundId = null;
      return;
    }
    if (ground.dx) this.x += ground.dx;
    if (ground.dy) this.y += ground.dy;
  }

  update(dt: number, game: Game, level: Level): void {
    this.animTime += dt;

    this.boostTimer = Math.max(0, this.boostTimer - dt);

    if (this.boostTimer > 0) {
      // The "double jump" spring owns the controls for a moment.
      this.vx = this.boostVx;
      this.facing = this.boostVx >= 0 ? 1 : -1;
    } else {
      const axis = level.invertTimer > 0 ? -game.input.axis : game.input.axis;
      const accel = this.grounded ? MOVE_ACCEL : AIR_ACCEL;

      if (axis !== 0) {
        this.vx = approach(this.vx, axis * MAX_SPEED, accel * dt);
        this.facing = axis > 0 ? 1 : -1;
      } else {
        this.vx = approach(this.vx, 0, (this.grounded ? FRICTION : AIR_FRICTION) * dt);
      }
    }

    for (const zone of level.wind) {
      if (overlap(this, zone)) {
        this.vx += zone.ax * dt;
        this.vy += zone.ay * dt;
      }
    }
    this.vx = clamp(this.vx, -MAX_SPEED * 1.7, MAX_SPEED * 1.7);

    this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);

    const pressed = game.input.consumeJump();
    if (pressed) this.jumpBuffer = JUMP_BUFFER;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    if (this.jumpBuffer > 0 && (this.grounded || this.coyote > 0)) {
      this.vy = JUMP_VEL;
      this.grounded = false;
      this.groundId = null;
      this.coyote = 0;
      this.jumpBuffer = 0;
      game.audio.jump();
      game.particles.jumpDust(this.centerX, this.y + this.h);
    }

    if (this.grounded) this.coyote = COYOTE_TIME;
    else this.coyote = Math.max(0, this.coyote - dt);

    // Horizontal movement and collision.
    this.x += this.vx * dt;
    this.collideX(level);

    // Vertical movement and collision.
    const wasGrounded = this.grounded;
    const fallSpeed = this.vy;
    const prevBottom = this.y + this.h;
    this.grounded = false;
    this.groundId = null;
    this.y += this.vy * dt;
    this.collideY(level, prevBottom);

    if (!wasGrounded && this.grounded && fallSpeed > 230) {
      game.audio.land();
      game.particles.landDust(this.centerX, this.y + this.h);
    }

    if (this.grounded && Math.abs(this.vx) > 20) {
      this.runTime += dt * Math.abs(this.vx) * 0.085;
    } else {
      this.runTime += dt * 2;
    }
  }

  private collideX(level: Level): void {
    for (const solid of level.getSolids()) {
      if (solid.solidKind === 'oneway') continue;
      if (!overlap(this, solid)) continue;

      if (this.vx > 0) {
        this.x = solid.x - this.w;
        this.vx = 0;
      } else if (this.vx < 0) {
        this.x = solid.x + solid.w;
        this.vx = 0;
      } else {
        // A moving platform may have pushed into a stationary player.
        const pushLeft = this.x + this.w - solid.x;
        const pushRight = solid.x + solid.w - this.x;
        if (pushLeft < pushRight) this.x = solid.x - this.w;
        else this.x = solid.x + solid.w;
      }
    }
  }

  private collideY(level: Level, prevBottom: number): void {
    for (const solid of level.getSolids()) {
      if (solid.solidKind === 'oneway') {
        if (this.vy < 0) continue;
        if (prevBottom > solid.y + 2) continue;
      }
      if (!overlap(this, solid)) continue;

      if (this.vy > 0) {
        this.y = solid.y - this.h;
        this.vy = 0;
        this.grounded = true;
        this.groundId = solid.id;
        this.startPlatformTrap(solid, level);
      } else if (this.vy < 0) {
        this.y = solid.y + solid.h;
        this.vy = 0;
      }
    }
  }

  private startPlatformTrap(solid: { solidKind?: string; state?: string; delay?: number; id: string }, level: Level): void {
    if ((solid.solidKind === 'falling' || solid.solidKind === 'crumble') && solid.state === 'idle') {
      solid.state = 'shaking';
      // The delay is stored on the entity, but the type above is intentionally loose.
      const entity = level.find(solid.id);
      if (entity) entity.timer = entity.delay ?? 0.22;
    }
  }
}
