// ═══════════════════════════════════════════════════════════════
//  AchievementNotification.ts
//  Shows a "YOU'VE EARNED A SEAL OF APPROVAL!" pop-up in any
//  Phaser scene when an achievement is unlocked.
//  Supports a queue so multiple unlocks don't overlap.
// ═══════════════════════════════════════════════════════════════

import Phaser from 'phaser';
import { ACHIEVEMENT_MAP } from '../systems/AchievementSystem';
import { GAME_WIDTH } from '../config/GameConfig';

export class AchievementNotification {
  private scene:   Phaser.Scene;
  private queue:   string[] = [];
  private showing: boolean  = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** Queue one or more achievement IDs to show */
  show(ids: string[]): void {
    this.queue.push(...ids);
    if (!this.showing) this.next();
  }

  private next(): void {
    if (this.queue.length === 0) { this.showing = false; return; }
    this.showing = true;
    const id  = this.queue.shift()!;
    const def = ACHIEVEMENT_MAP.get(id);
    if (!def) { this.next(); return; }
    this.render(def);
  }

  private render(def: { name: string; description: string; emoji: string }): void {
    const W   = 420;
    const H   = 80;
    const x   = GAME_WIDTH - W / 2 - 16;
    const y   = H / 2 + 16;

    const container = this.scene.add.container(x, y - 100).setDepth(50).setAlpha(0);

    const bg = this.scene.add.rectangle(0, 0, W, H, 0x0a0514, 0.95)
      .setStrokeStyle(2, 0xf5e05b);

    const header = this.scene.add.text(0, -H / 2 + 12,
      "YOU'VE EARNED A SEAL OF APPROVAL!",
      { fontFamily:'monospace', fontSize:'10px', color:'#f5e05b' }
    ).setOrigin(0.5, 0);

    const emojiTxt = this.scene.add.text(-W / 2 + 20, 4,
      def.emoji, { fontSize:'28px' }
    ).setOrigin(0, 0.5);

    const name = this.scene.add.text(-W / 2 + 56, -6,
      def.name,
      { fontFamily:'monospace', fontSize:'14px', color:'#ffffff' }
    ).setOrigin(0, 0);

    const desc = this.scene.add.text(-W / 2 + 56, 10,
      def.description,
      { fontFamily:'monospace', fontSize:'10px', color:'#aaaacc' }
    ).setOrigin(0, 0);

    container.add([bg, header, emojiTxt, name, desc]);

    // Slide in from top-right
    this.scene.tweens.add({
      targets:  container,
      y:        y,
      alpha:    1,
      duration: 350,
      ease:     'Back.easeOut',
    });

    // Hold for 3s then slide out
    this.scene.time.delayedCall(3200, () => {
      this.scene.tweens.add({
        targets:  container,
        y:        y - 100,
        alpha:    0,
        duration: 300,
        ease:     'Power2',
        onComplete: () => {
          container.destroy();
          this.scene.time.delayedCall(200, () => this.next());
        },
      });
    });
  }
}
