export interface SnakeSkinDefinition {
  id: string;
  name: string;
  palette: readonly number[];
  pattern: readonly number[];
  bandLength: number;
  headColor: number;
  glowColor: number;
}

/** Original Jinshi presets. No remote or user-uploaded artwork is accepted. */
export const SNAKE_SKINS = [
  {
    id: 'neon-tide',
    name: 'Neon Tide',
    palette: [0x13d9ff, 0x2864ff, 0xa855f7],
    pattern: [0, 0, 1, 1, 2, 2],
    bandLength: 11,
    headColor: 0x13d9ff,
    glowColor: 0x38bdf8
  },
  {
    id: 'ember-coil',
    name: 'Ember Coil',
    palette: [0xff3d4f, 0xff7a18, 0xffd447, 0x3a1820],
    pattern: [0, 0, 1, 1, 2, 1, 3],
    bandLength: 10,
    headColor: 0xff5a36,
    glowColor: 0xff7a18
  },
  {
    id: 'toxic-circuit',
    name: 'Toxic Circuit',
    palette: [0xa8ff32, 0x151827, 0xa855f7],
    pattern: [0, 0, 1, 2, 1],
    bandLength: 12,
    headColor: 0xa8ff32,
    glowColor: 0x86ff38
  },
  {
    id: 'sakura',
    name: 'Sakura',
    palette: [0xff5ca8, 0xffb7d9, 0xfff5fb],
    pattern: [0, 1, 1, 2, 1],
    bandLength: 12,
    headColor: 0xff7fba,
    glowColor: 0xff8fc7
  },
  {
    id: 'arctic',
    name: 'Arctic',
    palette: [0xf4fbff, 0x71e5ff, 0x1746a2],
    pattern: [0, 0, 1, 1, 2, 1],
    bandLength: 11,
    headColor: 0xe8fbff,
    glowColor: 0x71e5ff
  },
  {
    id: 'jinshi',
    name: 'Jinshi',
    palette: [0x62e6ff, 0xff5ca8, 0xab7cff, 0xf4f7ff],
    pattern: [0, 0, 1, 2, 2, 3, 1],
    bandLength: 10,
    headColor: 0x62e6ff,
    glowColor: 0xab7cff
  },
  {
    id: 'kenya',
    name: 'Kenya',
    palette: [0x161a20, 0xd92736, 0xf4f4f0, 0x16834a],
    pattern: [0, 0, 1, 2, 3, 3, 2, 1],
    bandLength: 10,
    headColor: 0x16834a,
    glowColor: 0xd92736
  },
  {
    id: 'solar',
    name: 'Solar',
    palette: [0xffe45c, 0xff922e, 0x43136b],
    pattern: [0, 0, 1, 1, 2, 1],
    bandLength: 12,
    headColor: 0xffca3a,
    glowColor: 0xff922e
  },
  {
    id: 'glitch',
    name: 'Glitch',
    palette: [0x00eaff, 0xff3aac, 0x171827],
    pattern: [0, 2, 1, 1, 2, 0, 2],
    bandLength: 8,
    headColor: 0x00eaff,
    glowColor: 0xff3aac
  },
  {
    id: 'void',
    name: 'Void',
    palette: [0x131522, 0x6f3cff, 0x183c9e],
    pattern: [0, 0, 1, 2, 1, 0],
    bandLength: 13,
    headColor: 0x6f3cff,
    glowColor: 0x7557ff
  },
  {
    id: 'candy',
    name: 'Candy',
    palette: [0xff67b6, 0x55e8ff, 0xffdf5d],
    pattern: [0, 0, 1, 1, 2, 2],
    bandLength: 10,
    headColor: 0xff67b6,
    glowColor: 0x55e8ff
  },
  {
    id: 'chrome',
    name: 'Chrome',
    palette: [0xaeb8c8, 0xf8fbff, 0x3f87ff, 0x536070],
    pattern: [0, 1, 1, 2, 0, 3],
    bandLength: 11,
    headColor: 0xdce6f5,
    glowColor: 0x64a0ff
  }
] as const satisfies readonly SnakeSkinDefinition[];

export type SnakeSkinId = (typeof SNAKE_SKINS)[number]['id'];

export const DEFAULT_SNAKE_SKIN_ID: SnakeSkinId = 'neon-tide';

export function isSnakeSkinId(value: unknown): value is SnakeSkinId {
  return typeof value === 'string' && SNAKE_SKINS.some((skin) => skin.id === value);
}

export function getSnakeSkin(value: string | undefined): SnakeSkinDefinition {
  return SNAKE_SKINS.find((skin) => skin.id === value) ?? SNAKE_SKINS[0];
}

export function skinColorAtDistance(skin: SnakeSkinDefinition, distance: number): number {
  const band = Math.floor(Math.max(0, distance) / Math.max(1, skin.bandLength));
  const patternIndex = skin.pattern[band % skin.pattern.length] ?? 0;
  return skin.palette[patternIndex % skin.palette.length] ?? skin.headColor;
}
