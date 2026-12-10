import type { Entity, LevelDef, Palette, Vec, WindZone } from './types';
import type { Game } from './game';
import { circleRectOverlap, easeOutCubic, lerp, overlap } from './utils';

export class Level {
  def: LevelDef;
  index: number;
  name: string;
  hint: string;
  intro: string;
  starMessage: string;
  palette: Palette;
  entities: Entity[] = [];
  spawn: Vec = { x: 30, y: 574 };
  goal: Entity | null = null;
  darkness = 0;
  wind: WindZone[] = [];
  invertTimer = 0;
  glitch = 0;
  time = 0;
  phase = 1;

  constructor(def: LevelDef) {
    this.def = def;
    this.index = def.index;
    this.name = def.name;
    this.hint = def.hint;
    this.intro = def.intro;
    this.starMessage = def.starMessage;
    this.palette = def.palette;
    this.rebuild();
  }

  rebuild(): void {
    this.entities = [];
    this.goal = null;
    this.spawn = { x: 30, y: 574 };
    this.darkness = 0;
    this.wind = [];
    this.invertTimer = 0;
    this.glitch = 0;
    this.time = 0;
    this.phase = 1;
    this.def.build(this);
  }

  enterPhase2(): void {
    if (!this.def.buildPhase2) return;
    this.entities = [];
    this.goal = null;
    this.spawn = { x: 30, y: 574 };
    this.darkness = 0;
    this.wind = [];
    this.invertTimer = 0;
    this.glitch = 0;
    this.time = 0;
    this.phase = 2;
    this.name = `${this.def.name} (for real)`;
    this.hint = 'No more tricks. Probably.';
    this.def.buildPhase2(this);
  }

  add(...entities: Entity[]): Entity {
    for (const entity of entities) {
      this.entities.push(entity);
      if (entity.kind === 'goal' && !this.goal) this.goal = entity;
    }
    return entities[entities.length - 1];
  }

  remove(id: string): void {
    const entity = this.find(id);
    if (entity) entity.state = 'removed';
  }

  find(id: string): Entity | undefined {
    return this.entities.find((entity) => entity.id === id);
  }

  getSolids(): Entity[] {
    return this.entities.filter((entity) => entity.kind === 'solid' && this.isCollidable(entity));
  }

  isCollidable(entity: Entity): boolean {
    if (entity.kind !== 'solid') return false;
    if (entity.solidKind === 'fake') return false;
    if (entity.solidKind === 'hidden' && !entity.revealed) return false;
    if (entity.state === 'falling' || entity.state === 'gone' || entity.state === 'removed') return false;
    return true;
  }

  updateEntities(dt: number, game: Game): void {
    this.time += dt;
    this.invertTimer = Math.max(0, this.invertTimer - dt);
    this.glitch = Math.max(0, this.glitch - dt);

    for (const entity of this.entities) {
      if (entity.kind === 'solid') {
        if (entity.solidKind === 'moving') {
          this.updateMover(entity, dt);
        } else if (entity.solidKind === 'falling' || entity.solidKind === 'crumble') {
          this.updateFalling(entity, dt, game);
        } else if (entity.solidKind === 'hidden' && !entity.revealed) {
          const px = game.player.x + game.player.w / 2;
          const py = game.player.y + game.player.h / 2;
          const ex = entity.x + entity.w / 2;
          const ey = entity.y + entity.h / 2;
          const radius = entity.revealRadius ?? 74;
          if ((px - ex) ** 2 + (py - ey) ** 2 < radius * radius) {
            entity.revealed = true;
            entity.alpha = 1;
            game.audio.select();
          }
        }
      } else if (entity.kind === 'hazard') {
        if (entity.hazardKind === 'saw') {
          entity.angle = (entity.angle ?? 0) + (entity.spin ?? 4.5) * dt;
          if (entity.from && entity.to) this.updateMover(entity, dt);
        } else if (entity.hazardKind === 'crusher') {
          this.updateCrusher(entity);
        } else if (entity.hazardKind === 'laser') {
          this.updateLaser(entity);
        } else if (entity.hazardKind === 'arrow') {
          entity.x += (entity.vx ?? 0) * dt;
          entity.y += (entity.vy ?? 0) * dt;
          entity.ttl = (entity.ttl ?? 5) - dt;
          if (entity.ttl <= 0 || entity.x < -80 || entity.x > 440 || entity.y < -80 || entity.y > 720) {
            entity.state = 'removed';
          }
        }
      }

      if (entity.update) entity.update(dt, game, this, entity);
    }

    // Carry the player with the platform they were standing on last frame.
    if (game.player.groundId) {
      const ground = this.find(game.player.groundId);
      if (ground) {
        if (ground.dx) game.player.x += ground.dx;
        if (ground.dy) game.player.y += ground.dy;
      } else {
        game.player.groundId = null;
      }
    }

    this.entities = this.entities.filter(
      (entity) => entity.state !== 'removed' && entity.state !== 'gone' && !(entity.kind === 'trigger' && entity.used),
    );
  }

