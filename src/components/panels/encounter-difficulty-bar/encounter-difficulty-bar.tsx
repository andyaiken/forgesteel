import { Button, Select, Tooltip } from 'antd';
import { Encounter, EncounterParty } from '@/models/encounter';
import { useHeroes, useOptions } from '@/contexts/data-context';
import { Collections } from '@/utils/collections';
import { CountingNumber } from '@/components/controls/counting-number/counting-number';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { EncounterDifficultyLogic } from '@/logic/encounter-difficulty-logic';
import { EncounterLogic } from '@/logic/encounter-logic';
import { EncounterObjectiveLogic } from '@/logic/encounter-objective-logic';
import { HeroLogic } from '@/logic/hero-logic';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { OptionsLogic } from '@/logic/options-logic';
import { Sourcebook } from '@/models/sourcebook';
import { useChangeCount } from '@/hooks/use-change-count';
import { useState } from 'react';

import './encounter-difficulty-bar.scss';

interface Props {
	encounter: Encounter;
	sourcebooks: Sourcebook[];
	// Leave out for a read-only bar: the party can't be changed and the builder guidance is hidden
	onPartyChange?: (party: EncounterParty | null) => void;
	onRescale?: (from: RescaleParty, to: RescaleParty, difficulty: EncounterDifficulty) => void;
}

interface RescaleParty {
	count: number;
	level: number;
	victories: number;
}

export const getDifficultyClass = (difficulty: EncounterDifficulty) => {
	switch (difficulty) {
		case EncounterDifficulty.Empty:
			return 'empty';
		case EncounterDifficulty.Trivial:
			return 'trivial';
		case EncounterDifficulty.Easy:
			return 'easy';
		case EncounterDifficulty.Standard:
			return 'standard';
		case EncounterDifficulty.Hard:
			return 'hard';
	}
	return 'extreme';
};

