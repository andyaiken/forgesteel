import { CSSProperties, ReactNode } from 'react';
import { Characteristic } from '@/enums/characteristic';
import { FormatLogic } from '@/logic/format-logic';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';

import './genesplice-result.scss';

interface Props {
	// The monster as it was before the splice, and as it is after
	before: Monster;
	after: Monster;
	// The monsters it was spliced from
	sources: Monster[];
}

interface Line {
	label: string;
	from: ReactNode;
	to: ReactNode;
	// The monsters that have the new value, if it can be traced to any
	donors: Monster[];
}

/**
 * What a genesplice did: each stat it changed, what it was, what it is now, and which monster has that value.
 * The lines arrive one after another. How much they move follows the Motion option.
 */
export const GenespliceResult = (props: Props) => {
	const lines: Line[] = [];
	let same = 0;

	const compare = (label: string, getValue: (m: Monster) => string | number) => {
		const from = getValue(props.before);
		const to = getValue(props.after);
		if (from === to) {
			same += 1;
			return;
		}

		lines.push({
			label: label,
			from: from === '' ? '—' : from,
			to: to === '' ? '—' : to,
			donors: props.sources.filter(m => getValue(m) === to)
		});
	};

	compare('Level', m => m.level);
	compare('Organization', m => m.role.organization);
	compare('Role', m => m.role.type);
	compare('EV', m => m.encounterValue);
	compare('Size', m => FormatLogic.getSize(m.size));
	compare('Speed', m => m.speed.value);
	compare('Movement', m => FormatLogic.getSpeedModes(m.speed.modes));
	compare('Stamina', m => m.stamina);
	compare('Stability', m => m.stability);
	compare('Free Strike', m => m.freeStrikeDamage);
	[ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ]
		.forEach(ch => compare(ch, m => MonsterLogic.getCharacteristic(m, ch)));
	compare('Keywords', m => m.keywords.filter(k => !!k).join(', '));

	// Features are drawn afresh every time, so they are counted, not compared
	const features = `${props.after.features.length} ${props.after.features.length === 1 ? 'feature' : 'features'}`;

	return (
		<div className='genesplice-result'>
			<div className='genesplice-result-title'>
				What the splice changed
			</div>
			{
				lines.map((line, n) => (
					<div key={line.label} className='genesplice-line' style={{ '--line-order': n } as CSSProperties}>
						<span className='line-label'>{line.label}</span>
						<span className='line-from'>{line.from}</span>
						<span className='line-arrow'>→</span>
						<span className='line-to'>{line.to}</span>
						<span className='line-donor'>
							{
								line.donors.length > 0 ?
									`as ${MonsterLogic.getMonsterName(line.donors[0])}${line.donors.length > 1 ? ` and ${line.donors.length - 1} more` : ''}`
									: null
							}
						</span>
					</div>
				))
			}
			<div className='genesplice-line genesplice-note' style={{ '--line-order': lines.length } as CSSProperties}>
				{lines.length === 0 ? 'None of its stats changed. ' : null}
				{same > 0 ? `${same} ${same === 1 ? 'stat' : 'stats'} stayed the same. ` : null}
				It was dealt {features} from the similar monsters.
			</div>
		</div>
	);
};
