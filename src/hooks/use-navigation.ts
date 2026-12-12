import { HeroEditTab } from '@/models/hero';
import { SourcebookElementKind } from '@/models/sourcebook';
import { useNavigate } from 'react-router';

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
		goToLibrary: (kind: SourcebookElementKind, elementID?: string) => {
			if (elementID) {
				return navigate(`/library/${kind}/${elementID}`);
			}
			return navigate(`/library/${kind}`);
		},
		goToLibraryEdit: (kind: SourcebookElementKind, sourcebookID: string, elementID: string, subElementID?: string) => {
			if (subElementID) {
				return navigate(`/library/edit/${kind}/${sourcebookID}/${elementID}/${subElementID}`);
			}
			return navigate(`/library/edit/${kind}/${sourcebookID}/${elementID}`);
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
