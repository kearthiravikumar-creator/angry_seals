// ═══════════════════════════════════════════════════════════════
//  Slider.ts  —  Reusable horizontal slider component for Phaser
//
//  Usage:
//    const s = new Slider(scene, x, y, width, { ... options });
//    s.onChange = (value) => { ... };
// ═══════════════════════════════════════════════════════════════

import Phaser from 'phaser';

export interface SliderOptions {
  min:          number;
  max:          number;
  value:        number;
  step:         number;
  label:        string;
  unit:         string;
  trackColor?:  number;
  handleColor?: number;
  labelColor?:  string;
  width?:       number;
}

export class Slider {
  private scene:    Phaser.Scene;
  private x:        number;
  private y:        number;
  private width:    number;
  private opts:     Required<SliderOptions>;

  private track!:       Phaser.GameObjects.Rectangle;
  private fill!:        Phaser.GameObjects.Rectangle;
  private handle!:      Phaser.GameObjects.Rectangle;
  private labelText!:   Phaser.GameObjects.Text;
  private valueText!:   Phaser.GameObjects.Text;

  private _value:   number;

  /** Called whenever the value changes */
  onChange: ((value: number) => void) | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, options: SliderOptions) {
    this.scene = scene;
    this.x     = x;
    this.y     = y;
    this.width = options.width ?? 200;
    this.opts  = {
      trackColor:  0x334455,
      handleColor: 0x5bc8f5,
      labelColor:  '#aaaacc',
      width:       this.width,
      ...options,
    };
    this._value = options.value;
    this.build();
  }

  private build(): void {
    const { x, y, width } = this;
    const o = this.opts;
    const DEPTH = 15; // above all panel backgrounds

    // Label
    this.labelText = this.scene.add.text(x, y - 14, o.label, {
      fontFamily: 'monospace',
      fontSize:   '12px',
      color:      o.labelColor,
    }).setDepth(DEPTH);

    // Value readout (right-aligned)
    this.valueText = this.scene.add.text(x + width, y - 14, '', {
      fontFamily: 'monospace',
      fontSize:   '12px',
      color:      '#' + o.handleColor.toString(16).padStart(6, '0'),
    }).setOrigin(1, 0).setDepth(DEPTH);

    // Track background
    this.track = this.scene.add.rectangle(x + width / 2, y, width, 6, o.trackColor, 1)
      .setOrigin(0.5).setDepth(DEPTH);

    // Filled portion
    this.fill = this.scene.add.rectangle(x, y, 1, 6, o.handleColor, 0.5)
      .setOrigin(0, 0.5).setDepth(DEPTH);

    // Handle
    this.handle = this.scene.add.rectangle(x, y, 14, 22, o.handleColor, 1)
      .setOrigin(0.5)
      .setDepth(DEPTH + 1)
      .setInteractive({ useHandCursor: true, draggable: true });

    // Click on track to jump
    this.track.setInteractive({ useHandCursor: true });
    this.track.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      this.setFromPixel(ptr.x);
    });

    // Drag handle
    this.scene.input.setDraggable(this.handle);
    this.handle.on('drag', (_ptr: Phaser.Input.Pointer, dragX: number) => {
      this.setFromPixel(dragX);
    });

    // Hover glow
    this.handle.on('pointerover', () => this.handle.setAlpha(0.8));
    this.handle.on('pointerout',  () => this.handle.setAlpha(1.0));

    this.refresh();
  }

  private setFromPixel(px: number): void {
    const clamped  = Phaser.Math.Clamp(px, this.x, this.x + this.width);
    const fraction = (clamped - this.x) / this.width;
    const range    = this.opts.max - this.opts.min;
    const steps    = Math.round(fraction * range / this.opts.step);
    this._value    = this.opts.min + steps * this.opts.step;
    // Keep within bounds after rounding
    this._value    = Phaser.Math.Clamp(this._value, this.opts.min, this.opts.max);
    this.refresh();
    this.onChange?.(this._value);
  }

  private refresh(): void {
    const fraction = (this._value - this.opts.min) / (this.opts.max - this.opts.min);
    const hx       = this.x + fraction * this.width;

    this.handle.setX(hx);
    this.fill.setX(this.x);
    this.fill.setDisplaySize(fraction * this.width, 6);

    const dp = this.opts.step < 1 ? 2 : 1;
    this.valueText.setText(`${this._value.toFixed(dp)} ${this.opts.unit}`);
  }

  get value(): number { return this._value; }

  setValue(v: number, silent = false): void {
    this._value = Phaser.Math.Clamp(v, this.opts.min, this.opts.max);
    this.refresh();
    if (!silent) this.onChange?.(this._value);
  }

  setVisible(v: boolean): void {
    this.labelText.setVisible(v);
    this.valueText.setVisible(v);
    this.track.setVisible(v);
    this.fill.setVisible(v);
    this.handle.setVisible(v);
  }

  destroy(): void {
    this.labelText.destroy();
    this.valueText.destroy();
    this.track.destroy();
    this.fill.destroy();
    this.handle.destroy();
  }
}
