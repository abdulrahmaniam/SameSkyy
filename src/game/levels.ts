import type { Entity, LevelDef, Palette } from './types';
import {
  arrowEmitter,
  crusher,
  crumble,
  fake,
  falling,
  goal,
  laser,
  light,
  mover,
  saw,
  sign,
  solid,
  spike,
  trigger,
} from './entities';
import { overlap } from './utils';

const BASE: Palette = {
  skyTop: '#070714',
  skyBottom: '#15112c',
  hillFar: '#1a1538',
  hillNear: '#0e0b1e',
  ground: '#1c1834',
  groundTop: '#6be7ff',
  accent: '#ff6b9d',
  hazard: '#ff4d6d',
  moon: '#ffd166',
};

function pal(overrides: Partial<Palette>): Palette {
  return { ...BASE, ...overrides };
}

function popupSpike(x: number, y: number, w: number, h: number): Entity {
  const s = spike(x, y, w, h, 'up');
  s.state = 'rising';
  s.update = (dt, game, level, self) => {
    if (self.state === 'rising') {
      self.y = Math.max(y - 20, self.y - 220 * dt);
      if (self.y <= y - 20) self.state = 'shown';
    }
  };
  return s;
}

const levels: LevelDef[] = [
  // ─────────────────────────────────────────────────────────────
  // 01 - Warm-Up
  // ─────────────────────────────────────────────────────────────
  {
    index: 0,
    name: 'Warm-Up',
    hint: 'Just walk. What could go wrong?',
    intro: 'A gentle welcome. That is the trap.',
    starMessage: 'You made it past the first trap. The bar was on the floor.',
    palette: pal({
      skyTop: '#0a0a1e',
      skyBottom: '#1b1436',
      hillFar: '#241b45',
      hillNear: '#120e24',
      groundTop: '#6be7ff',
      accent: '#ff6b9d',
    }),
    build(level) {
      level.spawn = { x: 26, y: 574 };
      level.add(
        solid(0, 600, 200, 40),
        solid(330, 600, 30, 40),
        sign(58, 556, 'just walk.'),
        light(190, 540, 110, '#6be7ff'),
      );

      level.add(
        trigger(92, 536, 20, 64, (game, lvl) => {
          game.audio.trap();
          lvl.add(popupSpike(160, 600, 30, 20));
          game.showToast('Careful.');
        }),
      );

      // A pit with a moving platform. The gap is wide enough to be annoying.
      level.add(
        mover(244, 556, 46, 12, 284, 556, 42),
        solid(200, 512, 60, 12),
      );

      const goalEntity = goal(330, 556, 30, 44);
      level.add(goalEntity);

      // The goal runs away exactly once.
      level.add(
        trigger(250, 496, 44, 104, (game, lvl) => {
          const g = lvl.goal;
          if (!g) return;
          g.x = 214;
          g.y = 468;
          game.audio.trap();
          game.showToast('Almost.');
        }),
      );
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 02 - Timing Issues
  // ─────────────────────────────────────────────────────────────
  {
    index: 1,
    name: 'Timing Issues',
    hint: 'The platforms are on time. You are not.',
    intro: 'The first real trap. Enjoy.',
    starMessage: 'That was the easy part. I want to be clear about that.',
    palette: pal({
      skyTop: '#06121c',
      skyBottom: '#0c2230',
      hillFar: '#123143',
      hillNear: '#081620',
      groundTop: '#ffd166',
      accent: '#6be7ff',
      hazard: '#ff6b9d',
      moon: '#ffe9a8',
    }),
    build(level) {
      level.spawn = { x: 22, y: 574 };
      level.add(
        solid(0, 600, 80, 40),
        solid(300, 600, 60, 40),
        solid(70, 560, 40, 12),
        sign(24, 556, 'be on time.'),
        light(40, 540, 90, '#ffd166'),
      );

      level.add(
        mover(110, 500, 54, 12, 110, 440, 38),
        mover(200, 460, 54, 12, 250, 460, 46),
        fake(260, 540, 44, 12),
      );

      level.add(
        saw(225, 360, 34, {
          from: { x: 225, y: 360 },
          to: { x: 225, y: 430 },
          speed: 55,
          phase: 0.4,
          spin: 5.5,
        }),
        light(140, 500, 80, '#6be7ff'),
      );

      level.add(goal(318, 556, 32, 44));

      level.add(
        trigger(150, 420, 20, 60, (game) => {
          game.showToast('Timing issues. Fun, right?');
        }),
      );
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 03 - The Glitch
  // ─────────────────────────────────────────────────────────────
  {
    index: 2,
    name: 'The Glitch',
    hint: 'Reality is buffering.',
    intro: 'Trust nothing. Especially the floor.',
    starMessage: 'Every platform here is a lie. You are welcome.',
    palette: pal({
      skyTop: '#12061f',
      skyBottom: '#24103a',
      hillFar: '#3a1552',
      hillNear: '#170b26',
      groundTop: '#a78bfa',
      accent: '#6be7ff',
      hazard: '#ff4d6d',
      moon: '#6be7ff',
    }),
    build(level) {
      level.spawn = { x: 24, y: 574 };
      level.add(
        solid(0, 600, 140, 40),
        solid(200, 600, 50, 40),
        crumble(250, 600, 60, 40, 0.18),
        solid(310, 600, 50, 40),
        fake(90, 520, 20, 80),
        solid(230, 550, 20, 50),
        sign(30, 556, 'trust the wall.'),
        light(180, 540, 100, '#a78bfa'),
      );

      level.add(
        trigger(58, 540, 20, 60, (game, lvl) => {
          lvl.invertTimer = 2.5;
          lvl.glitch = 0.9;
          game.audio.glitch();
          game.showToast('Left is right. Right is left.', 1700);
        }),
        trigger(238, 530, 18, 70, (game, lvl) => {
          lvl.glitch = 0.7;
          game.audio.glitch();
          game.showToast('Almost stable.');
        }),
      );

      level.add(goal(324, 556, 30, 44));
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 04 - Bad Weather
  // ─────────────────────────────────────────────────────────────
  {
    index: 3,
    name: 'Bad Weather',
    hint: 'The storm is not a metaphor. Okay, it is.',
    intro: 'Wind, lightning, and one very determined player.',
    starMessage: 'You are still here? Impressive. Also concerning.',
    palette: pal({
      skyTop: '#050b16',
      skyBottom: '#0b1d2c',
      hillFar: '#102d3d',
      hillNear: '#07121c',
      groundTop: '#6be7ff',
      accent: '#ffd166',
      hazard: '#ff6b9d',
      moon: '#dff6ff',
    }),
    build(level) {
      level.spawn = { x: 22, y: 574 };
      level.add(
        solid(0, 600, 120, 40),
        solid(150, 540, 70, 12),
        solid(240, 480, 70, 12),
        solid(150, 420, 70, 12),
        solid(240, 360, 70, 12),
        solid(150, 300, 70, 12),
        solid(240, 240, 80, 12),
        sign(26, 556, 'hold on.'),
        light(190, 300, 130, '#6be7ff'),
      );

      level.wind.push({ x: 0, y: 0, w: 360, h: 640, ax: 0, ay: 0 });
      const windController: Entity = {
        id: 'wind-controller',
        kind: 'decor',
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        update: (_dt, _game, lvl) => {
          const zone = lvl.wind[0];
          if (zone) zone.ax = Math.sin(lvl.time * 0.9) * 135;
        },
      };
      level.add(windController);

      level.add(
        laser(200, 0, 8, 640, 3.2, 0.12, 0.2),
        laser(280, 0, 8, 640, 3.8, 0.12, 1.5),
        goal(290, 196, 30, 44),
      );

      level.add(
        trigger(170, 540, 20, 60, (game) => {
          game.showToast('The wind says hi.');
        }),
      );
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 05 - Trust Issues
  // ─────────────────────────────────────────────────────────────
  {
    index: 4,
    name: 'Trust Issues',
    hint: 'Some bridges are trustworthy. Some are me.',
    intro: "Do not look down. Or do. I am not your dad.",
    starMessage: 'I could stop. I will not.',
    palette: pal({
      skyTop: '#170a1c',
      skyBottom: '#2a1226',
      hillFar: '#3b1830',
      hillNear: '#1b0b18',
      groundTop: '#ff9f1c',
      accent: '#ff6b9d',
      hazard: '#ff4d6d',
      moon: '#ffd166',
    }),
    build(level) {
      level.spawn = { x: 20, y: 534 };
      level.add(
        solid(0, 560, 80, 80),
        solid(320, 560, 40, 80),
        sign(20, 516, 'one bridge. probably.'),
        light(160, 500, 120, '#ff9f1c'),
      );

      const tiles: Entity[] = [
        solid(80, 520, 30, 10),
        falling(110, 520, 30, 10, 0.24),
        solid(140, 520, 30, 10),
        fake(170, 520, 30, 10),
        falling(200, 520, 30, 10, 0.24),
        solid(230, 520, 30, 10),
        falling(260, 520, 30, 10, 0.24),
        fake(290, 520, 30, 10),
      ];
      level.add(...tiles);

      level.add(
        saw(120, 478, 28, {
          from: { x: 120, y: 478 },
          to: { x: 260, y: 478 },
          speed: 55,
          phase: 0.1,
          spin: 6,
        }),
        goal(324, 516, 30, 44),
      );
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 06 - Lights Out
  // ─────────────────────────────────────────────────────────────
  {
    index: 5,
    name: 'Lights Out',
    hint: 'I left the light on for you. Then I turned it off.',
    intro: 'The dark is just the level with the lights off.',
    starMessage: 'That noise was not a checkpoint. It never was.',
    palette: pal({
      skyTop: '#02030a',
      skyBottom: '#070b18',
      hillFar: '#0a1124',
      hillNear: '#03050c',
      groundTop: '#6be7ff',
      accent: '#6be7ff',
      hazard: '#ff6b9d',
      moon: '#dff6ff',
    }),
    build(level) {
      level.spawn = { x: 22, y: 574 };
      level.darkness = 0.94;
      const p3 = crumble(120, 420, 60, 12, 0.72);
      level.add(
        solid(0, 600, 80, 40),
        solid(110, 540, 60, 12),
        solid(200, 480, 60, 12),
        p3,
        solid(220, 360, 60, 12),
        solid(140, 300, 60, 12),
        solid(240, 240, 60, 12),
        solid(260, 180, 80, 12),
        light(40, 560, 70, '#6be7ff'),
        light(140, 528, 65, '#6be7ff'),
        light(230, 468, 65, '#6be7ff'),
        light(150, 408, 65, '#6be7ff'),
        light(250, 348, 65, '#6be7ff'),
        light(170, 288, 65, '#6be7ff'),
        light(270, 228, 65, '#6be7ff'),
        light(300, 168, 70, '#ffd166'),
      );

      level.add(
        trigger(120, 408, 60, 14, (game, lvl) => {
          game.audio.glitch();
          game.shake = 0.5;
          lvl.glitch = 0.5;
          game.showToast('Lights out. Good luck.', 1500);
          // The platform is already crumbling from the landing. This is just drama.
          p3.state = 'shaking';
        }),
        goal(290, 136, 30, 44),
      );
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 07 - The Wait
  // ─────────────────────────────────────────────────────────────
  {
    index: 6,
    name: 'The Wait',
    hint: 'Good things come to those who wait. And jump.',
    intro: 'The belt is moving. Your patience is not.',
    starMessage: 'You have died {deaths} times. Just thought you should know.',
    palette: pal({
      skyTop: '#140d08',
      skyBottom: '#2a1a0c',
      hillFar: '#3a2410',
      hillNear: '#1b1107',
      groundTop: '#ffb703',
      accent: '#ff9f1c',
      hazard: '#ff4d6d',
      moon: '#ffe9a8',
    }),
    build(level) {
      level.spawn = { x: 22, y: 574 };
      level.add(
        solid(0, 600, 360, 40),
        sign(24, 556, 'almost there.'),
        light(170, 540, 120, '#ffb703'),
      );

      level.wind.push(
        { x: 80, y: 560, w: 100, h: 80, ax: -90, ay: 0 },
        { x: 220, y: 560, w: 100, h: 80, ax: -120, ay: 0 },
      );

      level.add(
        crusher(110, 360, 44, 100, 540, 2.8, 0),
        crusher(240, 340, 44, 100, 520, 3.2, 1.1),
        goal(326, 556, 30, 44),
      );

      level.add(
        trigger(174, 540, 34, 60, (game) => {
          game.audio.trap();
          game.showToast('Checkpoint! Just kidding.', 1500);
        }),
        sign(172, 548, 'checkpoint'),
      );
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 08 - Double Jump?
  // ─────────────────────────────────────────────────────────────
  {
    index: 7,
    name: 'Double Jump?',
    hint: 'Double jump unlocked. Trust me.',
    intro: 'Some things are hidden. Like the actual double jump.',
    starMessage: 'At this point, quitting would be reasonable.',
    palette: pal({
      skyTop: '#080a1c',
      skyBottom: '#161a3a',
      hillFar: '#22265a',
      hillNear: '#0d0f22',
      groundTop: '#6be7ff',
      accent: '#ff6b9d',
      hazard: '#ff9f1c',
      moon: '#dff6ff',
    }),
    build(level) {
      level.spawn = { x: 22, y: 574 };
      level.add(
        solid(0, 600, 80, 40),
        solid(240, 540, 60, 100),
        solid(300, 600, 60, 40),
        sign(8, 556, 'double jump!'),
        light(60, 590, 40, '#6be7ff'),
        light(260, 520, 80, '#ff6b9d'),
      );

      const spring: Entity = {
        id: 'spring',
        kind: 'decor',
        x: 45,
        y: 585,
        w: 30,
        h: 15,
        timer: 0,
        label: 'spring',
      };
      spring.update = (dt, game, _level, self) => {
        self.timer = Math.max(0, (self.timer ?? 0) - dt);
        if ((self.timer ?? 0) <= 0 && overlap(game.player, self)) {
          self.timer = 1.2;
          game.player.vy = -680;
          game.player.vx = 290;
          game.player.boostTimer = 0.9;
          game.player.boostVx = 290;
          game.player.grounded = false;
          game.player.groundId = null;
          game.audio.swoosh();
          game.particles.starBurst(game.player.centerX, game.player.centerY);
          game.showToast('Double jump unlocked! (Not really.)', 1600);
        }
      };
      level.add(spring);

      level.add(
        fake(150, 500, 44, 12),
        sign(150, 486, 'land here!'),
        goal(260, 496, 30, 44),
      );
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 09 - The Trick
  // ─────────────────────────────────────────────────────────────
  {
    index: 8,
    name: 'The Trick',
    hint: 'You win! (Please ignore the floor.)',
    intro: 'This is the easy one. I promise.',
    starMessage: 'One more level. I promise absolutely nothing.',
    palette: pal({
      skyTop: '#160a20',
      skyBottom: '#2c1330',
      hillFar: '#44183f',
      hillNear: '#1d0b22',
      groundTop: '#ffd166',
      accent: '#ff6b9d',
      hazard: '#ff4d6d',
      moon: '#ffe9a8',
    }),
    build(level) {
      level.spawn = { x: 24, y: 574 };
      level.add(
        solid(0, 600, 360, 40),
        sign(64, 556, 'you did it!'),
        light(180, 540, 120, '#ffd166'),
      );

      const fakeGoal = trigger(
        296,
        552,
        40,
        48,
        (game) => {
          game.fakeWin();
        },
        { label: 'fake-goal' },
      );
      level.add(fakeGoal);

      level.add(
        trigger(150, 540, 30, 60, (game) => {
          game.showToast('You did it. Suspicious.');
        }),
      );
    },
    buildPhase2(level) {
      level.spawn = { x: 24, y: 574 };
      level.add(
        solid(0, 600, 360, 40),
        solid(40, 540, 70, 12),
        solid(150, 480, 70, 12),
        solid(60, 420, 70, 12),
        solid(170, 360, 70, 12),
        solid(80, 300, 70, 12),
        solid(190, 240, 70, 12),
        solid(260, 180, 80, 12),
        light(75, 528, 80, '#ffd166'),
        light(185, 468, 80, '#ffd166'),
        light(95, 408, 80, '#ff6b9d'),
        light(205, 348, 80, '#ff6b9d'),
        light(115, 288, 80, '#ffd166'),
        light(225, 228, 80, '#ffd166'),
        light(300, 168, 80, '#ff6b9d'),
      );

      level.add(
        crusher(110, 250, 40, 90, 430, 2.6, 0.3),
        crusher(250, 200, 40, 90, 400, 3.1, 1.2),
        saw(80, 270, 30, {
          from: { x: 80, y: 270 },
          to: { x: 260, y: 270 },
          speed: 65,
          phase: 0.2,
          spin: 7,
        }),
        spike(200, 468, 20, 12, 'up'),
        spike(100, 408, 20, 12, 'up'),
        goal(286, 136, 30, 44),
      );

      level.add(
        trigger(60, 500, 20, 40, (game) => {
          game.showToast('No more tricks. Probably.');
        }),
      );
    },
  },

  // ─────────────────────────────────────────────────────────────
  // 10 - Last Climb
  // ─────────────────────────────────────────────────────────────
  {
    index: 9,
    name: 'Last Climb',
    hint: 'No traps. I promise. Mostly.',
    intro: 'One last climb. Nothing personal.',
    starMessage: 'You made it. I am as shocked as you are.',
    palette: pal({
      skyTop: '#05030f',
      skyBottom: '#1a0b2e',
      hillFar: '#2a1248',
      hillNear: '#100620',
      groundTop: '#ffd166',
      accent: '#ff6b9d',
      hazard: '#ff6b9d',
      moon: '#ffe9a8',
    }),
    build(level) {
      level.spawn = { x: 22, y: 574 };
      level.add(
        solid(0, 600, 120, 40),
        solid(90, 540, 60, 12),
        solid(160, 480, 60, 12),
        solid(230, 420, 60, 12),
        solid(160, 360, 60, 12),
        solid(90, 300, 60, 12),
        solid(160, 240, 60, 12),
        solid(230, 180, 60, 12),
        solid(120, 120, 120, 12),
        light(180, 560, 90, '#ffd166'),
        light(180, 400, 100, '#ff6b9d'),
        light(180, 220, 110, '#6be7ff'),
      );

      const flower: Entity = {
        id: 'flower-trap',
        kind: 'decor',
        x: 70,
        y: 580,
        w: 20,
        h: 20,
        label: 'fake-spike',
      };
      flower.update = (_dt, game, _level, self) => {
        if (game.player.x > 58) self.label = 'flower';
      };
      level.add(flower);

      level.add(
        sign(24, 556, 'no traps.'),
        goal(160, 76, 40, 44, { label: 'guide' }),
      );
    },
  },
];

export default levels;
