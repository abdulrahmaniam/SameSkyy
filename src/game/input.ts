export type InputAction = 'left' | 'right' | 'jump';

const GAME_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'KeyA',
  'KeyD',
  'KeyW',
  'Space',
]);

export class Input {
  private keys = new Set<string>();
  private virtual: Record<InputAction, boolean> = { left: false, right: false, jump: false };
  private jumpQueued = false;

  constructor() {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.reset);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.reset();
    });
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (GAME_KEYS.has(event.code)) {
      event.preventDefault();
      if (!event.repeat) {
        if (event.code === 'Space' || event.code === 'KeyW' || event.code === 'ArrowUp') {
          this.jumpQueued = true;
        }
      }
      this.keys.add(event.code);
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  get left(): boolean {
    return this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.virtual.left;
  }

  get right(): boolean {
    return this.keys.has('ArrowRight') || this.keys.has('KeyD') || this.virtual.right;
  }

  get jumpHeld(): boolean {
    return (
      this.keys.has('Space') ||
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp') ||
      this.virtual.jump
    );
  }

  get axis(): number {
    return (this.right ? 1 : 0) - (this.left ? 1 : 0);
  }

  setVirtual(action: InputAction, down: boolean): void {
    if (down && action === 'jump' && !this.virtual.jump) {
      this.jumpQueued = true;
    }
    this.virtual[action] = down;
  }

  consumeJump(): boolean {
    const queued = this.jumpQueued;
    this.jumpQueued = false;
    return queued;
  }

  reset(): void {
    this.keys.clear();
    this.virtual.left = false;
    this.virtual.right = false;
    this.virtual.jump = false;
    this.jumpQueued = false;
  }
}
