import { Alert, Button, Flex, Input, Space, Tag } from 'antd';
import { CheckOutlined, CloseOutlined, PlusOutlined, SyncOutlined } from '@ant-design/icons';
import { EndingCards, MontageEnding } from '@/components/panels/ending-cards/ending-cards';
import { Montage, MontageChallenge, MontageSection } from '@/models/montage';
import { useHeroes, useOptions } from '@/contexts/data-context';
import { CheckIcon } from '@/components/controls/check-icon/check-icon';
import { Collections } from '@/utils/collections';
import { CountingNumber } from '@/components/controls/counting-number/counting-number';
import { EncounterDifficulty } from '@/enums/encounter-difficulty';
import { Field } from '@/components/controls/field/field';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Markdown } from '@/components/controls/markdown/markdown';
import { MontageLogic } from '@/logic/montage-logic';
import { Pill } from '@/components/controls/pill/pill';
import { PipTracks } from '@/components/controls/pip-tracks/pip-tracks';
import { StatsRow } from '@/components/panels/stats-row/stats-row';
import { UndoButtons } from '@/components/controls/undo-buttons/undo-buttons';
import { Utils } from '@/utils/utils';
import { useChangeCount } from '@/hooks/use-change-count';
import { useState } from 'react';
import { useUndoHistory } from '@/hooks/use-undo-history';

import './montage-run-panel.scss';

interface Props {
	montage: Montage;
	onChange: (montage: Montage) => void;
}

