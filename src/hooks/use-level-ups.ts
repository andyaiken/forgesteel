import { Hero } from '@/models/hero';
import { useState } from 'react';

/**
 * How many times a hero has gone up a level since the component first appeared: 0 until they do.
 * Going down a level doesn't count, and nor does showing a different hero.
 */
export const useLevelUps = (hero: Hero) => {
	const level = hero.class ? hero.class.level : 0;

	// What was drawn last time. (A hero who has just chosen a class hasn't gone up a level)
	const [ seen, setSeen ] = useState({ id: hero.id, level: level, count: 0 });
	const rose = (seen.id === hero.id) && (seen.level > 0) && (level > seen.level);
	const count = rose ? seen.count + 1 : seen.count;
	if ((seen.id !== hero.id) || (seen.level !== level)) {
		setSeen({ id: hero.id, level: level, count: count });
	}

	// The new count straight away, so that it's there at the same moment as whatever else the level changed
	return count;
};
