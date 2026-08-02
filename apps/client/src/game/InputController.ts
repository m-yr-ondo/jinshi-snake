export class InputController {
  targetAngle = 0;
  boosting = false;
  private keyboardBoost = false;
  private pointerBoost = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  destroy(): void {
    window.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }

  private readonly onPointerMove = (event: PointerEvent) => {
    const bounds = this.canvas.getBoundingClientRect();
    this.targetAngle = Math.atan2(
      event.clientY - bounds.top - bounds.height / 2,
      event.clientX - bounds.left - bounds.width / 2
    );
  };

  private readonly onPointerDown = (event: PointerEvent) => {
    if (event.button === 0) this.pointerBoost = true;
    this.updateBoost();
  };

  private readonly onPointerUp = () => {
    this.pointerBoost = false;
    this.updateBoost();
  };

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (event.code === 'Space') {
      event.preventDefault();
      this.keyboardBoost = true;
      this.updateBoost();
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent) => {
    if (event.code === 'Space') {
      this.keyboardBoost = false;
      this.updateBoost();
    }
  };

  private updateBoost(): void {
    this.boosting = this.keyboardBoost || this.pointerBoost;
  }
}
