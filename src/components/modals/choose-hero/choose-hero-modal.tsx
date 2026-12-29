import { CampaignRules, HeroSubmitLogic } from '@/logic/hero-submit-logic';
import { HeroInfo, PregenInfo } from '@/components/panels/token/token';
import { Button } from 'antd';
import { ClaimableHero } from '@/models/hero-claim';
import { Empty } from '@/components/controls/empty/empty';
import { GroupColorPicker } from '@/components/controls/group-color/group-color';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { Modal } from '@/components/modals/modal/modal';
import { Sourcebook } from '@/models/sourcebook';

import './choose-hero-modal.scss';

interface Props {
	/** The heroes in the campaign's party, and who's playing each */
	heroes: ClaimableHero[];
	/** What a hero needs to join the party; null if there's no campaign (so the player can't bring a hero) */
	rules: CampaignRules | null;
	/** The player's own heroes they could bring */
	ownHeroes: Hero[];
	/** The player's own sourcebooks, for checking their heroes */
	sourcebooks: Sourcebook[];
	/** Whether the player is connected (they can only choose while connected) */
	connected: boolean;
	/** The player's colour on the shared map (an EncounterGroupColors key), if they've been given one yet */
	color: string | undefined;
	/** The colours other players have (by key), with who has each */
	takenColors: Record<string, string>;
	onSetColor: (color: string) => void;
	onClaim: (heroID: string | null) => void;
	onSubmit: (hero: Hero) => void;
	onClose: () => void;
}

/**
 * Player side: choose which hero to play: one from the party, or one of their own.
 */
export const ChooseHeroModal = (props: Props) => {
	return (
		<Modal
			content={
				<div className='choose-hero-modal'>
					<HeaderText level={1}>Choose a Hero</HeaderText>
					<HeaderText>Your Colour</HeaderText>
					<div className='ds-text dimmed-text'>Your 3D dice, and your pings and measures on the map, are shown in this colour. Colours other players have can't be chosen.</div>
					<GroupColorPicker
						value={props.color}
						allowNone={false}
						unavailable={props.takenColors}
						disabled={!props.connected}
						onChange={color => color && props.onSetColor(color)}
					/>
					<HeaderText>From the Director</HeaderText>
					{
						props.heroes.length === 0 ?
							<Empty text='The party has no heroes yet.' />
							:
							props.heroes.map(hero => (
								<div key={hero.id} className='choose-hero-row'>
									<PregenInfo pregen={hero} style={{ flex: '1 1 0', minWidth: 0 }} />
									{
										hero.yours ?
											<Button disabled={!props.connected} onClick={() => props.onClaim(null)}>Give up</Button>
											:
											(
												hero.claimedBy ?
													<div className='ds-text dimmed-text'>Played by {hero.claimedBy}</div>
													:
													<Button
														type='primary'
														disabled={!props.connected}
														onClick={() => {
															props.onClaim(hero.id);
															props.onClose();
														}}
													>
														Play
													</Button>
											)
									}
								</div>
							))
					}
					{
						props.rules && (props.ownHeroes.length > 0) ?
							<>
								<HeaderText>Your Heroes</HeaderText>
								<div className='ds-text dimmed-text'>Heroes in this campaign are level {props.rules.heroLevel}.</div>
								{
									props.ownHeroes.map(own => {
										const problems = HeroSubmitLogic.getProblems(own, props.rules!, props.sourcebooks);
										const update = props.heroes.some(h => (h.id === own.id) && h.yours);
										return (
											<div key={own.id} className='choose-hero-row'>
												<div className='choose-hero-details'>
													<HeroInfo hero={own} />
													{problems.map(p => <div key={p} className='ds-text dimmed-text'>{p}</div>)}
												</div>
												<Button
													disabled={!props.connected || (problems.length > 0)}
													title={update ? 'Replace the director\'s copy of this hero with yours' : 'Add this hero to the party, and play it'}
													onClick={() => {
														props.onSubmit(own);
														props.onClose();
													}}
												>
													{update ? 'Update' : 'Bring'}
												</Button>
											</div>
										);
									})
								}
							</>
							: null
					}
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
