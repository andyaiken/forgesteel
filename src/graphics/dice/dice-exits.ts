// The ways the dice can go when they're taken away.
// This is apart from the scene so that the stage can choose one without loading three.js
export const DICE_EXITS = [ 'fade', 'shrink', 'shatter', 'crack', 'smoke', 'melt', 'teleport', 'portal', 'mist' ] as const;
export type DiceExit = typeof DICE_EXITS[number];
