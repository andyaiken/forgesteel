import { Alert, Button, Checkbox, Space } from 'antd';
import { BringInResult, SyncSteelLocalHeroes } from '@/sync-steel/logic/local-heroes';
import { useDataManager, useHeroes, useSourcebooks } from '@/contexts/data-context';
import { useEffect, useState } from 'react';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';

// Heroes saved only in this browser, which the player can copy into the room (logic/local-heroes.ts). Shows
// nothing unless the browser has a hero that the room doesn't.
export const SyncSteelLocalHeroesPanel = () => {
	const dataManager = useDataManager();
	const roomHeroes = useHeroes();
	const sourcebooks = useSourcebooks();
	const [ deviceHeroes, setDeviceHeroes ] = useState<Hero[] | null>(null);
	// Heroes start ticked, so this keeps the ones the player unticked
	const [ unticked, setUnticked ] = useState<Set<string>>(() => new Set());
	const [ busy, setBusy ] = useState<boolean>(false);
	const [ failures, setFailures ] = useState<BringInResult[]>([]);

	useEffect(() => {
		SyncSteelLocalHeroes.readDeviceHeroes().then(setDeviceHeroes, error => {
			console.error('Sync Steel: couldn\'t read the heroes saved in this browser', error);
			setDeviceHeroes([]);
		});
	}, []);

	const offered = SyncSteelLocalHeroes.notInRoom(deviceHeroes ?? [], roomHeroes);
	const chosen = offered.filter(hero => !unticked.has(hero.id));

	if (offered.length === 0) {
		return null;
	}

	const tick = (heroId: string, ticked: boolean) => {
		const next = new Set(unticked);
		if (ticked) {
			next.delete(heroId);
		} else {
			next.add(heroId);
		}
		setUnticked(next);
	};

	const bringIn = async () => {
		setBusy(true);
		setFailures([]);
		try {
			const results = await SyncSteelLocalHeroes.bringIn(chosen, sourcebooks, hero => dataManager.saveHero(hero));
			setFailures(results.filter(result => result.error !== null));
		} finally {
			setBusy(false);
		}
	};

	return (
		<Space orientation='vertical' style={{ width: '100%' }}>
			<HeaderText level={2}>Heroes on this device</HeaderText>
			<div className='ds-text'>
				{offered.length === 1 ? 'This hero is' : 'These heroes are'} saved only in this browser. Pick the ones to bring into the room: your GM will see them, and they'll be on every device that joins your seat.
				Heroes you leave out stay here, and come back if you disconnect.
			</div>
			<Space orientation='vertical'>
				{
					offered.map(hero => (
						<Checkbox
							key={hero.id}
							checked={!unticked.has(hero.id)}
							disabled={busy}
							onChange={e => tick(hero.id, e.target.checked)}
						>
							<b>{hero.name || 'Unnamed hero'}</b>
							<span className='dimmed-text'> · {HeroLogic.getHeroDescription(hero)}</span>
						</Checkbox>
					))
				}
			</Space>
			{
				failures.length > 0 ?
					<Alert
						type='error'
						showIcon={true}
						title={failures.length === 1 ? 'This hero wasn\'t brought into the room' : 'These heroes weren\'t brought into the room'}
						description={
							<ul className='sync-steel-steps'>
								{failures.map(failure => <li key={failure.hero.id}><b>{failure.hero.name || 'Unnamed hero'}:</b> {failure.error}</li>)}
							</ul>
						}
					/>
					: null
			}
			<Button type='primary' disabled={chosen.length === 0} loading={busy} onClick={bringIn}>
				{chosen.length === 0 ? 'Pick a hero to bring in' : (chosen.length === 1 ? 'Bring 1 hero to the room' : `Bring ${chosen.length} heroes to the room`)}
			</Button>
		</Space>
	);
};
