import { HeroEditTab } from '@/models/hero';
import { SourcebookElementKind } from '@/models/sourcebook';
import { useNavigate } from 'react-router';

// Where an editor that was opened from another editor goes back to when it's done with, and what to pick out there
export interface EditorReturn {
	path: string;
	plotPointID?: string;
	// The element that was being edited, so the plot point's content can be shown where it's attached
	elementID?: string;
}

// What's passed along with a move to a library editor
export interface LibraryEditState {
	// Set when the editor was opened from another, to go back to
	returnTo?: EditorReturn;
	// The plot point to pick out, when it's an adventure editor that's being gone back to
	plotPointID?: string;
	// The element that was being edited from that plot point
	elementID?: string;
}

// What's passed along with a move to the library list
export interface LibraryListState {
	// Set when coming back from the element's editor, so the element can be made to stand out
	returned?: boolean;
}

export const useNavigation = () => {
	const navigate = useNavigate();

	return {
		goToWelcome: () => {
			return navigate('/');
		},
		goToHeroList: (folder?: string) => {
			if (folder) {
				return navigate(`/hero/${encodeURIComponent(folder)}`);
			}
			return navigate('/hero');
		},
		goToHeroView: (heroID: string) => {
			return navigate(`/hero/view/${heroID}`);
		},
		goToHeroEdit: (heroID: string, page: HeroEditTab) => {
			return navigate(`/hero/edit/${heroID}/${page}`);
		},
		goToLibrary: (kind: SourcebookElementKind, elementID?: string, returned?: boolean) => {
			if (elementID) {
				const state: LibraryListState | undefined = returned ? { returned: true } : undefined;
				return navigate(`/library/${kind}/${elementID}`, { state: state });
			}
			return navigate(`/library/${kind}`);
		},
		goToLibraryEdit: (kind: SourcebookElementKind, sourcebookID: string, elementID: string, subElementID?: string, state?: LibraryEditState) => {
			const path = subElementID ? `/library/edit/${kind}/${sourcebookID}/${elementID}/${subElementID}` : `/library/edit/${kind}/${sourcebookID}/${elementID}`;
			return navigate(path, { state: state });
		},
		goToEditorReturn: (returnTo: EditorReturn) => {
			const state: LibraryEditState = { plotPointID: returnTo.plotPointID, elementID: returnTo.elementID };
			return navigate(returnTo.path, { state: state });
		},
		goToLibraryPrint: (kind: SourcebookElementKind, sourcebookID: string, elementID: string) => {
			return navigate(`/library/print/${kind}/${sourcebookID}/${elementID}`);
		},
		goToSession: () => {
			return navigate('/session/director');
		},
		goToJoin: (code?: string) => {
			return navigate(code ? `/session/join/${code}` : '/session/join');
		},
		goToSecondScreen: () => {
			return navigate('/session/second-screen');
		},
		goToTransfer: () => {
			return navigate('/transfer');
		},
		goToBackup: () => {
			return navigate('/backup');
		},
		goToClocktower: () => {
			return navigate('/clocktower');
		},
		goToHelp: (topicID?: string) => {
			if (topicID) {
				return navigate(`/help/${topicID}`);
			}
			return navigate('/help');
		}
	};
};
