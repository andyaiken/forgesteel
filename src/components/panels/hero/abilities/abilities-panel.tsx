import { Ability } from '@/models/ability';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilityPanel } from '@/components/panels/elements/ability-panel/ability-panel';
import { Hero } from '@/models/hero';
import { PanelMode } from '@/enums/panel-mode';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { useIsSmall } from '@/hooks/use-is-small';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useOptions } from '@/contexts/data-context';
import { useState } from 'react';

import './abilities-panel.scss';

interface Props {
	abilities: { ability: Ability, source: string, level: number | undefined }[];
	hero: Hero;
	// Which list this is (the filter it's showing, say). An ability that joins the list while it's still the same list arrives with a little motion; a different list is just shown
	listKey?: string;
	onSelectAbility: (ability: Ability) => void;
}

export const AbilitiesPanel = (props: Props) => {
	const isSmall = useIsSmall();
	const options = useOptions();
	// On a phone (either way up) a card fills the screen, so the abilities are a list: each opens as a card
	const useRows = useMediaQuery('(max-width: 600px), (max-height: 500px)');

	// What was listed last time, to know which abilities have just joined the list: one that can now be afforded, say
	const ids = props.abilities.map(a => a.ability.id).join(' ');
	const [ seen, setSeen ] = useState({ listKey: props.listKey, ids: ids, arrived: [] as string[] });
	if ((seen.listKey !== props.listKey) || (seen.ids !== ids)) {
		const before = seen.ids.split(' ');
		setSeen({
			listKey: props.listKey,
			ids: ids,
			arrived: (seen.listKey === props.listKey) ? props.abilities.map(a => a.ability.id).filter(id => !before.includes(id)) : []
		});
	}
	const arrived = (id: string) => seen.arrived.includes(id) ? ' arrived' : '';

	if (props.abilities.length === 0) {
		return null;
	}

	if (useRows) {
		return (
			<div className='abilities-section'>
				<div className='abilities-list'>
					{
						props.abilities.map(a => (
							<button key={a.ability.id} type='button' className={`ability-row${arrived(a.ability.id)}`} onClick={() => props.onSelectAbility(a.ability)}>
								<AbilityPanel ability={a.ability} hero={props.hero} layout='row' />
							</button>
						))
					}
				</div>
			</div>
		);
	}

	return (
		<div className='abilities-section'>
			<div className={`abilities-grid ${options.abilityWidth.toLowerCase().replace(' ', '-')}`}>
				{
					props.abilities.map(a => (
						<SelectablePanel key={a.ability.id} className={arrived(a.ability.id).trim() || undefined} style={isSmall ? undefined : { gridColumn: `span ${AbilityLogic.getPanelWidth(a.ability)}` }} onSelect={() => props.onSelectAbility(a.ability)}>
							<AbilityPanel
								ability={a.ability}
								hero={props.hero}
								mode={PanelMode.Full}
								warnings='brief'
								tags={[ a.level ? `${a.source} (level ${a.level})` : a.source ]}
							/>
						</SelectablePanel>
					))
				}
			</div>
		</div>
	);
};
