import { Flex, List, Space, Switch, Tag } from 'antd';
import { GmRoom, SyncSteelDeviceApi } from '@/sync-steel/api/sync-steel-api';
import { RoomSourcebooksLogic } from '@/sync-steel/logic/room-sourcebooks';
import { useSourcebooks } from '@/contexts/data-context';

interface Props {
	api: SyncSteelDeviceApi;
	room: GmRoom;
	busy: string | null;
	run: (key: string, action: () => Promise<void>) => Promise<void>;
	onChanged: () => Promise<void>;
}

// The GM panel's switches for the sourcebooks players may use (logic/room-sourcebooks.ts)
export const SyncSteelRoomSourcebooksPanel = (props: Props) => {
	const sourcebooks = useSourcebooks();
	const disabled = props.room.room.disabledSourcebooks ?? [];
	const choices = RoomSourcebooksLogic.gmChoices(sourcebooks, disabled);
	const names = new Map(choices.map(choice => [ choice.id, choice.name ]));
	const keeping = props.room.seats.flatMap(seat => seat.heroes
		.filter(hero => (hero.disabledSourcebookIds ?? []).length > 0)
		.map(hero => ({ hero: hero, seat: seat.name })));

	const setPlayersCanUse = (choice: { id: string, name: string }, playersCanUse: boolean) => props.run(`sourcebook-${choice.id}`, async () => {
		await props.api.setDisabledSourcebooks(RoomSourcebooksLogic.setPlayersCanUse(disabled, choice, playersCanUse));
		await props.onChanged();
	});

	return (
		<Space orientation='vertical' style={{ width: '100%' }}>
			<div className='ds-text'>
				Turn a sourcebook off to keep it from players: it leaves their Library and their heroes' sourcebook choices, and a player can't add it to a hero. Heroes that already use it keep it. Your GM devices still see every sourcebook.
			</div>
			<div className='ds-text dimmed-text'>
				Heroes' choices change at once. A player's Library catches up the next time their app loads.
			</div>
			<List
				size='small'
				dataSource={choices}
				locale={{ emptyText: 'No third-party, community or homebrew sourcebooks' }}
				renderItem={choice => (
					<List.Item
						actions={[
							<Switch
								key='switch'
								checked={choice.playersCanUse}
								loading={props.busy === `sourcebook-${choice.id}`}
								checkedChildren='Players can use'
								unCheckedChildren='Turned off'
								onChange={value => setPlayersCanUse(choice, value)}
							/>
						]}
					>
						<Flex gap={6} align='center' wrap={true}>
							<span>{choice.name}</span>
							{choice.type ? <Tag>{choice.type}</Tag> : null}
							{choice.missing ? <Tag>not on this device</Tag> : null}
						</Flex>
					</List.Item>
				)}
			/>
			{
				keeping.length > 0 ?
					<Space orientation='vertical' size={0}>
						<div className='ds-text'><b>Heroes that already use a turned-off sourcebook</b></div>
						{
							keeping.map(({ hero, seat }) => (
								<div key={hero.id} className='ds-text dimmed-text'>
									{hero.name || 'Unnamed hero'} ({seat}): {hero.disabledSourcebookIds.map(id => names.get(id) ?? id).join(', ')}
								</div>
							))
						}
					</Space>
					: null
			}
		</Space>
	);
};
