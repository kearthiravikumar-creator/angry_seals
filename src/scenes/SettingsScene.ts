// ─────────────────────────────────────────────
//  SettingsScene
//  Phase 2: working settings stubs with
//  volume controls and reset progress.
//  Full settings built in Phase 10.
// ─────────────────────────────────────────────

import { SCENES, GAME_WIDTH, GAME_HEIGHT } from '../config/GameConfig';
import { BaseScene } from './BaseScene';

export class SettingsScene extends BaseScene {
  constructor() {
    super({ key: SCENES.SETTINGS });
  }

  create(): void {
    super.create();
    this.addBackground(0x0a0a1a);
    this.addHeader('⚙  SETTINGS', 0x888888);
    this.addBackButton();

    this.createSettingsPanel();
  }

  private createSettingsPanel(): void {
    const cx = GAME_WIDTH / 2;
    const settings = this.save.getSettings();

    // Panel
    this.add.rectangle(cx, GAME_HEIGHT / 2 + 30, 700, 420, 0x111130)
      .setStrokeStyle(2, 0x444466);

    let y = 160;
    const lineH = 70;

    // Music volume
    this.addLabeledValue(cx, y, 'Music Volume', `${Math.round(settings.musicVolume * 100)}%`, 0x5bc8f5);
    y += lineH;

    // SFX volume
    this.addLabeledValue(cx, y, 'SFX Volume', `${Math.round(settings.sfxVolume * 100)}%`, 0x5bc8f5);
    y += lineH;

    // Fullscreen note
    this.addLabeledValue(cx, y, 'Fullscreen', 'Press F11 in browser', 0x888888);
    y += lineH;

    // Divider
    this.add.rectangle(cx, y + 10, 600, 2, 0x333355);
    y += 40;

    // Reset progress
    this.createResetButton(cx, y + 30);

    // Phase note
    this.add.text(cx, GAME_HEIGHT - 40,
      'Full settings controls arrive in Phase 10', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#445566',
    }).setOrigin(0.5);
  }

  private addLabeledValue(cx: number, y: number, label: string, value: string, color: number): void {
    this.add.text(cx - 240, y, label, {
      fontFamily: 'monospace',
      fontSize: '17px',
      color: '#aaaacc',
    }).setOrigin(0, 0.5);

    this.add.text(cx + 240, y, value, {
      fontFamily: 'monospace',
      fontSize: '17px',
      color: '#' + color.toString(16).padStart(6, '0'),
    }).setOrigin(1, 0.5);
  }

  private createResetButton(cx: number, y: number): void {
    const btn = this.add.rectangle(cx, y, 300, 48, 0x1a0a0a)
      .setStrokeStyle(2, 0xff4444)
      .setInteractive({ useHandCursor: true });

    const txt = this.add.text(cx, y, '⚠  RESET ALL PROGRESS', {
      fontFamily: 'monospace',
      fontSize: '15px',
      color: '#ff4444',
    }).setOrigin(0.5);

    let confirmMode = false;

    btn.on('pointerover', () => btn.setFillStyle(0xff4444, 0.2));
    btn.on('pointerout',  () => { if (!confirmMode) btn.setFillStyle(0x1a0a0a); });

    btn.on('pointerdown', () => {
      if (!confirmMode) {
        confirmMode = true;
        txt.setText('⚠  ARE YOU SURE? CLICK AGAIN');
        btn.setFillStyle(0xff4444, 0.4);

        // Auto-cancel after 3 s
        this.time.delayedCall(3000, () => {
          confirmMode = false;
          txt.setText('⚠  RESET ALL PROGRESS');
          btn.setFillStyle(0x1a0a0a);
        });
      } else {
        this.save.reset();
        txt.setText('✓  PROGRESS RESET');
        confirmMode = false;
        btn.setFillStyle(0x1a0a0a);
        this.time.delayedCall(1500, () => this.scene.start(SCENES.MAIN_MENU));
      }
    });
  }
}
