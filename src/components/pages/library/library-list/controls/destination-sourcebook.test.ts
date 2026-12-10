import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { getRememberedDestination, rememberDestination, resolveDestination } from '@/components/pages/library/library-list/controls/destination-sourcebook';
import { FactoryLogic } from '@/logic/factory-logic';
import { SourcebookType } from '@/enums/sourcebook-type';

let store: Record<string, string>;

beforeEach(() => {
	store = {};
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => store[key] ?? null,
		setItem: (key: string, value: string) => { store[key] = value; }
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('destination sourcebook', () => {
	const alpha = { ...FactoryLogic.createSourcebook(), id: 'alpha', name: 'Alpha' };
	const beta = { ...FactoryLogic.createSourcebook(), id: 'beta', name: 'Beta' };
	const official = { ...FactoryLogic.createSourcebook(), id: 'official', name: 'Official', type: SourcebookType.Official };
	const sourcebooks = [ beta, official, alpha ];

	test('remembers the last selected homebrew sourcebook', () => {
		rememberDestination(alpha.id);
		rememberDestination(beta.id);
		expect(resolveDestination(sourcebooks, getRememberedDestination())).toBe(beta.id);
	});

	test('uses the existing default when the remembered book is absent or not homebrew', () => {
		expect(resolveDestination(sourcebooks, null)).toBe(alpha.id);
		expect(resolveDestination(sourcebooks, 'deleted')).toBe(alpha.id);
		expect(resolveDestination(sourcebooks, official.id)).toBe(alpha.id);
		expect(resolveDestination([ official ], 'deleted')).toBe('');
	});

	test('keeps new sourcebook as a temporary choice without replacing the remembered book', () => {
		rememberDestination(beta.id);
		rememberDestination('');
		expect(resolveDestination(sourcebooks, '')).toBe('');
		expect(resolveDestination(sourcebooks, getRememberedDestination())).toBe(beta.id);
	});
});
