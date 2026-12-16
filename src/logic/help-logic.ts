// Kept apart from HelpData, so the footer can work out which topic to open without pulling
// every help topic (and screenshot) into the main bundle
export class HelpLogic {
	// The topic the footer's Help button opens, for the screen at this route
	static getTopicIDForPath = (path: string) => {
		const [ section, first, second, third ] = path.split('/').filter(part => !!part);

		switch (section) {
			case 'hero':
				switch (first) {
					case 'view':
						return 'hero-sheet';
					case 'edit':
						// /hero/edit/:heroID/:page
						switch (third) {
							case 'start':
								return 'hero-sourcebooks';
							case 'details':
								return 'hero-details';
						}
						return 'hero-builder';
				}
				return 'hero-list';
			case 'library':
				if (first === 'edit') {
					switch (second) {
						case 'encounter':
							return 'encounter-builder';
						case 'monster-group':
							return 'monster-builder';
						case 'kit':
							return 'kit-tuning';
						case 'extension':
							return 'extensions';
					}
					return 'homebrew-editor';
				}
				switch (first) {
					case 'adventure':
						return 'adventures';
					case 'encounter':
						return 'encounters';
					case 'extension':
						return 'extensions';
					case 'monster-group':
						return 'monsters';
					case 'montage':
						return 'montages';
					case 'negotiation':
						return 'negotiations';
					case 'tactical-map':
						return 'maps';
					case 'region-map':
						return 'region-maps';
				}
				return 'library';
			case 'session':
				switch (first) {
					case 'second-screen':
						return 'second-screen';
					case 'join':
						return 'connected-joining';
				}
				return 'session';
			case 'clocktower':
				return 'clocktower';
			case 'help':
				return first;
		}

		return 'welcome';
	};
};
