import { Counter } from '@/models/counter';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { StatsRow } from '@/components/panels/stats-row/stats-row';
import { UndoButtons } from '@/components/controls/undo-buttons/undo-buttons';
import { Utils } from '@/utils/utils';
import { useUndoHistory } from '@/hooks/use-undo-history';

import './counter-run-panel.scss';

interface Props {
	counter: Counter;
	onChange: (counter: Counter) => void;
}

export const CounterRunPanel = (props: Props) => {
	const history = useUndoHistory<Counter>(Utils.copy(props.counter), props.onChange);
	const counter = history.value;

	const setValue = (value: number) => {
		const copy = Utils.copy(counter);
		copy.value = value;
		history.set(copy);
		props.onChange(copy);
	};

	return (
		<div className='counter-run-panel' id={counter.id}>
			<HeaderText level={1} extra={<UndoButtons history={history} />}>{counter.name || 'Unnamed Counter'}</HeaderText>
			<StatsRow>
				<NumberSpin label='Value' min={0} max={100} value={counter.value} onChange={setValue} />
			</StatsRow>
		</div>
	);
};
