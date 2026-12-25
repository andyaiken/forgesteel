import { CountingNumber } from '@/components/controls/counting-number/counting-number';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroToken } from '@/components/panels/token/token';
import { SharedParty } from '@/models/session';

import './player-party.scss';

interface Props {
	party: SharedParty;
}

/**
 * What players see while the director isn't sharing anything: the party's name, and a card for each hero.
 */
export const PlayerParty = (props: Props) => {
	return (
		<div className='player-party'>
			{props.party.name ? <div className='player-party-name'>{props.party.name}</div> : null}
			{
				props.party.heroes.length > 0 ?
					<div className='player-party-heroes'>
						{props.party.heroes.map(hero => <PlayerPartyHero key={hero.id} hero={hero} />)}
					</div>
					: null
			}
		</div>
	);
};

const PlayerPartyHero = (props: { hero: Hero }) => {
	const hero = props.hero;

	const staminaMax = HeroLogic.getStamina(hero);
	const stamina = staminaMax - hero.state.staminaDamage;
	const staminaPercent = staminaMax > 0 ? Math.max(0, Math.min(100, 100 * stamina / staminaMax)) : 0;
	const recoveriesMax = HeroLogic.getRecoveries(hero);
	const recoveries = recoveriesMax - hero.state.recoveriesUsed;

	const description = [ hero.ancestry?.name, hero.class?.name ].filter(Boolean).join(' ');

	// In a fight: whoever's turn it is stands out, and those who've had theirs stand back
	const turn = hero.state.encounterState === 'current' ? ' acting' : (hero.state.encounterState === 'finished' ? ' acted' : '');

	return (
		<div className={`player-party-hero${turn}${hero.state.defeated ? ' defeated' : ''}`}>
			<HeroToken hero={hero} size={72} />
			<div className='player-party-hero-name'>{hero.name || 'Hero'}</div>
			<div className='player-party-hero-description'>{description}</div>
			<div className='player-party-hero-stats'>
				<div className='player-party-hero-stat full-width'>
					<div className='player-party-hero-stat-label'>Stamina</div>
					<div className='player-party-hero-stat-value'><b><CountingNumber value={stamina} showChange={true} /></b> / {staminaMax}</div>
					<div className='player-party-hero-stamina'>
						<div className='ghost' style={{ width: `${staminaPercent}%` }} />
						<div className={`fill ${HeroLogic.getCombatState(hero)}`} style={{ width: `${staminaPercent}%` }} />
					</div>
				</div>
				<div className='player-party-hero-stat'>
					<div className='player-party-hero-stat-label'>Recoveries</div>
					<div className='player-party-hero-stat-value'><b><CountingNumber value={recoveries} /></b> / {recoveriesMax}</div>
				</div>
				<div className='player-party-hero-stat'>
					<div className='player-party-hero-stat-label'>Victories</div>
					<div className='player-party-hero-stat-value'><b><CountingNumber value={hero.state.victories} /></b></div>
				</div>
			</div>
		</div>
	);
};
