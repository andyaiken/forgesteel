import { Drawer, Segmented } from 'antd';
import { Ability } from '@/models/ability';
import { AbilityModal } from '@/components/modals/ability/ability-modal';
import { AbilityPickList } from '@/components/panels/ability-pick-list/ability-pick-list';
import { ExtractedCondition } from '@/logic/condition-extraction-logic';
import { Hero } from '@/models/hero';
import { HeroHealthPanel } from '@/components/panels/health/health-panel';
import { HeroResourcesPanel } from '@/components/panels/hero-resources/hero-resources-panel';
import { Modal } from '@/components/modals/modal/modal';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { Sourcebook } from '@/models/sourcebook';
import { Utils } from '@/utils/utils';
import { useOptions } from '@/contexts/data-context';
import { useState } from 'react';

import './hero-vitals-modal.scss';

interface Props {
	hero: Hero;
	showEncounterControls: boolean;
	encounterConditions?: ExtractedCondition[];
	// With these, there are tabs for the hero's resources and abilities
	sourcebooks?: Sourcebook[];
	// Use one of their abilities at the table (the director, playing a hero on the map)
	onUseAbility?: (ability: Ability) => void;
	onClose: () => void;
	onChange: (hero: Hero) => void;
}

export const HeroVitalsModal = (props: Props) => {
	const options = useOptions();
	const [ hero, setHero ] = useState<Hero>(Utils.copy(props.hero));
	const [ page, setPage ] = useState<string>('Vitals');
	const [ selectedAbility, setSelectedAbility ] = useState<Ability | null>(null);

	const onChange = (hero: Hero) => {
		setHero(hero);
		props.onChange(hero);
	};

	const getContent = () => {
		if ((page === 'Resources') && props.sourcebooks) {
			return <HeroResourcesPanel hero={hero} sourcebooks={props.sourcebooks} inPlay={true} onChange={onChange} />;
		}

		if ((page === 'Abilities') && props.sourcebooks) {
			return (
				<AbilityPickList
					creature={hero}
					abilities={PlayerRollLogic.getUsableAbilities(hero, props.sourcebooks, options.shownStandardAbilities)}
					onPick={setSelectedAbility}
				/>
			);
		}

		return (
			<HeroHealthPanel
				hero={hero}
				showEncounterControls={props.showEncounterControls}
				encounterConditions={props.encounterConditions}
				onChange={onChange}
			/>
		);
	};

	return (
		<>
			<Modal
				toolbar={
					props.sourcebooks ?
						<div style={{ width: '100%', textAlign: 'center' }}>
							<Segmented
								name='tabs'
								options={[ 'Vitals', 'Resources', 'Abilities' ]}
								value={page}
								onChange={setPage}
							/>
						</div>
						: null
				}
				content={
					<div className='hero-vitals-modal'>
						{getContent()}
					</div>
				}
				onClose={props.onClose}
			/>
			<Drawer open={selectedAbility !== null} onClose={() => setSelectedAbility(null)} closeIcon={null} size={500}>
				{
					selectedAbility ?
						<AbilityModal
							ability={selectedAbility}
							hero={hero}
							onClose={() => setSelectedAbility(null)}
							onUse={
								props.onUseAbility ?
									() => {
										props.onUseAbility!(selectedAbility);
										setSelectedAbility(null);
									}
									: undefined
							}
						/>
						: null
				}
			</Drawer>
		</>
	);
};
