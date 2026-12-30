import { Options } from '@/models/options';

// The materials that have markings, which can be of a colour of their own.
// (It's by itself so that the menus can ask without loading three.js)
export const hasMarkings = (style: Options['diceStyle']) => [ 'stone', 'marble', 'glitter' ].includes(style);
