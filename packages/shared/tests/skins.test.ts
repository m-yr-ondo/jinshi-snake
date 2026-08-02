import {
  DEFAULT_SNAKE_SKIN_ID,
  SNAKE_SKINS,
  getSnakeSkin,
  isSnakeSkinId,
  skinColorAtDistance
} from '../src/index.js';
import { describe, expect, it } from 'vitest';

describe('snake skin catalogue', () => {
  it('contains twelve unique, internally valid original presets', () => {
    expect(SNAKE_SKINS).toHaveLength(12);
    expect(new Set(SNAKE_SKINS.map((skin) => skin.id)).size).toBe(SNAKE_SKINS.length);
    for (const skin of SNAKE_SKINS) {
      expect(skin.palette.length).toBeGreaterThanOrEqual(3);
      expect(skin.pattern.length).toBeGreaterThan(0);
      expect(skin.pattern.every((index) => index >= 0 && index < skin.palette.length)).toBe(true);
      expect(isSnakeSkinId(skin.id)).toBe(true);
    }
  });

  it('falls back safely and repeats palette bands by travelled distance', () => {
    expect(getSnakeSkin('not-a-skin').id).toBe(DEFAULT_SNAKE_SKIN_ID);
    const skin = getSnakeSkin('neon-tide');
    expect(skinColorAtDistance(skin, 0)).toBe(skin.palette[skin.pattern[0]!]);
    expect(skinColorAtDistance(skin, skin.bandLength * skin.pattern.length)).toBe(
      skinColorAtDistance(skin, 0)
    );
  });
});
