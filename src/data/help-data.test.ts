import { describe, expect, test } from 'vitest';
import { HelpData } from '@/data/help-data';
import { HelpLogic } from '@/logic/help-logic';

const topics = HelpData.getTopics(true);
const topicIDs = topics.map(t => t.id);

describe('HelpData', () => {
	test('topic IDs are unique', () => {
		expect(new Set(topicIDs).size).toBe(topicIDs.length);
	});

	test.each(topics.map(t => [ t.id, t ] as const))('every link in %s goes to a topic that exists', (_id, topic) => {
		const links = [ ...topic.content.matchAll(/\(#\/help\/([^)]+)\)/g) ].map(m => m[1]);
		expect(links.filter(link => !topicIDs.includes(link))).toEqual([]);
	});
});

describe('HelpLogic.getTopicIDForPath', () => {
	test.each([
		[ '/', 'welcome' ],
		[ '/hero', 'hero-list' ],
		[ '/hero/Adventuring%20Party', 'hero-list' ],
		[ '/hero/view/abc', 'hero-sheet' ],
		[ '/hero/edit/abc/start', 'hero-sourcebooks' ],
		[ '/hero/edit/abc/class', 'hero-builder' ],
		[ '/hero/edit/abc/details', 'hero-details' ],
		[ '/library/ancestry', 'library' ],
		[ '/library/encounter/abc', 'encounters' ],
		[ '/library/monster-group', 'monsters' ],
		[ '/library/edit/encounter/sb/abc', 'encounter-builder' ],
		[ '/library/edit/monster-group/sb/abc/def', 'monster-builder' ],
		[ '/library/edit/ancestry/sb/abc', 'homebrew-editor' ],
		[ '/session/director', 'session' ],
		[ '/session/second-screen', 'second-screen' ],
		[ '/session/join/ABC123', 'connected-joining' ],
		[ '/clocktower', 'clocktower' ]
	])('%s opens %s', (path, expected) => {
		expect(HelpLogic.getTopicIDForPath(path)).toBe(expected);
	});

	test('every topic it opens exists', () => {
		const paths = [ '/', '/hero', '/hero/view/a', '/hero/edit/a/start', '/hero/edit/a/details', '/hero/edit/a/class', '/library/adventure', '/library/encounter', '/library/extension', '/library/monster-group', '/library/montage', '/library/negotiation', '/library/tactical-map', '/library/region-map', '/library/item', '/library/edit/encounter/a/b', '/library/edit/monster-group/a/b', '/library/edit/kit/a/b', '/library/edit/extension/a/b', '/library/edit/item/a/b', '/session/director', '/session/second-screen', '/clocktower' ];
		expect(paths.map(HelpLogic.getTopicIDForPath).filter(id => !topicIDs.includes(id))).toEqual([]);
	});
});
