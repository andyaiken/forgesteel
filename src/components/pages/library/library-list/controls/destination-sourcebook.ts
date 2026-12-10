import { Collections } from '@/utils/collections';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookType } from '@/enums/sourcebook-type';

const STORAGE_KEY = 'forgesteel-destination-sourcebook';

export const getRememberedDestination = () => localStorage.getItem(STORAGE_KEY);

export const rememberDestination = (sourcebookID: string) => {
	if (sourcebookID) {
		localStorage.setItem(STORAGE_KEY, sourcebookID);
	}
};

export const resolveDestination = (sourcebooks: Sourcebook[], selectedID: string | null) => {
	const homebrew = sourcebooks.filter(sb => sb.type === SourcebookType.Homebrew);
	if (selectedID === '' || (selectedID !== null && homebrew.some(sb => sb.id === selectedID))) {
		return selectedID;
	}
	return Collections.sort(homebrew, sb => sb.name)[0]?.id ?? '';
};
