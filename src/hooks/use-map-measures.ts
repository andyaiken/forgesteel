import { SharedMapMeasure } from '@/models/map-measure';
import { useState } from 'react';

/**
 * What other people are measuring on the shared map right now: the latest from each of them, until they stop.
 */
export const useMapMeasures = () => {
	const [ measures, setMeasures ] = useState<SharedMapMeasure[]>([]);

	const setMeasure = (senderID: string, measure: SharedMapMeasure | null) => {
		setMeasures(list => {
			const others = list.filter(m => m.senderID !== senderID);
			return measure ? [ ...others, measure ] : others;
		});
	};

	return { measures, setMeasure };
};