  private updateMover(entity: Entity, dt: number): void {
    if (!entity.from || !entity.to) return;
    const distance = Math.hypot(entity.to.x - entity.from.x, entity.to.y - entity.from.y);
    if (distance < 0.001) return;
    const speed = entity.speed ?? 45;
    entity.phase = (entity.phase ?? 0) + (speed / distance) * dt;
    let t = entity.phase % 2;
    if (t > 1) t = 2 - t;
    const nextX = lerp(entity.from.x, entity.to.x, t);
    const nextY = lerp(entity.from.y, entity.to.y, t);
    entity.prevX = entity.x;
    entity.prevY = entity.y;
    entity.dx = nextX - entity.x;
    entity.dy = nextY - entity.y;
    entity.x = nextX;
    entity.y = nextY;
  }

  private updateCrusher(entity: Entity): void {
    const period = entity.period ?? 2.8;
    const phase = ((this.time + (entity.offset ?? 0)) % period) / period;
    const fromY = entity.from?.y ?? entity.y;
    const toY = entity.to?.y ?? entity.y;
    let nextY = fromY;

    if (phase >= 0.55 && phase < 0.68) {
      const t = (phase - 0.55) / 0.13;
      nextY = lerp(fromY, toY, t * t * t);
      entity.state = 'slam';
    } else if (phase >= 0.68 && phase < 0.96) {
      const t = (phase - 0.68) / 0.28;
      nextY = lerp(toY, fromY, easeOutCubic(t));
      entity.state = 'return';
    } else {
      entity.state = 'idle';
    }

    entity.prevY = entity.y;
    entity.y = nextY;
    entity.dy = nextY - (entity.prevY ?? nextY);
  }

  private updateLaser(entity: Entity): void {
    const period = entity.period ?? 2.6;
    const phase = ((this.time + (entity.offset ?? 0)) % period) / period;
    entity.active = phase < (entity.duty ?? 0.42);
    entity.state = !entity.active && phase > 0.9 ? 'warning' : 'idle';
  }

  private updateFalling(entity: Entity, dt: number, game: Game): void {
    if (entity.state === 'idle') return;

    if (entity.state === 'shaking') {
      entity.timer = (entity.timer ?? 0) - dt;
      if (entity.timer <= 0) {
        if (entity.solidKind === 'crumble') {
          entity.state = 'gone';
        } else {
          entity.state = 'falling';
          entity.vy = 0;
        }
        game.audio.trap();
      }
      return;
    }

    if (entity.state === 'falling') {
      entity.vy = (entity.vy ?? 0) + 1500 * dt;
      entity.prevY = entity.y;
      entity.y += entity.vy * dt;
      entity.dy = entity.y - (entity.prevY ?? entity.y);
      if (entity.y > 720) entity.state = 'removed';
    }
  }

  checkCollisions(game: Game): void {
    const player = game.player;

    // Triggers first, so a trap can spawn before hazard checks.
    for (const entity of this.entities) {
      if (entity.kind === 'trigger' && !entity.used && overlap(player, entity)) {
        entity.used = true;
        entity.onEnter?.(game, this, entity);
      }
    }

    for (const entity of this.entities) {
      if (entity.kind !== 'hazard') continue;
      if (entity.state === 'removed' || entity.state === 'gone') continue;

      let hit = false;
      if (entity.hazardKind === 'spike') {
        hit = overlap(player, entity, 3);
      } else if (entity.hazardKind === 'saw') {
        hit = circleRectOverlap(
          entity.x + entity.w / 2,
          entity.y + entity.h / 2,
          (entity.radius ?? entity.w / 2) * 0.82,
          player,
        );
      } else if (entity.hazardKind === 'crusher') {
        hit = overlap(player, entity, 2);
      } else if (entity.hazardKind === 'laser') {
        if (entity.active) hit = overlap(player, entity, 1);
      } else if (entity.hazardKind === 'arrow') {
        hit = overlap(player, entity, 1);
      }

      if (hit) {
        game.killPlayer();
        return;
      }
    }

    if (this.goal && overlap(player, this.goal, 2)) {
      game.completeLevel();
      return;
    }

    if (player.y > 690 || player.x < -70 || player.x > 430) {
      game.killPlayer();
    }
  }
}
