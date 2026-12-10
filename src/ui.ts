import { CONFIG, fillStats } from './content';
import { Game } from './game/game';
import levels from './game/levels';
import { LEVEL_COUNT, MERCY_THRESHOLD } from './game/storage';
import type { GameCallbacks, GameState, Progress } from './game/types';

const REPLY_SENT_KEY = 'trust-me-reply-sent-v1';

/* ── inline icon sprite ──────────────────────────────────────── */

const ICON_PATHS: Record<string, string> = {
  skull:
    '<path d="M12 3a7 7 0 0 0-7 7v3.2c0 1.2.7 2.3 1.8 2.8l.7.3V20a1 1 0 0 0 1 1h1.5v-2.2h2V21h2v-2.2h2V21H18a1 1 0 0 0 1-1v-3.7l.7-.3c1.1-.5 1.8-1.6 1.8-2.8V10a7 7 0 0 0-7-7Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="9.2" cy="10.3" r="1.5" fill="currentColor"/><circle cx="14.8" cy="10.3" r="1.5" fill="currentColor"/><path d="M10 15.2h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  star: '<path d="M12 2.6l2.85 5.78 6.38.93-4.62 4.5 1.09 6.36L12 17.17l-5.7 3-1.09-6.36-4.62-4.5 6.38-.93L12 2.6z" fill="currentColor"/>',
  pause:
    '<rect x="7" y="5" width="3.4" height="14" rx="1" fill="currentColor"/><rect x="13.6" y="5" width="3.4" height="14" rx="1" fill="currentColor"/>',
  soundOn:
    '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  soundOff:
    '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  left: '<path d="M14.5 6L8.5 12l6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  right: '<path d="M9.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  up: '<path d="M6 14.5L12 8.5l6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  sparkle: '<path d="M12 2.5l1.7 6.8 6.8 1.7-6.8 1.7L12 19.5l-1.7-6.8L3.5 11l6.8-1.7L12 2.5z" fill="currentColor"/>',
  play: '<path d="M8 5.5l11 6.5-11 6.5z" fill="currentColor"/>',
};

function icon(name: string): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
}

function injectIconSprite(): void {
  const host = document.createElement('div');
  host.style.position = 'absolute';
  host.style.width = '0';
  host.style.height = '0';
  host.style.overflow = 'hidden';
  host.setAttribute('aria-hidden', 'true');
  host.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg">${Object.entries(ICON_PATHS)
    .map(([name, body]) => `<symbol id="i-${name}" viewBox="0 0 24 24">${body}</symbol>`)
    .join('')}</svg>`;
  document.body.prepend(host);
}

function paintIcon(element: HTMLElement, name: string): void {
  element.dataset.icon = name;
  element.innerHTML = icon(name);
}

function hydrateIcons(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-icon]').forEach((element) => {
    const name = element.dataset.icon;
    if (name) paintIcon(element, name);
  });
}

/* ── app ─────────────────────────────────────────────────────── */

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing #${id}`);
  return element as T;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function pad(value: number): string {
  return String(value + 1).padStart(2, '0');
}

function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Not all browsers allow it. That's fine.
  }
}

