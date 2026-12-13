import { HeroHealthPanel, MonsterHealthPanel } from '@/components/panels/health/health-panel';
import { HeroToken, MonsterToken } from '@/components/panels/token/token';
import { Ability } from '@/models/ability';
import { AbilityPickList } from '@/components/panels/ability-pick-list/ability-pick-list';
import { CreatureLogic } from '@/logic/creature-logic';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroResourcesPanel } from '@/components/panels/hero-resources/hero-resources-panel';
import { Modal } from '@/components/modals/modal/modal';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { Segmented } from 'antd';
import { Sourcebook } from '@/models/sourcebook';

import './player-abilities-modal.scss';

export type PlayerCreaturePage = 'Vitals' | 'Resources' | 'Abilities';

interface Props {
	// Who's acting: the player's hero, or a creature their hero controls
	creature: Hero | Monster;
	// Everyone the player can act as (their hero first); with more than one, they can switch between them here
	actors: (Hero | Monster)[];
	onChangeActor: (id: string) => void;
	abilities: { ability: Ability, source: string }[];
	onPick: (ability: Ability) => void;
	// Which tab is showing: their vitals or (for a hero) resources, which the player can change, or their abilities
	page: PlayerCreaturePage;
	onChangePage: (page: PlayerCreaturePage) => void;
	sourcebooks: Sourcebook[];
	onChange: (creature: Hero | Monster) => void;
	onClose: () => void;
}

/**
 * A connected player's hero (or a creature their hero controls): their vitals, to keep up to date in play,
 * and their abilities, to pick one to use at the table (with the hero's resources, to see what they can afford).
 */
export const PlayerAbilitiesModal = (props: Props) => {
	const hero = CreatureLogic.isHero(props.creature) ? props.creature : null;
	const resources = hero ? HeroLogic.getHeroicResources(hero).filter(r => r.type === 'heroic') : [];

	// A creature their hero controls has no resources of its own
	const page = (props.page === 'Resources') && !hero ? 'Vitals' : props.page;

	const getToken = (creature: Hero | Monster, size: number) => CreatureLogic.isHero(creature) ? <HeroToken hero={creature} size={size} /> : <MonsterToken monster={creature} size={size} />;

	return (
		<Modal
			toolbar={
				<div style={{ width: '100%', textAlign: 'center' }}>
					<Segmented<PlayerCreaturePage>
						name='tabs'
						options={hero ? [ 'Vitals', 'Resources', 'Abilities' ] : [ 'Vitals', 'Abilities' ]}
						value={page}
						onChange={props.onChangePage}
					/>
				</div>
			}
			content={
				<div className='player-abilities-modal'>
					{
						props.actors.length > 1 ?
							<Segmented
								className='player-abilities-actors'
								block={true}
								options={props.actors.map(a => ({ value: a.id, label: <div className='player-abilities-actor'>{getToken(a, 20)}<span>{PlayerRollLogic.getActorName(a)}</span></div> }))}
								value={props.creature.id}
								onChange={props.onChangeActor}
							/>
							: null
					}
					<HeaderText level={1}>{PlayerRollLogic.getActorName(props.creature)}</HeaderText>
					{
						page === 'Vitals' ?
							(
								hero ?
									<HeroHealthPanel key={hero.id} hero={hero} showEncounterControls={false} onChange={props.onChange} />
									:
									<MonsterHealthPanel key={props.creature.id} monster={props.creature as Monster} onChange={props.onChange} />
							)
							: null
					}
					{
						(page === 'Resources') && hero ?
							<HeroResourcesPanel key={hero.id} hero={hero} sourcebooks={props.sourcebooks} inPlay={true} onChange={props.onChange} />
							: null
					}
					{
						page === 'Abilities' ?
							<>
								{
									hero ?
										<div className='player-abilities-resources'>
											{resources.map(r => <div key={r.id}><span className='ds-text dimmed-text'>{r.name}</span> <b>{r.value}</b></div>)}
											<div><span className='ds-text dimmed-text'>Surges</span> <b>{hero.state.surges}</b></div>
										</div>
										:
										<div className='ds-text dimmed-text'>{MonsterLogic.getMonsterDescription(props.creature as Monster)}</div>
								}
								<AbilityPickList creature={props.creature} abilities={props.abilities} onPick={props.onPick} />
							</>
							: null
					}
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
