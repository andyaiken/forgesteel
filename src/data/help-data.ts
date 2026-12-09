import { HelpSection } from '@/models/help';
import { buildingSection } from '@/data/help/building';
import { gameSection } from '@/data/help/game';
import { gettingStartedSection } from '@/data/help/getting-started';
import { heroesSection } from '@/data/help/heroes';
import { homebrewSection } from '@/data/help/homebrew';
import { librarySection } from '@/data/help/library';
import { prepSection } from '@/data/help/prep';
import { toolsSection } from '@/data/help/tools';
import { troubleshootingSection } from '@/data/help/troubleshooting';

// The topics for each section of the help live in src/data/help.
// Every image there is captured from the running app by `npm run screenshots`;
// the shot for a topic has the same name as the topic, and is declared in
// scripts/screenshots/manifest.mjs

export class HelpData {
	static getSections = (): HelpSection[] => {
		return [
			gettingStartedSection,
			buildingSection,
			heroesSection,
			librarySection,
			homebrewSection,
			prepSection,
			gameSection,
			toolsSection,
			troubleshootingSection
		];
	};

	static getTopics = () => {
		return HelpData.getSections().flatMap(s => s.topics);
	};

	static getTopic = (id: string | undefined) => {
		return HelpData.getTopics().find(t => t.id === id) ?? null;
	};
}