export function startApp(): Game {
  injectIconSprite();
  hydrateIcons();

  document.title = CONFIG.title;
  const title = document.querySelector<HTMLElement>('.game-title');
  if (title) {
    title.innerHTML = CONFIG.title
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => `<span>${escapeHtml(word)}</span>`)
      .join('');
  }
  const menuKicker = document.getElementById('menu-kicker');
  if (menuKicker) menuKicker.textContent = CONFIG.subtitle;

  const canvas = byId<HTMLCanvasElement>('game');
  const ui = byId<HTMLElement>('ui');
  const hud = byId<HTMLElement>('hud');
  const touch = byId<HTMLElement>('touch-controls');
  const toast = byId<HTMLElement>('toast');
  const fade = byId<HTMLElement>('fade');
  const rotateHint = byId<HTMLElement>('rotate-hint');

  const screens: Record<string, HTMLElement> = {
    menu: byId('screen-menu'),
    levels: byId('screen-levels'),
    intro: byId('screen-intro'),
    pause: byId('screen-pause'),
    complete: byId('screen-complete'),
    how: byId('screen-how'),
    fakewin: byId('screen-fakewin'),
    letter: byId('screen-letter'),
  };

  const hudLevel = byId<HTMLElement>('hud-level');
  const hudLevelName = byId<HTMLElement>('hud-level-name');
  const hudDeaths = byId<HTMLElement>('hud-deaths');
  const hudStars = byId<HTMLElement>('hud-stars');

  const introNumber = byId<HTMLElement>('intro-number');
  const introKicker = byId<HTMLElement>('intro-kicker-number');
  const introName = byId<HTMLElement>('intro-name');
  const introFlavor = byId<HTMLElement>('intro-flavor');
  const introHint = byId<HTMLElement>('intro-hint');
  const introDeaths = byId<HTMLElement>('intro-deaths');

  const completeName = byId<HTMLElement>('complete-level-name');
  const completeMessage = byId<HTMLElement>('complete-message');
  const completeDeaths = byId<HTMLElement>('complete-deaths');
  const completeMercy = byId<HTMLElement>('complete-mercy');
  const starReward = document.querySelector<HTMLElement>('.star-reward');

  const levelGrid = byId<HTMLElement>('level-grid');
  const letterText = byId<HTMLElement>('letter-text');
  const letterStats = byId<HTMLElement>('letter-stats');
  const letterScreen = screens.letter;
  const replyForm = byId<HTMLFormElement>('game-reply-form');
  const replyMessage = byId<HTMLTextAreaElement>('game-reply-message');
  const replyCount = byId<HTMLElement>('game-reply-count');
  const replyStatus = byId<HTMLElement>('game-reply-status');
  const replySend = byId<HTMLButtonElement>('game-reply-send');
  const replySendLabel = replySend.textContent?.trim() || 'Send';
  const replyNext = byId<HTMLElement>('game-reply-next');
  const btnMercy = byId<HTMLButtonElement>('btn-mercy');
  const btnFinish = byId<HTMLButtonElement>('btn-finish');
  const btnFakeContinue = byId<HTMLButtonElement>('btn-fake-continue');
  const btnPlay = byId<HTMLButtonElement>('btn-play');
  const btnOpenLetter = byId<HTMLButtonElement>('btn-open-letter');
  const menuProgress = byId<HTMLElement>('menu-progress');
  const cutsceneCaption = byId<HTMLElement>('cutscene-caption');

  btnMercy.textContent = CONFIG.mercyLabel;
  btnFakeContinue.textContent = CONFIG.fakeWinContinue;
  cutsceneCaption.textContent = CONFIG.starMessages[LEVEL_COUNT - 1] ?? '';
  rotateHint.classList.remove('hidden');

  const isTouch =
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0 ||
    'ontouchstart' in window;

  let game!: Game;
  let toastTimer = 0;
  let deathTimer = 0;
  let flashTimer = 0;
  let deathCard: HTMLElement | null = null;
  const mercyAnnounced = new Set<number>();

  const screenForState: Partial<Record<GameState, string>> = {
    menu: 'menu',
    levels: 'levels',
    intro: 'intro',
    paused: 'pause',
    complete: 'complete',
    fakewin: 'fakewin',
    letter: 'letter',
  };

  function activate(name: string | null): void {
    Object.values(screens).forEach((screen) => screen.classList.remove('is-active'));
    if (name && screens[name]) screens[name].classList.add('is-active');
  }

  function showToast(message: string, duration = 1500): void {
    if (!message) return;
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('is-visible');
    toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), duration);
  }

  function flash(color: string): void {
    window.clearTimeout(flashTimer);
    fade.style.background = color;
    fade.classList.remove('flash');
    void fade.offsetWidth;
    fade.classList.add('flash');
    flashTimer = window.setTimeout(() => {
      fade.classList.remove('flash');
      fade.style.background = '#000';
    }, 650);
  }

  function setMutedUI(muted: boolean): void {
    const name = muted ? 'soundOff' : 'soundOn';
    document
      .querySelectorAll<HTMLElement>('#btn-mute-menu [data-icon], #btn-pause-mute [data-icon]')
      .forEach((element) => paintIcon(element, name));
    const menuButton = byId<HTMLButtonElement>('btn-mute-menu');
    const pauseButton = byId<HTMLButtonElement>('btn-pause-mute');
    menuButton.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    menuButton.setAttribute('aria-pressed', String(muted));
    pauseButton.setAttribute('aria-pressed', String(muted));
  }

  function syncMenuExtras(): void {
    const progress = game.progress;
    const stars = progress.completed.filter(Boolean).length;
    const allDone = stars === LEVEL_COUNT;
    const started = stars > 0 || progress.unlocked > 0;
    btnPlay.textContent = allDone ? 'Play again' : started ? 'Continue' : 'Play';
    menuProgress.innerHTML = `<span class="icon">${icon('star')}</span><span>${stars} / ${LEVEL_COUNT} stars</span>`;
    btnOpenLetter.classList.toggle('hidden', !progress.completed[LEVEL_COUNT - 1]);
  }

  function populateIntro(): void {
    if (!game.level) return;
    const index = game.levelIndex;
    const number = pad(index);
    introNumber.textContent = number;
    introKicker.textContent = number;
    introName.textContent = game.level.name;
    introFlavor.textContent = game.level.intro;
    introHint.textContent = `"${game.level.hint}"`;
    const best = game.progress.bestDeaths[index];
    introDeaths.textContent = game.progress.completed[index]
      ? `${best} ${best === 1 ? 'death' : 'deaths'}`
      : '-';
  }

  function updateMercyButton(): void {
    const available = game.mercyAvailable;
    btnMercy.classList.toggle('hidden', !available);
    if (available) btnMercy.textContent = CONFIG.mercyLabel;
  }

  function setState(state: GameState): void {
    activate(screenForState[state] ?? null);

    const showHud = state === 'playing' || state === 'paused';
    hud.classList.toggle('hidden', !showHud);
    hud.setAttribute('aria-hidden', String(!showHud));
    const showTouch = state === 'playing' && isTouch;
    touch.classList.toggle('hidden', !showTouch);
    touch.setAttribute('aria-hidden', String(!showTouch));

    const showCaption = state === 'cutscene';
    cutsceneCaption.classList.toggle('hidden', !showCaption);
    if (showCaption) {
      cutsceneCaption.style.animation = 'none';
      void cutsceneCaption.offsetWidth;
      cutsceneCaption.style.animation = '';
    }

    if (state === 'menu') syncMenuExtras();
    if (state === 'intro') populateIntro();
    if (state === 'paused') updateMercyButton();
    if (state === 'letter') letterScreen.scrollTop = 0;
  }

  function showDeath(data: { deaths: number; quip: string; mercyAvailable: boolean }): void {
    window.clearTimeout(deathTimer);
    if (deathCard) deathCard.remove();

    const card = document.createElement('div');
    card.className = 'death-card';
    const count = document.createElement('span');
    count.className = 'death-count';
    count.textContent = `DEATH ${data.deaths}`;
    const quip = document.createElement('p');
    quip.className = 'death-quip';
    quip.textContent = data.quip;
    card.append(count, quip);
    ui.append(card);
    deathCard = card;

    flash('#2a0410');
    vibrate(28);

    deathTimer = window.setTimeout(() => {
      card.classList.add('is-out');
      window.setTimeout(() => {
        card.remove();
        if (deathCard === card) deathCard = null;
      }, 380);
    }, 1350);

    if (data.mercyAvailable && !mercyAnnounced.has(game.levelIndex)) {
      mercyAnnounced.add(game.levelIndex);
      showToast(CONFIG.mercyToast, 2400);
    }
  }

  function renderLevels(progress: Progress): void {
    levelGrid.innerHTML = '';
    levels.forEach((definition, index) => {
      const completed = Boolean(progress.completed[index]);
      const locked = index > progress.unlocked;
      const current = index === progress.unlocked && !completed;
      const button = document.createElement('button');
      button.className = `level-card${completed ? ' done' : ''}${locked ? ' locked' : ''}${
        current ? ' current' : ''
      }`;
      button.disabled = locked;
      button.setAttribute('aria-label', `${definition.name}${locked ? ' (locked)' : ''}`);

      const number = document.createElement('span');
      number.className = 'level-num';
      number.textContent = pad(index);

      const name = document.createElement('span');
      name.className = 'level-name';
      name.textContent = definition.name;

      const star = document.createElement('span');
      star.className = 'level-star';
      star.innerHTML = icon(completed ? 'star' : locked ? 'lock' : 'sparkle');

      const best = document.createElement('span');
      best.className = 'level-best';
      if (completed) {
        const count = progress.bestDeaths[index];
        if (progress.mercyUsed[index] && count >= MERCY_THRESHOLD) best.textContent = 'mercy granted';
        else best.textContent = count === 0 ? 'flawless' : `best ${count} ${count === 1 ? 'death' : 'deaths'}`;
      } else if (current) best.textContent = 'next up';

      button.append(number, name, star, best);
      if (!locked) {
        button.addEventListener('click', () => {
          game.unlockAudio();
          game.audio.click();
          game.startLevel(index);
        });
      }
      levelGrid.append(button);
    });
  }

  function renderLetter(data: { text: string; deaths: number; stars: number }): void {
    const filled = fillStats(data.text, data.deaths, data.stars);
    const paragraphs = filled.split('\n\n');
    letterText.innerHTML = paragraphs
      .map((paragraph, index) => {
        const signature = index === paragraphs.length - 1 ? ' class="signature"' : '';
        return `<p${signature}>${escapeHtml(paragraph).replaceAll('\n', '<br>')}</p>`;
      })
      .join('');

    const stars = Array.from({ length: LEVEL_COUNT }, (_, index) => {
      return `<span class="icon${index < data.stars ? ' filled' : ''}">${icon('star')}</span>`;
    }).join('');
    letterStats.innerHTML = `<div class="letter-stars">${stars}</div><span>${data.stars}/${LEVEL_COUNT} stars</span><span>·</span><span>${data.deaths} deaths</span><span>·</span><span>no refunds</span>`;

    btnFinish.textContent = CONFIG.finalButtonLabel;
    btnFinish.classList.remove('btn-answered');
  }

  function markReplySent(): void {
    replyForm.classList.remove('hidden');
    replyMessage.disabled = true;
    replySend.disabled = true;
    replySend.textContent = 'Sent';
    replyStatus.textContent = CONFIG.replySentMessage;
    replyNext.classList.remove('hidden');
  }

  function updateReplyCount(): void {
    replyCount.textContent = `${replyMessage.value.length} / 2000`;
  }

  replyMessage.addEventListener('input', updateReplyCount);
  updateReplyCount();

  if (CONFIG.replyEndpoint) {
    try {
      if (window.localStorage.getItem(REPLY_SENT_KEY) === 'true') {
        markReplySent();
      }
    } catch {
      replyStatus.textContent = 'This browser may not remember that a reply was already sent.';
    }
  }

  replyForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!CONFIG.replyEndpoint || replySend.disabled) return;

    const message = replyMessage.value;
    if (!message.trim()) {
      replyStatus.textContent = 'Write a reply first, or leave this page whenever you like.';
      replyMessage.focus();
      return;
    }

    const payload = {
      name: 'Message',
      context: CONFIG.replyContext,
      message,
    };

    replySend.disabled = true;
    replySend.textContent = 'Sending...';
    replyStatus.textContent = 'Sending...';

    try {
      const response = await fetch(CONFIG.replyEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        let errorMessage = `Reply service responded with HTTP ${response.status}.`;
        try {
          const body: unknown = await response.json();
          if (
            typeof body === 'object' &&
            body !== null &&
            'error' in body &&
            typeof body.error === 'string'
          ) {
            errorMessage = body.error;
          }
        } catch {
          // Keep the HTTP status when the server does not return JSON.
        }
        throw new Error(errorMessage);
      }

      markReplySent();
      try {
        window.localStorage.setItem(REPLY_SENT_KEY, 'true');
      } catch {
        replyStatus.textContent = CONFIG.replySentMessage;
      }
    } catch (error) {
      console.error('Game reply submission failed:', error);
      replySend.disabled = false;
      replySend.textContent = replySendLabel;
      replyStatus.textContent =
        error instanceof TypeError
          ? 'Could not reach the reply service. Please try again.'
          : `${error instanceof Error ? error.message : 'The reply could not be sent.'} Please try again.`;
    }
  });

  function spawnStars(): void {
    const layer = document.createElement('div');
    layer.className = 'celebrate-bits';
    for (let i = 0; i < 26; i += 1) {
      const spark = document.createElement('span');
      spark.className = 'celebrate-bit';
      spark.textContent = '✦';
      spark.style.left = `${5 + Math.random() * 90}%`;
      spark.style.fontSize = `${13 + Math.random() * 18}px`;
      spark.style.animationDelay = `${Math.random() * 0.7}s`;
      spark.style.animationDuration = `${2.1 + Math.random() * 1.2}s`;
      spark.style.color = ['#ff6b9d', '#ffd166', '#6be7ff', '#fff1f5'][i % 4];
      layer.append(spark);
    }
    ui.append(layer);
    window.setTimeout(() => layer.remove(), 3800);
  }

  const callbacks: GameCallbacks = {
    onHud(data) {
      hudLevel.textContent = pad(data.levelIndex);
      hudLevelName.textContent = data.levelName;
      hudDeaths.textContent = String(data.deaths);
      hudStars.textContent = String(data.stars);
    },
    onToast(message, duration) {
      showToast(message, duration);
    },
    onDeath(data) {
      showDeath(data);
    },
    onComplete(data) {
      completeName.textContent = data.levelName;
      completeMessage.textContent = data.message;
      completeDeaths.textContent = String(data.deaths);
      completeMercy.classList.toggle('hidden', !data.mercyUsed);
      if (starReward) {
        starReward.style.animation = 'none';
        void starReward.offsetWidth;
        starReward.style.animation = '';
      }
      vibrate([10, 35, 12, 35]);
      flash('#120818');
    },
    onState(state) {
      setState(state);
    },
    onFakeWin() {
      vibrate([18, 40, 18, 40, 70]);
      flash('#1a0a20');
    },
    onLetter(data) {
      renderLetter(data);
    },
    onMute(muted) {
      setMutedUI(muted);
    },
    onLevels(progress) {
      renderLevels(progress);
    },
  };

  game = new Game(canvas, callbacks);

  // First gesture unlocks the synth. Mobile browsers insist on this.
  const unlock = (): void => {
    game.unlockAudio();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);

  function bindButton(id: string, handler: () => void): void {
    byId<HTMLButtonElement>(id).addEventListener('click', () => {
      game.unlockAudio();
      game.audio.click();
      handler();
    });
  }

  function nextPlayIndex(): number {
    const progress = game.progress;
    if (progress.completed.every(Boolean)) return 0;
    let index = Math.min(progress.unlocked, LEVEL_COUNT - 1);
    while (index > 0 && progress.completed[index]) index -= 1;
    return index;
  }

  bindButton('btn-play', () => game.startLevel(nextPlayIndex()));
  bindButton('btn-levels', () => game.openLevels());
  bindButton('btn-levels-back', () => game.showMenu());
  bindButton('btn-open-letter', () => game.showLetter());
  bindButton('btn-letter-menu', () => game.showMenu());
  bindButton('btn-intro-start', () => game.beginPlay());
  bindButton('btn-intro-back', () => game.openLevels());
  bindButton('btn-pause', () => game.pause());
  bindButton('btn-resume', () => game.resume());
  bindButton('btn-restart', () => game.restartLevel());
  bindButton('btn-pause-levels', () => game.openLevels());
  bindButton('btn-mercy', () => game.mercy());
  bindButton('btn-pause-mute', () => game.toggleMute());
  bindButton('btn-mute-menu', () => game.toggleMute());
  bindButton('btn-next', () => game.nextLevel());
  bindButton('btn-complete-levels', () => game.openLevels());
  bindButton('btn-fake-continue', () => game.continueFakeWin());

  bindButton('btn-how', () => {
    activate('how');
  });
  bindButton('btn-how-back', () => setState(game.state));
  bindButton('btn-how-close', () => setState(game.state));

  byId<HTMLButtonElement>('btn-replay').addEventListener('click', () => {
    game.unlockAudio();
    game.audio.click();
    game.startLevel(0);
  });

  byId<HTMLButtonElement>('btn-finish').addEventListener('click', () => {
    game.unlockAudio();
    game.audio.chime();
    spawnStars();
    vibrate([12, 30, 12, 30, 60]);
    btnFinish.textContent = CONFIG.finalButtonReply;
    btnFinish.classList.add('btn-answered');
    if (CONFIG.replyEndpoint && replyForm.classList.contains('hidden')) {
      replyForm.classList.remove('hidden');
      replyForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      replyMessage.focus({ preventScroll: true });
    }
  });

  // Touch controls.
  touch.querySelectorAll<HTMLButtonElement>('.touch-btn').forEach((button) => {
    const dir = button.dataset.dir;
    if (!dir) return;
    const action = dir === 'jump' ? 'jump' : dir === 'left' ? 'left' : 'right';

    const down = (event: PointerEvent): void => {
      event.preventDefault();
      game.unlockAudio();
      try {
        button.setPointerCapture(event.pointerId);
      } catch {
        // Older browsers may not support capture. Pointerup still works.
      }
      button.classList.add('is-pressed');
      game.input.setVirtual(action, true);
      if (action === 'jump') vibrate(8);
    };

    const up = (event: PointerEvent): void => {
      event.preventDefault();
      button.classList.remove('is-pressed');
      game.input.setVirtual(action, false);
    };

    button.addEventListener('pointerdown', down);
    button.addEventListener('pointerup', up);
    button.addEventListener('pointercancel', up);
    button.addEventListener('lostpointercapture', up);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  });

  // Keyboard shortcuts that aren't movement.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') {
      event.preventDefault();
      if (game.state === 'playing') game.pause();
      else if (game.state === 'paused') game.resume();
      return;
    }
    if (event.code === 'KeyR' && (game.state === 'playing' || game.state === 'paused')) {
      event.preventDefault();
      game.restartLevel();
      return;
    }
    if (event.code === 'KeyM') {
      event.preventDefault();
      game.toggleMute();
    }
  });

  // A long-press on the canvas shouldn't open Android's context menu.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  game.boot();
  return game;
}