export const MontageRunPanel = (props: Props) => {
	const history = useUndoHistory<Montage>(Utils.copy(props.montage), props.onChange);
	const montage = history.value;
	const updateMontage = (value: Montage) => {
		history.set(value);
		props.onChange(value);
	};
	const options = useOptions();
	const heroes = useHeroes();
	const [ skillText, setSkillText ] = useState('');

	const successes = MontageLogic.getSuccesses(montage);
	const failures = MontageLogic.getFailures(montage);
	const successLimit = MontageLogic.getSuccessLimit(montage, heroes, options);
	const failureLimit = MontageLogic.getFailureLimit(montage, heroes, options);
	const outcome = MontageLogic.getOutcome(montage, heroes, options);
	const victories = MontageLogic.getVictories(montage, outcome);
	const ended = outcome !== 'In Progress';
	// Whether the test has ended while this has been open, as opposed to having been opened already over
	const endedChanges = useChangeCount(ended);
	const endedSinceOpening = ended && (endedChanges > 0);
	const roundLimit = MontageLogic.getRoundLimit(montage);
	const roundsCompleted = montage.roundsCompleted ?? 0;
	const skillsUsed = montage.skillsUsed ?? [];
	const duplicateSkill = skillsUsed.some(s => s.trim().toLowerCase() === skillText.trim().toLowerCase());

	const change = (mutate: (copy: Montage) => void) => {
		const copy = Utils.copy(montage);
		mutate(copy);
		updateMontage(copy);
	};

	const addSkill = () => {
		const text = skillText.trim();
		if (text) {
			change(m => {
				m.skillsUsed = [ ...(m.skillsUsed ?? []), text ];
			});
			setSkillText('');
		}
	};

	const getChallenge = (challenge: MontageChallenge, sectionIndex: number, challengeIndex: number) => {
		const addSuccess = () => {
			const copy = Utils.copy(montage);
			const section = copy.sections[sectionIndex];
			const challenge = section.challenges[challengeIndex];

			challenge.successes += 1;

			updateMontage(copy);
		};

		const addFailure = () => {
			const copy = Utils.copy(montage);
			const section = copy.sections[sectionIndex];
			const challenge = section.challenges[challengeIndex];

			challenge.failures += 1;

			updateMontage(copy);
		};

		const reset = () => {
			const copy = Utils.copy(montage);
			const section = copy.sections[sectionIndex];
			const challenge = section.challenges[challengeIndex];

			challenge.successes = 0;
			challenge.failures = 0;

			updateMontage(copy);
		};

		const getIcons = () => {
			const icons = [];

			for (let n = 0; n < challenge.successes; ++n) {
				icons.push(<CheckIcon key={`success-${n}`} state='success' />);
			}

			for (let n = 0; n < challenge.failures; ++n) {
				icons.push(<CheckIcon key={`failure-${n}`} state='failure' />);
			}

			while (icons.length < challenge.uses) {
				icons.push(<CheckIcon key={`pending-${icons.length}`} />);
			}

			return icons;
		};

		const used = (challenge.successes + challenge.failures) >= challenge.uses;

		return (
			<div key={challenge.id} className='montage-challenge'>
				<Flex align='center' justify='space-between' gap={10}>
					<div className='status'>
						{getIcons()}
					</div>
					<Flex orientation='vertical' style={{ flex: '1 1 0' }}>
						<Field
							style={{ flex: '1 1 0', opacity: (challenge.successes + challenge.failures) >= challenge.uses ? 0.3 : 1 }}
							label={challenge.name}
							labelTag={challenge.uses > 1 ? <Pill>x{challenge.uses}</Pill> : null}
							value={
								<Markdown text={challenge.description} useSpan={true} />
							}
						/>
						<ul>
							{challenge.characteristics.length > 0 ? <li><Field label='Characteristics' value={challenge.characteristics.join(', ')} /></li> : null}
							{challenge.skills.length > 0 ? <li><Field label='Skills' value={challenge.skills} /></li> : null}
							{challenge.abilities.length > 0 ? <li><Field label='Abilities' value={challenge.abilities} /></li> : null}
						</ul>
					</Flex>
					<Flex gap={3}>
						<Button title='Add a success' icon={<CheckOutlined />} disabled={ended || used} onClick={addSuccess} />
						<Button title='Add a failure' icon={<CloseOutlined />} disabled={ended || used} onClick={addFailure} />
						<Button title='Reset' icon={<SyncOutlined />} onClick={reset} />
					</Flex>
				</Flex>
			</div>
		);
	};

	const getSection = (section: MontageSection, index: number) => {
		const successes = Collections.sum(section.challenges, c => c.successes);
		const failures = Collections.sum(section.challenges, c => c.failures);

		return (
			<div key={section.id} className='montage-section'>
				<HeaderText>{section.name}</HeaderText>
				<Markdown text={section.description} />
				{montage.sections.length > 1 && (
					<StatsRow>
						<Field
							orientation='vertical'
							label='Successes'
							value={(
								<Space>
									{successes}
									<CheckIcon state='success' />
								</Space>
							)}
						/>
						<Field
							orientation='vertical'
							label='Failures'
							value={(
								<Space>
									{failures}
									<CheckIcon state='failure' />
								</Space>
							)}
						/>
					</StatsRow>
				)}
				<HeaderText>{section.name || 'Montage'} Challenges</HeaderText>
				{section.challenges.map((c, n) => getChallenge(c, index, n))}
				{(section.twists.length > 0) || (section.twistInfo !== '') ? <HeaderText>Optional Twists</HeaderText> : null}
				<Markdown text={section.twistInfo} />
				{
					section.twists.map(t => (
						<Field
							key={t.id}
							label={t.name}
							value={
								<Markdown text={t.description} useSpan={true} />
							}
						/>
					))
				}
			</div>
		);
	};

	return (
		<div className='montage-run-panel' id={montage.id}>
			<HeaderText level={1} extra={<UndoButtons history={history} />}>{montage.name || 'Unnamed Montage'}</HeaderText>
			<Markdown text={montage.description} />
			<StatsRow>
				<Field
					orientation='vertical'
					label='Difficulty'
					value={montage.difficulty === EncounterDifficulty.Standard ? 'Moderate' : montage.difficulty}
				/>
				<Field
					orientation='vertical'
					label='Outcome'
					value={outcome}
				/>
				<Field
					orientation='vertical'
					label='Round'
					value={<><CountingNumber value={Math.min(roundsCompleted + 1, roundLimit)} /> / <CountingNumber value={roundLimit} /></>}
				/>
				<Field
					orientation='vertical'
					label='Victories'
					value={ended ? <CountingNumber value={victories} /> : '-'}
				/>
			</StatsRow>
			<PipTracks successLimit={successLimit} failureLimit={failureLimit} successes={successes} failures={failures} />
			{ended ? <Alert className={endedSinceOpening ? 'montage-ended just-ended' : 'montage-ended'} type={victories > 0 ? 'success' : 'error'} showIcon={true} title={`Montage ended: ${outcome}${victories > 0 ? ` (${victories} ${victories === 1 ? 'Victory' : 'Victories'})` : ''}`} /> : null}
			<Flex gap={5} wrap='wrap'>
				<Button disabled={ended} onClick={() => change(m => { m.roundsCompleted = (m.roundsCompleted ?? 0) + 1; })}>End Round</Button>
				<Button disabled={roundLimit <= 1 || roundLimit <= roundsCompleted} onClick={() => change(m => { m.roundLimit = roundLimit - 1; })}>Fewer Rounds</Button>
				<Button onClick={() => change(m => { m.roundLimit = roundLimit + 1; })}>More Rounds</Button>
				<Button disabled={ended} icon={<CheckOutlined />} onClick={() => change(m => { m.bonusSuccesses = (m.bonusSuccesses ?? 0) + 1; })}>Automatic Success</Button>
				<Button disabled={ended} icon={<CloseOutlined />} onClick={() => change(m => { m.bonusFailures = (m.bonusFailures ?? 0) + 1; })}>Automatic Failure</Button>
				<Button
					disabled={(montage.bonusSuccesses ?? 0) + (montage.bonusFailures ?? 0) === 0}
					onClick={() => change(m => { m.bonusSuccesses = 0; m.bonusFailures = 0; })}
				>
					Clear Automatic ({montage.bonusSuccesses ?? 0} / {montage.bonusFailures ?? 0})
				</Button>
			</Flex>
			<HeaderText>Skills Used</HeaderText>
			<div className='ds-text dimmed-text'>A hero can't use the same skill more than once (e.g. “Urdoncara: Nature”).</div>
			<Flex gap={5} wrap='wrap' align='center'>
				{skillsUsed.map((s, n) => <Tag key={n} closable={true} onClose={() => change(m => { m.skillsUsed = (m.skillsUsed ?? []).filter((_, i) => i !== n); })}>{s}</Tag>)}
				<Space.Compact>
					<Input
						placeholder='Hero: skill'
						status={duplicateSkill ? 'warning' : undefined}
						value={skillText}
						onChange={e => setSkillText(e.target.value)}
						onPressEnter={addSkill}
					/>
					<Button icon={<PlusOutlined />} disabled={skillText.trim() === ''} onClick={addSkill} />
				</Space.Compact>
				{duplicateSkill ? <span className='ds-text dimmed-text'>Already used</span> : null}
			</Flex>
			<HeaderText>Setting the Scene</HeaderText>
			<Markdown text={montage.scene} />
			{montage.sections.map(getSection)}
			<div>
				<HeaderText>Montage Test Outcomes</HeaderText>
				<EndingCards montage={montage} ending={ended ? outcome as MontageEnding : null} />
			</div>
		</div>
	);
};
