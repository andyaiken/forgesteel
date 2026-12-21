import { Ability } from '@/models/ability';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilityPanel } from '@/components/panels/elements/ability-panel/ability-panel';
import { Hero } from '@/models/hero';
import { PanelMode } from '@/enums/panel-mode';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { useIsSmall } from '@/hooks/use-is-small';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useOptions } from '@/contexts/data-context';

import './abilities-panel.scss';

interface Props {
	abilities: { ability: Ability, source: string, level: number | undefined }[];
	hero: Hero;
	onSelectAbility: (ability: Ability) => void;
}

export const AbilitiesPanel = (props: Props) => {
	const isSmall = useIsSmall();
	const options = useOptions();
	// On a phone (either way up) a card fills the screen, so the abilities are a list: each opens as a card
	const useRows = useMediaQuery('(max-width: 600px), (max-height: 500px)');

	if (props.abilities.length === 0) {
		return null;
	}

	if (useRows) {
		return (
			<div className='abilities-section'>
				<div className='abilities-list'>
					{
						props.abilities.map(a => (
							<button key={a.ability.id} type='button' className='ability-row' onClick={() => props.onSelectAbility(a.ability)}>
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
						<SelectablePanel key={a.ability.id} style={isSmall ? undefined : { gridColumn: `span ${AbilityLogic.getPanelWidth(a.ability)}` }} onSelect={() => props.onSelectAbility(a.ability)}>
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
