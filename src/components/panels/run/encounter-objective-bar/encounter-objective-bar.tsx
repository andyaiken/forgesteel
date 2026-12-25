import { Button, Popover, Tooltip } from 'antd';
import { CheckCircleFilled, CloseCircleFilled, InfoCircleOutlined } from '@ant-design/icons';
import { Encounter, EncounterObjectiveProgress } from '@/models/encounter';
import { EncounterObjectiveLogic, EncounterObjectiveStatus } from '@/logic/encounter-objective-logic';
import { CountingNumber } from '@/components/controls/counting-number/counting-number';
import { Markdown } from '@/components/controls/markdown/markdown';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { Sourcebook } from '@/models/sourcebook';
import { Utils } from '@/utils/utils';
import { useChangeCount } from '@/hooks/use-change-count';
import { useHeldValue } from '@/hooks/use-held-value';

import './encounter-objective-bar.scss';

interface Props {
	encounter: Encounter;
	sourcebooks: Sourcebook[];
	onChange: (encounter: Encounter) => void;
}

/**
 * Sits under the round counter while an encounter is being run: what the heroes have to do,
 * how it's going, and the controls for the parts the Director has to judge.
 */
export const EncounterObjectiveBar = (props: Props) => {
	const setup = props.encounter.objective;
	const objective = setup ? EncounterObjectiveLogic.getObjective(setup.objectiveID) : null;

	// How it's going waits while a drawer covers the bar, so that the change is seen: the counts tick, and the outcome sweeps in
	const status = JSON.parse(useHeldValue(JSON.stringify(EncounterObjectiveLogic.getStatus(props.encounter)))) as EncounterObjectiveStatus;
	const outcomes = useChangeCount(status.outcome);

	if (!setup || !objective) {
		return null;
	}

	// A progress line, with its numbers counting to their new values
	const getProgressLine = (line: string) => {
		return line.split(/(\d+)/).map((part, n) => (n % 2 === 1 ? <CountingNumber key={n} value={Number(part)} /> : part));
	};

	const progress = EncounterObjectiveLogic.getProgress(props.encounter);

	const updateProgress = (change: (progress: EncounterObjectiveProgress) => void) => {
		const copy = Utils.copy(props.encounter);
		if (copy.objective) {
			const value = EncounterObjectiveLogic.getProgress(copy);
			change(value);
			copy.objective.progress = value;
		}
		props.onChange(copy);
	};

	const setAchieved = (value: boolean) => {
		updateProgress(p => {
			p.achieved = value;
			p.achievedInRound = value ? props.encounter.round : undefined;
			if (value) {
				p.failed = false;
			}
		});
	};

	const setFailed = (value: boolean) => {
		updateProgress(p => {
			p.failed = value;
			if (value) {
				p.achieved = false;
				p.achievedInRound = undefined;
			}
		});
	};

	const reinforcements = EncounterObjectiveLogic.getReinforcementBudget(props.encounter);
	const plan = reinforcements ? EncounterObjectiveLogic.planReinforcements(props.encounter, props.sourcebooks, reinforcements.budget) : null;

	const addReinforcements = () => {
		const copy = Utils.copy(props.encounter);
		if (EncounterObjectiveLogic.addReinforcements(copy, props.sourcebooks)) {
			props.onChange(copy);
		}
	};

	const outcomeClass = status.outcome === 'heroes' ? 'success' : (status.outcome === 'monsters' ? 'failure' : '');

	return (
		<div className={`encounter-objective-bar ${outcomeClass}`}>
			{(outcomes > 0) && status.outcome ? <span key={outcomes} className='objective-sweep' aria-hidden={true} /> : null}
			<div className='objective-text'>
				<div className='objective-title'>
					{EncounterObjectiveLogic.getSummary(props.encounter)}
					<Popover
						content={(
							<div style={{ maxWidth: '400px' }}>
								<div className='ds-text bold-text'>Success</div>
								<Markdown text={objective.successCondition} />
								<div className='ds-text bold-text'>Failure</div>
								<Markdown text={objective.failureCondition} />
								<div className='ds-text bold-text'>Victories</div>
								<Markdown text={objective.victories} />
							</div>
						)}
					>
						<InfoCircleOutlined className='objective-info' />
					</Popover>
				</div>
				<div className='objective-goal'>{status.goal}</div>
				<div className='objective-progress'>
					{status.progress.map((line, n) => <span key={n} className='objective-progress-item'>{getProgressLine(line)}</span>)}
					{
						status.reason ?
							<span key={outcomes} className={outcomes > 0 ? 'objective-progress-item outcome arrived' : 'objective-progress-item outcome'}>
								{status.outcome === 'heroes' ? <CheckCircleFilled /> : <CloseCircleFilled />} {status.reason}
							</span>
							: null
					}
				</div>
			</div>
			{
				reinforcements ?
					<div className='objective-reinforcements'>
						<div className='objective-reinforcements-text'>
							<span className='objective-reinforcements-label'>End of round {props.encounter.round}:</span> up to <b>{reinforcements.budget} EV</b> of reinforcements
							<span className='objective-reinforcements-detail'> ({reinforcements.killed} EV killed so far, plus {reinforcements.heroValue} a round{reinforcements.spent > 0 ? `, less ${reinforcements.spent} already added` : ''})</span>
						</div>
						<Tooltip title={plan ? `Joins at the start of round ${props.encounter.round + 1}, at least 10 squares from the defensive position` : undefined}>
							<Button size='small' disabled={!plan} onClick={addReinforcements}>
								{plan ? `Add ${plan.description} (${plan.ev} EV)` : (reinforcements.budget > 0 ? `Nothing fits ${reinforcements.budget} EV` : 'Budget spent')}
							</Button>
						</Tooltip>
					</div>
					: null
			}
			<div className='objective-controls'>
				{
					status.tally ?
						<NumberSpin
							label={`${status.tally.label} (fail at ${status.tally.failAt})`}
							min={0}
							value={progress.tally}
							onChange={value => updateProgress(p => p.tally = value)}
						/>
						: null
				}
				{
					status.manualSuccess ?
						<Button
							size='small'
							type={progress.achieved ? 'primary' : 'default'}
							icon={progress.achieved ? <CheckCircleFilled /> : undefined}
							onClick={() => setAchieved(!progress.achieved)}
						>
							{progress.achieved ? 'Achieved' : 'Mark achieved'}
						</Button>
						: null
				}
				<Button
					size='small'
					danger={progress.failed}
					type={progress.failed ? 'primary' : 'default'}
					icon={progress.failed ? <CloseCircleFilled /> : undefined}
					onClick={() => setFailed(!progress.failed)}
				>
					{progress.failed ? 'Failed' : 'Mark failed'}
				</Button>
			</div>
		</div>
	);
};
