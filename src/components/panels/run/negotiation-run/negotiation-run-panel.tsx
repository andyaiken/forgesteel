import { Alert, Button, Checkbox, Divider, Flex, Space } from 'antd';
import { Negotiation, NegotiationLogEntry } from '@/models/negotiation';
import { NegotiationAction, NegotiationLogic } from '@/logic/negotiation-logic';
import { OutcomeLadder, getInterestColor } from '@/components/panels/outcome-ladder/outcome-ladder';
import { Expander } from '@/components/controls/expander/expander';
import { Field } from '@/components/controls/field/field';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Markdown } from '@/components/controls/markdown/markdown';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { ScaleColors } from '@/utils/scale-colors';
import { StatsRow } from '@/components/panels/stats-row/stats-row';
import { StepTrack } from '@/components/controls/step-track/step-track';
import { UndoButtons } from '@/components/controls/undo-buttons/undo-buttons';
import { Utils } from '@/utils/utils';
import { useState } from 'react';
import { useUndoHistory } from '@/hooks/use-undo-history';

import './negotiation-run-panel.scss';

interface Props {
	negotiation: Negotiation;
	onChange: (negotiation: Negotiation) => void;
}

export const NegotiationRunPanel = (props: Props) => {
	const history = useUndoHistory<Negotiation>(Utils.copy(props.negotiation), props.onChange);
	const negotiation = history.value;
	const updateNegotiation = (value: Negotiation) => {
		history.set(value);
		props.onChange(value);
	};

	const change = (mutate: (copy: Negotiation) => void) => {
		const copy = Utils.copy(negotiation);
		mutate(copy);
		updateNegotiation(copy);
	};

	const over = NegotiationLogic.isOver(negotiation);
	const log = negotiation.argumentLog ?? [];

	// The argument that's being pointed at: the tracks show what it would do.
	// Once it's been made it isn't shown again until it's pointed at afresh, so that its effect can be seen to land
	const [ considered, setConsidered ] = useState<NegotiationAction | null>(null);
	const result = considered && !over ? NegotiationLogic.getResult(negotiation, considered) : null;

	const act = (action: NegotiationAction, note?: string) => {
		setConsidered(null);
		updateNegotiation(NegotiationLogic.applyAction(negotiation, action, note));
	};

	const reset = () => {
		change(n => {
			n.interest = NegotiationLogic.getInitialInterest(negotiation);
			n.patience = NegotiationLogic.getInitialPatience(negotiation);
			n.ended = false;
			n.argumentLog = [];
		});
	};

	const getActionButtons = (title: string, actions: NegotiationAction[], note?: string) => (
		<div>
			<div className='ds-text'><b>{title}</b></div>
			<Flex gap={5} wrap='wrap'>
				{
					actions.map(a => (
						<Button
							key={a.id}
							size='small'
							disabled={over}
							title={`Interest ${a.interest >= 0 ? '+' : ''}${a.interest}, patience ${a.patience >= 0 ? '+' : ''}${a.patience}`}
							onClick={() => act(a, note)}
							onMouseEnter={() => setConsidered(a)}
							onMouseLeave={() => setConsidered(null)}
							onFocus={() => setConsidered(a)}
							onBlur={() => setConsidered(null)}
						>
							{a.label}
						</Button>
					))
				}
			</Flex>
		</div>
	);

	const getLogEntry = (entry: NegotiationLogEntry) => {
		const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);
		return (
			<li key={entry.id}>{entry.text}: interest {fmt(entry.interest)}, patience {fmt(entry.patience)}</li>
		);
	};

	const setInterest = (value: number) => {
		const copy = Utils.copy(negotiation);
		copy.initialInterest = NegotiationLogic.getInitialInterest(negotiation);
		copy.initialPatience = NegotiationLogic.getInitialPatience(negotiation);
		copy.interest = value;
		updateNegotiation(copy);
	};

	const setPatience = (value: number) => {
		const copy = Utils.copy(negotiation);
		copy.initialInterest = NegotiationLogic.getInitialInterest(negotiation);
		copy.initialPatience = NegotiationLogic.getInitialPatience(negotiation);
		copy.patience = value;
		updateNegotiation(copy);
	};

	return (
		<div className='negotiation-run-panel' id={negotiation.id}>
			<HeaderText level={1} extra={<UndoButtons history={history} />}>{props.negotiation.name || 'Unnamed Negotiation'}</HeaderText>
			<Markdown text={props.negotiation.description} />
			<StatsRow>
				<NumberSpin min={0} max={5} value={negotiation.interest} onChange={setInterest}>
					<StepTrack
						label='Interest'
						value={negotiation.interest}
						color={getInterestColor(negotiation.interest)}
						mark={NegotiationLogic.getInitialInterest(negotiation)}
						markLabel={`Started at ${NegotiationLogic.getInitialInterest(negotiation)}`}
						ghost={result?.interest}
					/>
				</NumberSpin>
				<NumberSpin min={0} max={5} value={negotiation.patience} onChange={setPatience}>
					<StepTrack
						label='Patience'
						value={negotiation.patience}
						color={negotiation.patience <= 1 ? ScaleColors.bad : undefined}
						mark={NegotiationLogic.getInitialPatience(negotiation)}
						markLabel={`Started at ${NegotiationLogic.getInitialPatience(negotiation)}`}
						ghost={result?.patience}
					/>
				</NumberSpin>
			</StatsRow>
			{
				over
					? (
						<Alert
							type={negotiation.interest >= 3 ? 'success' : 'warning'}
							showIcon={true}
							title={negotiation.patience <= 0 ? 'The NPC’s patience has run out; the negotiation ends.' : 'The negotiation has ended.'}
							description={`Interest ${negotiation.interest}: ${negotiation.outcomes[negotiation.interest] || NegotiationLogic.getDefaultOutcome(negotiation.interest)}`}
						/>
					)
					: null
			}
			<Flex gap={5} wrap='wrap'>
				<Button onClick={() => change(n => { n.ended = !n.ended; })}>{negotiation.ended ? 'Resume Negotiation' : 'End Negotiation'}</Button>
				<Button onClick={reset}>Reset</Button>
			</Flex>
			<Field label='Impression' value={`${negotiation.impression}: If a hero is famous to an NPC, they gain an edge on tests when making arguments to which the Flirt, Lead, or Persuade skill could be applied. If they are infamous to the NPC, they gain an edge on tests when making arguments to which the Brag, Interrogate, or Intimidate skill could be applied. A hero gains this edge even if they don’t have the appropriate skill.`} />
			{negotiation.languages.length > 0 ? <Field label='Languages' value={negotiation.languages.join(', ')} /> : null}
			<div className='negotiation-content'>
				<div>
					<HeaderText>Motivations</HeaderText>
					{props.negotiation.motivations.map((t, n) => (
						<div key={n} style={{ opacity: t.used ? 0.5 : 1 }}>
							<Field label={t.trait} value={t.description || NegotiationLogic.getMotivationDescription(t.trait)} />
							<Flex gap={10}>
								<Checkbox checked={!!negotiation.motivations[n].revealed} onChange={e => change(c => { c.motivations[n].revealed = e.target.checked; })}>Revealed</Checkbox>
								<Checkbox checked={!!negotiation.motivations[n].used} onChange={e => change(c => { c.motivations[n].used = e.target.checked; })}>Appealed to</Checkbox>
							</Flex>
						</div>
					))}
					{props.negotiation.motivations.length === 0 ? <div className='ds-text dimmed-text'>None</div> : null}
				</div>
				<div>
					<HeaderText>Pitfalls</HeaderText>
					{props.negotiation.pitfalls.map((t, n) => (
						<div key={n}>
							<Field label={t.trait} value={t.description || NegotiationLogic.getPitfallDescription(t.trait)} />
							<Checkbox checked={!!negotiation.pitfalls[n].revealed} onChange={e => change(c => { c.pitfalls[n].revealed = e.target.checked; })}>Revealed</Checkbox>
						</div>
					))}
					{props.negotiation.pitfalls.length === 0 ? <div className='ds-text dimmed-text'>None</div> : null}
				</div>
				<div>
					<HeaderText>Outcomes</HeaderText>
					<OutcomeLadder
						outcomes={props.negotiation.outcomes}
						interest={negotiation.interest}
						start={NegotiationLogic.getInitialInterest(negotiation)}
					/>
				</div>
			</div>
			<Divider />
			<HeaderText>Arguments</HeaderText>
			<Space orientation='vertical' style={{ width: '100%' }}>
				{getActionButtons('Appeals to a motivation (not yet appealed to)', NegotiationLogic.motivationActions)}
				{getActionButtons('No motivation or pitfall', NegotiationLogic.noMotivationActions)}
				{getActionButtons('Other', NegotiationLogic.otherActions)}
				{
					log.length > 0
						? (
							<Expander title={`Argument Log (${log.length})`}>
								<ol>{log.map(getLogEntry)}</ol>
							</Expander>
						)
						: null
				}
			</Space>
			<Divider />
			<Space orientation='vertical' style={{ width: '100%' }}>
				<Expander title='Uncovering Motivations'>
					<Markdown
						text={`
If a hero wishes to figure out an NPC’s motivations, they can begin by simply asking, “What do you want out of this deal?” In response, the NPC can willingly hint at or reveal one of their motivations, usually by asking for something. For instance, a monarch NPC with the greed motivation and a penchant for collecting rare animals might suggest that the heroes retrieving a griffon egg would earn the monarch’s gratitude. The Director can also decide that during the natural course of the negotiation, the NPC might offer up similar suggestions without the heroes asking, provided the NPC already has an interest of 3 or higher. If an NPC isn’t as forthcoming, or if the heroes want to learn one of the NPC’s pitfalls, a hero can make a Reason, Intuition, or Presence test while interacting with the NPC during the negotiation, based on the tactics used to draw out the NPC. The test has the following outcomes:

**Power Roll + Reason, Intuition, or Presence:**

| Roll    | Effect                                                                                                                                                                                                      |
|:--------|:------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| ≤ 11    | The hero learns no information regarding the NPC’s motivations or pitfalls, and the NPC realizes the hero is trying to read them and becomes annoyed. As a consequence, the NPC’s patience is reduced by 1. |
| 12 - 16 | The hero learns no information regarding the NPC’s motivations or pitfalls.                                                                                                                                 |
| ≥ 17    | The hero learns one of the NPC’s motivations or pitfalls (their choice).                                                                                                                                    |

After this test is made, the heroes can’t make another test to determine the same NPC’s motivations or pitfalls until they make an argument to the NPC or the negotiation ends.`}
					/>
				</Expander>
				<Expander title='Appeal to Motivation'>
					<Markdown
						text={`
If an argument doesn’t include a pitfall and appeals to one of the NPC’s motivations that hasn’t already been appealed to, the hero making the argument can make an medium test to attempt to sway the NPC with the argument. Depending on the argument, this can be a Reason, Intuition, or Presence test using any applicable skill—most commonly a skill from the interpersonal skill group. The test has the following outcomes:

**Power Roll + Reason, Intuition, or Presence:**

| Roll    | Effect                                                                |
|:--------|:----------------------------------------------------------------------|
| ≤ 11    | The NPC’s patience decreases by 1.                                    |
| 12 - 16 | The NPC’s interest increases by 1, and their patience decreases by 1. |
| ≥ 17    | The NPC’s interest increases by 1, and their patience doesn’t change. |

At the Director’s discretion, a particularly well-roleplayed or well-reasoned argument automatically counts as a tier 3 outcome without a test. Good roleplaying should be rewarded!

If the heroes attempt to appeal to a motivation that’s already been appealed to, the NPC’s interest remains the same and their patience decreases by 1.`}
					/>
				</Expander>
				<Expander title='No Motivation or Pitfall'>
					<Markdown
						text={`
If an argument doesn’t include one of the NPC’s motivations or pitfalls, the hero who makes the argument must make a more difficult test to appeal to the NPC. The test has the following outcomes:

**Power Roll + Reason, Intuition, or Presence:**

| Roll    | Effect                                                                |
|:--------|:----------------------------------------------------------------------|
| ≤ 11    | The NPC’s patience decreases by 1, and their interest decreases by 1. |
| 12 - 16 | The NPC’s patience decreases by 1.                                    |
| ≥ 17    | The NPC’s interest increases by 1, and their patience decreases by 1. |
| 19 / 20 | The NPC’s interest increases by 1.                                    |

If the heroes try to use the same argument without a pitfall or motivation twice, the test automatically obtains a tier 1 outcome.`}
					/>
				</Expander>
				<Expander title='Caught in a Lie'>
					<Markdown text='If a hero lies to an NPC with an argument that fails to increase the NPC’s interest, the Director can decide that the NPC catches the lie and is offended by it. The NPC’s interest decreases by 1, in addition to any decrease imposed by the failure.' />
				</Expander>
				<Expander title='Pitfall Used'>
					<Markdown text='If an argument uses one of the NPC’s pitfalls, it automatically fails and the NPC’s interest and patience each decrease by 1. The NPC might also warn the heroes not to treat them in such a way again.' />
				</Expander>
			</Space>
		</div>
	);
};
