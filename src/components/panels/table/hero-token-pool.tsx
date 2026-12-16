import { Button, Dropdown, Space } from 'antd';
import { HERO_TOKEN_SPENDS, HeroTokenLogic, HeroTokenSpend } from '@/logic/hero-token-logic';
import { MinusOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { TableHero } from '@/models/table';

import './hero-token-pool.scss';

interface Props {
	/** How many hero tokens the party has */
	count: number;
	/** The heroes who can spend them from here: a player's own hero, or (for the director) the party */
	heroes: TableHero[];
	disabled?: boolean;
	onSpend?: (heroID: string, spend: HeroTokenSpend) => void;
	/** Set how many there are (refreshed, when they're set to one per hero); only the director can */
	onSet?: (count: number, refreshed: boolean) => void;
	/** How many heroes are in the party, to refresh the tokens to; unknown without a campaign */
	partySize?: number;
}

const SPEND_LABELS: Record<HeroTokenSpend, string> = {
	surges: 'Gain 2 surges',
	save: 'Succeed on a saving throw',
	reroll: 'Reroll a test',
	stamina: 'Regain stamina (2 tokens)'
};

/**
 * The party's hero tokens, on the table: how many, spending them for a hero, and (for the director) changing how many there are.
 */
export const HeroTokenPool = (props: Props) => {
	const getSpends = (heroID: string) => HERO_TOKEN_SPENDS.map(spend => ({
		key: `${heroID}:${spend}`,
		label: SPEND_LABELS[spend],
		title: HeroTokenLogic.describe(spend),
		disabled: props.count < HeroTokenLogic.getCost(spend)
	}));

	// One hero: the spends; more (the director): a menu for each hero
	const menuItems = props.heroes.length === 1
		? getSpends(props.heroes[0].id)
		: props.heroes.map(h => ({ key: h.id, label: h.name, children: getSpends(h.id) }));

	return (
		<div className='hero-token-pool' data-empty={props.count === 0 || undefined}>
			<div className='hero-token-pool-count'>
				<span className='hero-token-pool-number'>{props.count}</span>
				<span className='hero-token-pool-label'>{props.count === 1 ? 'Hero token' : 'Hero tokens'}</span>
			</div>
			<Space size={4}>
				{
					props.onSet ?
						<>
							<Button size='small' icon={<MinusOutlined />} title='One fewer' disabled={props.disabled || (props.count === 0)} onClick={() => props.onSet!(props.count - 1, false)} />
							<Button size='small' icon={<PlusOutlined />} title='One more' disabled={props.disabled} onClick={() => props.onSet!(props.count + 1, false)} />
							{
								props.partySize ?
									<Button size='small' icon={<ReloadOutlined />} title={`Refresh: one for each hero in the party (${props.partySize})`} disabled={props.disabled} onClick={() => props.onSet!(props.partySize!, true)} />
									: null
							}
						</>
						: null
				}
				{
					props.onSpend && (props.heroes.length > 0) ?
						<Dropdown
							menu={{
								items: menuItems,
								onClick: e => {
									const [ heroID, spend ] = e.key.split(':');
									props.onSpend!(heroID, spend as HeroTokenSpend);
								}
							}}
							trigger={[ 'click' ]}
							placement='bottomRight'
							rootClassName='table-panel-add-menu'
							disabled={props.disabled || (props.count === 0)}
						>
							<Button size='small' type='primary'>Spend</Button>
						</Dropdown>
						: null
				}
			</Space>
		</div>
	);
};