export const EncounterDifficultyBar = (props: Props) => {
	const settings = useOptions();
	const heroes = useHeroes();
	const [ editingParty, setEditingParty ] = useState<boolean>(false);
	// The party and difficulty as they were when the user started changing the party, so the monsters can be rescaled to match
	const [ partyBefore, setPartyBefore ] = useState<(RescaleParty & { difficulty: EncounterDifficulty }) | null>(null);

	const options = OptionsLogic.forEncounter(settings, props.encounter);
	const heroCount = OptionsLogic.getHeroCount(options, heroes);
	const heroLevel = OptionsLogic.getHeroLevel(options, heroes);
	const heroVictories = OptionsLogic.getHeroVictories(options, heroes);
	const assessment = EncounterDifficultyLogic.assess(props.encounter, props.sourcebooks, { count: heroCount, level: heroLevel, victories: heroVictories });
	const budgets = assessment.budgets;
	const strength = assessment.strength;
	const difficulty = assessment.difficulty;
	const victories = assessment.victories;
	// How many times the difficulty has changed while this bar has been showing, so that a change can be marked but the first showing isn't
	const changes = useChangeCount(difficulty);
	const changed = changes > 0 ? ' changed' : '';
	const objective = props.encounter.objective ? EncounterObjectiveLogic.getObjective(props.encounter.objective.objectiveID) : null;
	// What a band is called once the objective's steps are applied
	const adjusted = (value: EncounterDifficulty) => EncounterObjectiveLogic.shiftDifficulty(value, assessment.steps);
	const monsterCount = EncounterLogic.getMonsterCount(props.encounter, props.sourcebooks);
	const heroValue = EncounterDifficultyLogic.getHeroValue(heroLevel);

	const bands = [
		{ key: 'trivial', label: adjusted(EncounterDifficulty.Trivial), from: 0, to: budgets.maxTrivial + 1 },
		{ key: 'easy', label: adjusted(EncounterDifficulty.Easy), from: budgets.maxTrivial + 1, to: budgets.maxEasy + 1 },
		{ key: 'standard', label: adjusted(EncounterDifficulty.Standard), from: budgets.maxEasy + 1, to: budgets.maxStandard + 1 },
		{ key: 'hard', label: adjusted(EncounterDifficulty.Hard), from: budgets.maxStandard + 1, to: budgets.maxHard + 1 },
		{ key: 'extreme', label: adjusted(EncounterDifficulty.Extreme), from: budgets.maxHard + 1, to: Math.max(Math.round((budgets.maxHard + 1) * 1.3), strength + 1) }
	];
	const max = bands[bands.length - 1].to;
	const pct = (value: number) => `${Math.min(100, (value / max) * 100)}%`;

	const current = bands.find(b => (strength >= b.from) && (strength < b.to));
	// With an objective that shifts difficulty, several bands can share a name; point at the next one that's different
	const next = current ? bands.slice(bands.indexOf(current) + 1).find(b => b.label !== current.label) : undefined;
	const standard = bands.find(b => b.label === EncounterDifficulty.Standard);
	const hint = strength === 0 ?
		(standard ? `Spend about ${standard.from}–${standard.to - 1} EV for a standard fight` : 'Add some monsters')
		: next ?
			`${next.from - strength} EV more makes it ${next.label}`
			: 'Beyond the Extreme budget';

	const party: EncounterParty = props.encounter.party || { count: heroCount, level: heroLevel, victories: heroVictories };
	const setParty = (field: 'count' | 'level' | 'victories', value: number) => {
		props.onPartyChange?.({ ...party, heroFolder: undefined, [field]: value });
	};
	const setFolder = (folder: string) => {
		props.onPartyChange?.(folder ? { ...party, heroFolder: folder } : { count: heroCount, level: heroLevel, victories: heroVictories });
	};

	const startEditing = () => {
		setPartyBefore({ count: heroCount, level: heroLevel, victories: heroVictories, difficulty: difficulty });
		setEditingParty(true);
	};

	const partyChanged = !!partyBefore && ((partyBefore.count !== heroCount) || (partyBefore.level !== heroLevel) || (partyBefore.victories !== heroVictories));
	const canRescale = !!props.onRescale && partyChanged && (strength > 0)
		&& [ EncounterDifficulty.Trivial, EncounterDifficulty.Easy, EncounterDifficulty.Standard, EncounterDifficulty.Hard, EncounterDifficulty.Extreme ].includes(partyBefore!.difficulty);
	const rescale = () => {
		if (props.onRescale && partyBefore) {
			props.onRescale(partyBefore, { count: heroCount, level: heroLevel, victories: heroVictories }, partyBefore.difficulty);
			setPartyBefore({ ...partyBefore, count: heroCount, level: heroLevel, victories: heroVictories });
		}
	};

	const folders = Collections.distinct(heroes.filter(h => h.isActive).map(h => h.folder), f => f).filter(f => !!f).sort();
	// When the party is a folder of real heroes, show who is in it, not just the numbers
	const partyHeroes = options.heroParty ? HeroLogic.getPartyHeroes(heroes, options.heroParty) : [];
	const getPartySource = () => {
		if (props.encounter.party) {
			return props.encounter.party.heroFolder ? ` (${props.encounter.party.heroFolder})` : ' (this encounter)';
		}
		return options.heroParty ? ` (${options.heroParty}, from Settings)` : ' (from Settings)';
	};

	return (
		<div className='encounter-difficulty-bar'>
			<div className='difficulty-summary'>
				<div key={changes} className={`difficulty-name ${getDifficultyClass(difficulty)}${changed}`}>
					{
						difficulty === EncounterDifficulty.Empty ?
							'No monsters yet'
							: difficulty !== assessment.baseDifficulty ?
								<Tooltip
									title={(
										<>
											<div>{assessment.baseDifficulty} for its EV; {objective ? objective.name : 'the objective'} makes it {difficulty}:</div>
											{assessment.adjustment.steps.map((step, n) => <div key={n}>{step.steps < 0 ? '↓' : '↑'} {step.reason}</div>)}
										</>
									)}
								>
									<span className='difficulty-base'>{assessment.baseDifficulty} →</span> {difficulty}
								</Tooltip>
								: difficulty
					}
				</div>
				<div className='difficulty-stats'>
					<div className='stat'><span className='stat-value'><CountingNumber value={strength} /></span><span className='stat-label'>EV</span></div>
					<div className='stat'><span className='stat-value'><CountingNumber value={monsterCount} /></span><span className='stat-label'>monsters</span></div>
					<Tooltip title='Victories the heroes earn by winning this encounter'>
						<div className='stat'><span className='stat-value'><CountingNumber value={victories} format={value => `+${value}`} /></span><span className='stat-label'>{victories === 1 ? 'victory' : 'victories'}</span></div>
					</Tooltip>
				</div>
			</div>
			<div className='difficulty-track'>
				{
					bands.map(b => (
						<Tooltip key={b.key} title={`${b.label}: ${b.from}${b.key === 'extreme' ? '+' : `–${b.to - 1}`} EV`}>
							<div
								className={`band ${b.key} ${current === b ? 'current' : ''}`}
								style={{ left: pct(b.from), width: `calc(${pct(b.to)} - ${pct(b.from)})` }}
							/>
						</Tooltip>
					))
				}
				{strength > 0 ? <div className='marker' style={{ left: pct(strength) }} /> : null}
			</div>
			<div className='difficulty-ticks'>
				{
					bands.slice(1).map(b => (
						<div key={b.key} className='tick' style={{ left: pct(b.from) }}>{b.from}</div>
					))
				}
			</div>
			<div key={changes} className={`difficulty-hint${changed}`}>{hint}</div>
			<div className='difficulty-party'>
				{
					editingParty ?
						<div className='party-editor'>
							{
								folders.length > 0 ?
									<Select
										className='party-folder'
										options={[ { value: '', label: 'A party I describe' }, ...folders.map(f => ({ value: f, label: `The heroes in ${f}` })) ]}
										value={props.encounter.party?.heroFolder || ''}
										onChange={setFolder}
									/>
									: null
							}
							{
								props.encounter.party?.heroFolder ?
									null
									:
									<>
										<NumberSpin label='Heroes' value={party.count} min={1} onChange={value => setParty('count', value)} />
										<NumberSpin label='Level' value={party.level} min={1} max={10} onChange={value => setParty('level', value)} />
										<NumberSpin label='Victories' value={party.victories} min={0} onChange={value => setParty('victories', value)} />
									</>
							}
							{
								canRescale ?
									<div className='party-rescale'>
										<div className='ds-text'>
											{
												difficulty === partyBefore!.difficulty ?
													`Still ${difficulty}, but the monsters were picked for level ${partyBefore!.level} heroes.`
													: `This was ${partyBefore!.difficulty} for the old party; it's now ${difficulty}.`
											}
										</div>
										<Button size='small' type='primary' onClick={rescale}>Rescale monsters to keep it {partyBefore!.difficulty}</Button>
									</div>
									: null
							}
							<div className='party-buttons'>
								{props.encounter.party ? <Button size='small' type='text' onClick={() => { props.onPartyChange?.(null); setEditingParty(false); }}>Use Settings</Button> : null}
								<Button size='small' onClick={() => setEditingParty(false)}>Done</Button>
							</div>
						</div>
						:
						<div className='party-line'>
							<span>
								{heroCount} {heroCount === 1 ? 'hero' : 'heroes'} · level {heroLevel} · {heroVictories} {heroVictories === 1 ? 'victory' : 'victories'} so far
								<span className='party-source'>{getPartySource()}</span>
							</span>
							{props.onPartyChange ? <Button size='small' type='link' onClick={startEditing}>Change</Button> : null}
						</div>
				}
				{
					!editingParty && (partyHeroes.length > 0) ?
						<div className='party-heroes'>
							{
								partyHeroes.map(h => (
									<Tooltip key={h.id} title={`${HeroLogic.getStamina(h)} stamina, ${HeroLogic.getRecoveries(h)} recoveries${HeroLogic.getRetainers(h).length > 0 ? ', with a retainer (counts as an extra hero)' : ''}`}>
										<span className='party-hero'>
											{h.name || 'Unnamed hero'} <span className='party-hero-detail'>L{h.class ? h.class.level : 1} · {HeroLogic.getStamina(h)} sta{HeroLogic.getRetainers(h).length > 0 ? ' · +retainer' : ''}</span>
										</span>
									</Tooltip>
								))
							}
						</div>
						: null
				}
				{
					!editingParty && (partyHeroes.length > 1) && (Math.max(...partyHeroes.map(h => h.class ? h.class.level : 1)) !== Math.min(...partyHeroes.map(h => h.class ? h.class.level : 1))) ?
						<div className='party-note'>The heroes are at different levels; difficulty uses their average (level {heroLevel}).</div>
						: null
				}
				{props.onPartyChange ? <div className='group-guidance'>Aim for {heroValue}–{heroValue * 2} EV per group</div> : null}
			</div>
		</div>
	);
};
