/** Design tokens shared by the 2D UI (as CSS variables) and the 3D materials. */
export const colors = {
  strawberry: '#f78fb0',
  strawberryDeep: '#e0557f',
  blush: '#ffdbe5',
  buttercream: '#fff3d6',
  cream: '#fffaf0',
  butter: '#ffd87f',
  mint: '#9fe0c4',
  mintDeep: '#3fa383',
  lavender: '#cdb9f2',
  lavenderDeep: '#8d70cf',
  sky: '#b5e0f5',
  peach: '#ffc3a0',
  cocoa: '#5c3a2e',
  cocoaSoft: '#8a6353',
  caramel: '#d98a3d',
  chocolate: '#4e2a1e',
  gold: '#f7c64b',
  cherry: '#d81e3f',
  leaf: '#6cb35a',
} as const;

export type ColorToken = keyof typeof colors;

/** Player flag colors. Player 1 starts pink, player 2 starts mint. */
// Shared cake links store places in this list and the next, so only add to the end. See cakeLink.ts.
export const playerColors = {
  pink: '#ff86ad',
  mint: '#74d8b1',
  lavender: '#b79af0',
  butter: '#ffc94f',
  sky: '#7cc8ee',
  peach: '#ffa577',
} as const;

export type PlayerColor = keyof typeof playerColors;

export const frostingColors = {
  strawberry: '#ffb3c9',
  buttercream: '#fff0cf',
  mint: '#b5ead3',
  lavender: '#d9c9f8',
  sky: '#c0e6f8',
  peach: '#ffd0b3',
  snow: '#fffaf5',
  cocoa: '#a8755c',
} as const;

export type FrostingColor = keyof typeof frostingColors;

export const spongeColors = {
  vanilla: '#f6d58c',
  chocolate: '#6b3d2a',
  strawberry: '#f59bb0',
  matcha: '#a9c46c',
  redVelvet: '#b3273a',
  funfetti: '#fbe6a8',
} as const;

export const dripColors = {
  chocolate: '#4a2418',
  caramel: '#c4822f',
  strawberry: '#ec4f7c',
} as const;

export const sprinkleColors = ['#ff86ad', '#74d8b1', '#b79af0', '#ffc94f', '#7cc8ee', '#fffaf0'] as const;
export const macaronColors = ['#f9a8c0', '#a5e0c6', '#cdb9f2', '#ffd98a', '#f2b48f'] as const;
