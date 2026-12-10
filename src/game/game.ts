import { CONFIG, fillStats, personalize } from '../content';
import { AudioEngine } from './audio';
import levels from './levels';
import { Level } from './level';
import { Player } from './player';
import { Input } from './input';
import { Particles } from './particles';
import { renderScene } from './render';
import {
  LEVEL_COUNT,
  MERCY_THRESHOLD,
  loadProgress,
  resetProgress,
  saveProgress,
} from './storage';
import type { GameCallbacks, GameState, Progress } from './types';
import { pick } from './utils';

/**
 * The conductor. Owns the loop, the run state, and every transition
 * between the game and the HTML UI.
 */
export class Game {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly input: Input;
  readonly audio: AudioEngine;
  readonly particles: Particles;
  readonly player: Player;

  level: Level | null = null;
  levelIndex = -1;
  state: GameState = 'menu';
  progress: Progress;
  deaths = 0;
  time = 0;
  shake = 0;
  cutsceneTime = 0;

  private callbacks: GameCallbacks;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private dead = false;
  private deathTimer = 0;
  private trickPhase2 = false;
  private letterShown = false;
  private cutsceneBurstTimer = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available in this browser.');
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.progress = loadProgress();
    this.input = new Input();
    this.audio = new AudioEngine();
    this.audio.setMuted(this.progress.muted);
    this.particles = new Particles();
    this.player = new Player({ x: 30, y: 574 });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.state === 'playing') this.pause();
        this.audio.suspend();
      } else {
        this.audio.resume();
      }
    });
  }

  get stars(): number {
    return this.progress.completed.filter(Boolean).length;
  }

  get mercyAvailable(): boolean {
    return this.levelIndex >= 0 && this.deaths >= MERCY_THRESHOLD;
  }

  boot(): void {
    this.callbacks.onMute(this.progress.muted);
    this.callbacks.onLevels(this.progress);
    this.callbacks.onState('menu');
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
  }

  unlockAudio(): void {
    this.audio.init();
  }

  // ── navigation ────────────────────────────────────────────────

  showMenu(): void {
    this.state = 'menu';
    this.input.reset();
    this.acc = 0;
    this.callbacks.onState('menu');
  }

  openLevels(): void {
    this.state = 'levels';
    this.input.reset();
    this.acc = 0;
    this.callbacks.onLevels(this.progress);
    this.callbacks.onState('levels');
  }

  startLevel(index: number): void {
    if (index < 0 || index >= LEVEL_COUNT) return;
    this.audio.init();
    this.input.reset();
    this.levelIndex = index;
    this.deaths = 0;
    this.dead = false;
    this.deathTimer = 0;
    this.acc = 0;
    this.level = this.buildLevel(index);
    this.player.reset(this.level.spawn);
    this.particles.clear();
    this.state = 'intro';
    this.hud();
    this.callbacks.onState('intro');
  }

  beginPlay(): void {
    if (this.state !== 'intro') return;
    this.audio.init();
    this.input.reset();
    this.state = 'playing';
    this.dead = false;
    this.acc = 0;
    this.last = performance.now();
    this.hud();
    this.callbacks.onState('playing');
  }

  pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.reset();
    this.callbacks.onState('paused');
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.last = performance.now();
    this.acc = 0;
    this.callbacks.onState('playing');
  }

  restartLevel(): void {
    if (this.levelIndex < 0) return;
    this.audio.init();
    this.dead = false;
    this.deathTimer = 0;
    this.acc = 0;
    this.level = this.buildLevel(this.levelIndex);
    this.player.reset(this.level.spawn);
    this.particles.clear();
    this.state = 'playing';
    this.hud();
    this.callbacks.onState('playing');
  }

  nextLevel(): void {
    if (this.levelIndex < LEVEL_COUNT - 1) {
      this.startLevel(this.levelIndex + 1);
    } else {
      this.showLetter();
    }
  }

  // ── run events ────────────────────────────────────────────────

  killPlayer(): void {
    if (this.state !== 'playing' || this.dead || !this.level) return;
    this.dead = true;
    this.deathTimer = 0.6;
    this.deaths += 1;
    this.progress.totalDeaths += 1;
    saveProgress(this.progress);

    this.audio.death();
    this.particles.death(this.player.centerX, this.player.centerY);
    this.shake = 0.65;

    const quip = personalize(pick(CONFIG.deathQuips));
    this.callbacks.onDeath({
      deaths: this.deaths,
      totalDeaths: this.progress.totalDeaths,
      quip,
      mercyAvailable: this.mercyAvailable,
    });
    this.hud();
  }

  completeLevel(): void {
    if (this.state !== 'playing' || this.dead || !this.level) return;

    const index = this.levelIndex;
    const wasCompleted = this.progress.completed[index];
    this.progress.completed[index] = true;
    if (!wasCompleted || this.deaths < this.progress.bestDeaths[index]) {
      this.progress.bestDeaths[index] = this.deaths;
    }
    if (index + 1 < LEVEL_COUNT) {
      this.progress.unlocked = Math.max(this.progress.unlocked, index + 1);
    }
    if (index === 8) this.trickPhase2 = false;
    saveProgress(this.progress);
    this.input.reset();

    const goal = this.level.goal;
    const gx = goal ? goal.x + goal.w / 2 : this.player.centerX;
    const gy = goal ? goal.y + goal.h / 2 : this.player.centerY;
    this.particles.confetti(gx, gy);
    this.shake = 0.25;

    if (index === LEVEL_COUNT - 1) {
      this.audio.win();
      this.audio.chime();
      this.state = 'cutscene';
      this.cutsceneTime = 0;
      this.letterShown = false;
      this.cutsceneBurstTimer = 0;
      this.dead = false;
      this.player.vx = 0;
      this.player.vy = 0;
      if (goal) {
        this.player.x = goal.x - 26;
        this.player.y = goal.y + goal.h - this.player.h;
        this.player.facing = 1;
      }
      this.callbacks.onHud({
        levelIndex: index,
        levelName: this.level.name,
        deaths: this.deaths,
        stars: this.stars,
      });
      this.callbacks.onState('cutscene');
      return;
    }

    this.audio.star();
    const message = fillStats(
      CONFIG.starMessages[index] ?? this.level.starMessage,
      this.deaths,
      this.stars,
    );
    this.callbacks.onComplete({
      levelIndex: index,
      levelName: this.level.name,
      message,
      deaths: this.deaths,
      mercyUsed: false,
      isFinal: false,
    });
    this.state = 'complete';
    this.callbacks.onState('complete');
  }

  fakeWin(): void {
    if (this.state !== 'playing') return;
    this.state = 'fakewin';
    this.input.reset();
    this.audio.fakeWin();
    this.callbacks.onFakeWin();
    this.callbacks.onState('fakewin');
  }

  continueFakeWin(): void {
    if (this.state !== 'fakewin' || !this.level) return;
    this.trickPhase2 = true;
    this.level.enterPhase2();
    this.player.reset(this.level.spawn);
    this.particles.clear();
    this.dead = false;
    this.deathTimer = 0;
    this.acc = 0;
    this.state = 'playing';
    this.last = performance.now();
    this.audio.init();
    this.hud();
    this.callbacks.onState('playing');
    this.showToast(CONFIG.fakeWinTaunt, 1600);
  }

  mercy(): void {
    if (!this.level || !this.mercyAvailable) return;
    const index = this.levelIndex;
    const wasCompleted = this.progress.completed[index];
    this.progress.mercyUsed[index] = true;
    this.progress.completed[index] = true;
    if (!wasCompleted) {
      this.progress.bestDeaths[index] = this.deaths;
    }
    if (index + 1 < LEVEL_COUNT) {
      this.progress.unlocked = Math.max(this.progress.unlocked, index + 1);
    }
    if (index === 8) this.trickPhase2 = false;
    saveProgress(this.progress);
    this.audio.mercy();

    if (index === LEVEL_COUNT - 1) {
      this.showLetter();
      return;
    }

    this.callbacks.onComplete({
      levelIndex: index,
      levelName: this.level.name,
      message: CONFIG.mercyMessage,
      deaths: this.deaths,
      mercyUsed: true,
      isFinal: false,
    });
    this.state = 'complete';
    this.callbacks.onState('complete');
  }

  showLetter(): void {
    this.letterShown = true;
    this.state = 'letter';
    this.input.reset();
    this.audio.chime();
    this.callbacks.onLetter({
      text: CONFIG.finalMessage,
      deaths: this.progress.totalDeaths,
      stars: this.stars,
    });
    this.callbacks.onState('letter');
  }

  toggleMute(): void {
    this.audio.init();
    const muted = this.audio.toggleMuted();
    this.progress.muted = muted;
    saveProgress(this.progress);
    this.callbacks.onMute(muted);
  }

  resetAll(): void {
    this.progress = resetProgress();
    this.trickPhase2 = false;
    this.level = null;
    this.levelIndex = -1;
    this.deaths = 0;
    this.dead = false;
    this.state = 'menu';
    this.audio.setMuted(false);
    this.callbacks.onMute(false);
    this.callbacks.onLevels(this.progress);
    this.callbacks.onState('menu');
  }

  showToast(message: string, duration = 1500): void {
    this.callbacks.onToast(message, duration);
  }

  // ── internals ─────────────────────────────────────────────────

  private buildLevel(index: number): Level {
    const level = new Level(levels[index]);
    if (index === 8 && this.trickPhase2) level.enterPhase2();
    return level;
  }

  private hud(): void {
    if (!this.level) return;
    this.callbacks.onHud({
      levelIndex: this.levelIndex,
      levelName: this.level.name,
      deaths: this.deaths,
      stars: this.stars,
    });
  }

  private respawn(): void {
    this.dead = false;
    this.deathTimer = 0;
    this.level = this.buildLevel(this.levelIndex);
    this.player.reset(this.level.spawn);
    this.particles.clear();
  }

  private update(dt: number): void {
    if (this.state === 'cutscene') {
      this.updateCutscene(dt);
      return;
    }
    if (this.state !== 'playing' || !this.level) return;

    if (this.dead) {
      this.deathTimer -= dt;
      this.particles.update(dt);
      if (this.deathTimer <= 0) this.respawn();
      return;
    }

    this.level.updateEntities(dt, this);
    this.player.update(dt, this, this.level);
    this.level.checkCollisions(this);
    this.particles.update(dt);
  }

  private updateCutscene(dt: number): void {
    this.cutsceneTime += dt;
    this.particles.update(dt);
    this.cutsceneBurstTimer -= dt;
    if (this.cutsceneBurstTimer <= 0) {
      this.cutsceneBurstTimer = 0.24;
      const goal = this.level?.goal;
      if (goal) {
        this.particles.starBurst(goal.x + goal.w / 2, goal.y + goal.h - 18, 2);
      }
    }
    if (this.cutsceneTime > 3.8 && !this.letterShown) this.showLetter();
  }

  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const raw = (now - this.last) / 1000;
    this.last = now;
    const dt = Math.min(0.05, Math.max(0, raw));
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 2.4);

    if (this.state === 'playing' || this.state === 'cutscene') {
      this.acc = Math.min(this.acc + dt, 0.12);
      const step = 1 / 120;
      while (this.acc >= step) {
        this.update(step);
        this.acc -= step;
        if (this.state !== 'playing' && this.state !== 'cutscene') break;
      }
    } else if (this.state === 'fakewin' || this.state === 'letter') {
      this.particles.update(dt);
    }

    renderScene(this.ctx, this);
  };
}
