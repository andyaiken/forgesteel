import { useEffect, useRef, useState } from 'react';
import { MapPing } from '@/models/map-ping';

// How long a ping shows for
export const PING_DURATION = 3000;

/**
 * The pings showing right now: each one added is shown for a few seconds, then dropped.
 */
export const useMapPings = () => {
	const [ pings, setPings ] = useState<MapPing[]>([]);
	const timers = useRef<number[]>([]);

	useEffect(() => {
		const current = timers.current;
		return () => current.forEach(timer => window.clearTimeout(timer));
	}, []);

	const addPing = (ping: MapPing) => {
		setPings(list => [ ...list.filter(p => p.id !== ping.id), ping ]);
		timers.current.push(window.setTimeout(() => setPings(list => list.filter(p => p.id !== ping.id)), PING_DURATION));
	};

	return { pings, addPing };
};
