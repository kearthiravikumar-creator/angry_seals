// ─────────────────────────────────────────────
//  HowToPlayScene
//  Phase 2: navigation stub.
//  Full instructions built in Phase 10.
// ─────────────────────────────────────────────

import { SCENES } from '../config/GameConfig';
import { BaseScene } from './BaseScene';

export class HowToPlayScene extends BaseScene {
  constructor() {
    super({ key: SCENES.HOW_TO_PLAY });
  }

  create(): void {
    super.create();
    this.addBackground(0x0a0a1a);
    this.addHeader('❓  HOW TO PLAY', 0xc85bf5);
    this.addBackButton();
    this.addComingSoon('How to Play\n(Phase 10)', 0xc85bf5);
  }
}
