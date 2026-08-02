import { DEFAULT_SNAKE_SKIN_ID } from '@jinshi-snake/shared';
import { describe, expect, it } from 'vitest';
import { validateLocalIdentity } from '../src/auth/LocalIdentity.js';

describe('local skin selection', () => {
  it('accepts catalogue IDs and replaces arbitrary values with the default', () => {
    expect(
      validateLocalIdentity({
        playerId: 'player_valid',
        displayName: 'Player',
        skinId: 'kenya'
      }).skinId
    ).toBe('kenya');
    expect(
      validateLocalIdentity({
        playerId: 'player_invalid',
        displayName: 'Player',
        skinId: 'https://example.com/uploaded-skin.png'
      }).skinId
    ).toBe(DEFAULT_SNAKE_SKIN_ID);
  });
});
