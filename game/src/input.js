// Keyboard and mouse: arrows or WASD drive, Shift or Space drifts, E or a
// click fires the item, holding the mouse on a side of the screen steers.
export class Input {
  constructor(canvas, onAnyKey) {
    this.keys = new Set();
    this.mouseSteer = 0;
    this.itemQueued = false;
    this.pressed = new Set();
    const down = (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
      if (!e.repeat) { this.pressed.add(code); onAnyKey(code); }
      this.keys.add(code);
    };
    const up = (e) => this.keys.delete(e.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseSteer = 0; });
    canvas.addEventListener('pointerdown', (e) => {
      onAnyKey('Mouse');
      const rect = canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      if (px < 0.3) this.mouseSteer = -1;
      else if (px > 0.7) this.mouseSteer = 1;
      else this.itemQueued = true;
      this.click = { x: px, y: (e.clientY - rect.top) / rect.height };
    });
    window.addEventListener('pointerup', () => { this.mouseSteer = 0; });
  }
  get steer() {
    let s = this.mouseSteer;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) s -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) s += 1;
    return Math.max(-1, Math.min(1, s));
  }
  get throttle() { return this.keys.has('ArrowUp') || this.keys.has('KeyW'); }
  get brake() { return this.keys.has('ArrowDown') || this.keys.has('KeyS'); }
  get drift() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('Space');
  }
  consumeItem() {
    const fire = this.itemQueued || this.pressed.has('KeyE') || this.pressed.has('KeyF');
    this.itemQueued = false;
    return fire;
  }
  wasPressed(code) { return this.pressed.has(code); }
  takeClick() { const c = this.click; this.click = null; return c; }
  endFrame() { this.pressed.clear(); }
}
