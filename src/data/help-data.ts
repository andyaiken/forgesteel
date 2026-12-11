import { HelpSection, HelpTopic } from '@/models/help';
import { FeatureFlags } from '@/utils/feature-flags';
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
	private static isVisible = (topic: HelpTopic) => {
		return (topic.featureFlag === undefined) || FeatureFlags.hasFlag(topic.featureFlag);
	};

	/**
	 * @param includeHidden include topics for features the user doesn't have switched on
	 */
	static getSections = (includeHidden = false): HelpSection[] => {
		const sections = [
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

		if (includeHidden) {
			return sections;
		}

		return sections.map(s => ({ ...s, topics: s.topics.filter(HelpData.isVisible) }));
	};

	static getTopics = (includeHidden = false) => {
		return HelpData.getSections(includeHidden).flatMap(s => s.topics);
	};

	static getTopic = (id: string | undefined) => {
		return HelpData.getTopics().find(t => t.id === id) ?? null;
	};
}
