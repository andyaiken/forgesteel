import { ArrowDownOutlined, ArrowUpOutlined, EyeInvisibleOutlined, EyeOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Space } from 'antd';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { Field } from '@/components/controls/field/field';
import { MapCanvas } from '@/components/panels/elements/tactical-map-panel/map-canvas/map-canvas';
import { Modal } from '@/components/modals/modal/modal';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { TacticalMap } from '@/models/tactical-map';
import { TacticalMapDisplayType } from '@/enums/tactical-map-display-type';
import { TacticalMapLogic } from '@/logic/tactical-map-logic';
import { TextInput } from '@/components/controls/text-input/text-input';
import { Utils } from '@/utils/utils';

import './map-levels-modal.scss';

interface Props {
	map: TacticalMap;
	// The level being looked at
	level: number;
	// A changed map, and the level to look at in it (the same one, wherever it has moved to)
	onChange: (map: TacticalMap, level: number) => void;
	onSelectLevel: (level: number) => void;
	onClose: () => void;
}

// How far above (or below) the others a new level goes, in squares
const LEVEL_SPACING = 2;

const THUMBNAIL_WIDTH = 120;
const THUMBNAIL_HEIGHT = 90;

// Adds, removes, names, raises and lowers a map's levels
export const MapLevelsModal = (props: Props) => {
	const levels = TacticalMapLogic.getLevels(props.map);
	const boundaries = TacticalMapLogic.getMapBoundaries(props.map) || { minX: 0, minY: 0, minZ: 0, maxX: 15, maxY: 15, maxZ: 0 };
	const size = Math.max(1, Math.min(THUMBNAIL_WIDTH / (1 + boundaries.maxX - boundaries.minX), THUMBNAIL_HEIGHT / (1 + boundaries.maxY - boundaries.minY)));

	const change = (edit: (copy: TacticalMap) => void, getLevel: (level: number) => number = level => level) => {
		const copy = Utils.copy(props.map);
		edit(copy);
		props.onChange(copy, getLevel(props.level));
	};

	const addLevel = (z: number) => {
		change(copy => TacticalMapLogic.setLevelName(copy, z, ''), () => z);
	};

	const setName = (z: number, name: string) => {
		change(copy => TacticalMapLogic.setLevelName(copy, z, name));
	};

	const setHeight = (z: number, value: number) => {
		change(copy => TacticalMapLogic.moveLevels(copy, new Map([ [ z, value ] ])), level => level === z ? value : level);
	};

	const swap = (a: number, b: number) => {
		change(copy => TacticalMapLogic.swapLevels(copy, a, b), level => level === a ? b : level === b ? a : level);
	};

	const setHidden = (z: number, hidden: boolean) => {
		change(copy => TacticalMapLogic.setLevelHidden(copy, z, hidden));
	};

	const deleteLevel = (z: number) => {
		const remaining = levels.filter(l => l !== z);
		// Looking at the deleted level: look at the nearest one left instead
		const nearest = [ ...remaining ].sort((a, b) => Math.abs(a - z) - Math.abs(b - z))[0];
		change(copy => TacticalMapLogic.deleteLevel(copy, z), level => level === z ? nearest : level);
	};

	const top = levels[levels.length - 1];
	const bottom = levels[0];

	return (
		<Modal
			toolbar={
				<Button icon={<PlusOutlined />} onClick={() => addLevel(top + LEVEL_SPACING)}>Add a level above</Button>
			}
			content={
				<div className='map-levels-modal'>
					{
						[ ...levels ].reverse().map((z, index, list) => {
							const above = index > 0 ? list[index - 1] : null;
							const below = index < list.length - 1 ? list[index + 1] : null;
							const count = TacticalMapLogic.getLevelMap(props.map, z).items.filter(i => i.type !== 'fog').length;
							const hidden = TacticalMapLogic.isLevelHidden(props.map, z);
							return (
								<div key={z} className={z === props.level ? 'map-level selected' : 'map-level'}>
									<div
										className='map-level-thumbnail'
										style={{ width: THUMBNAIL_WIDTH + 'px', height: THUMBNAIL_HEIGHT + 'px' }}
										title='Show this level'
										onClick={() => props.onSelectLevel(z)}
									>
										<div
											className='map-level-canvas'
											style={{ width: ((1 + boundaries.maxX - boundaries.minX) * size) + 'px', height: ((1 + boundaries.maxY - boundaries.minY) * size) + 'px' }}
										>
											<MapCanvas
												map={TacticalMapLogic.getLevelMap(props.map, z)}
												boundaries={boundaries}
												size={size}
												display={TacticalMapDisplayType.Thumbnail}
												otherLights={TacticalMapLogic.getLightFromOtherLevels(props.map, z)}
											/>
										</div>
									</div>
									<div className='map-level-details'>
										<TextInput
											placeholder={'Level ' + z}
											allowClear={true}
											value={(props.map.levels || []).find(l => l.z === z)?.name || ''}
											onChange={value => setName(z, value)}
										/>
										<div className='map-level-controls'>
											<NumberSpin
												// A level can move up or down, but not past the ones either side of it
												min={below === null ? undefined : below + 1}
												max={above === null ? undefined : above - 1}
												value={z}
												onChange={value => setHeight(z, value)}
											>
												<Field label='Height' value={z} />
											</NumberSpin>
											<Space.Compact>
												<Button disabled={above === null} icon={<ArrowUpOutlined />} title='Swap with the level above' onClick={() => swap(z, above!)} />
												<Button disabled={below === null} icon={<ArrowDownOutlined />} title='Swap with the level below' onClick={() => swap(z, below!)} />
											</Space.Compact>
											<Button
												icon={hidden ? <EyeInvisibleOutlined /> : <EyeOutlined />}
												title={hidden ? 'Hidden from players: click to show it to them' : 'Players can see this level: click to hide it from them'}
												onClick={() => setHidden(z, !hidden)}
											/>
											<DangerButton
												mode='icon'
												disabled={levels.length < 2}
												disabledMessage='A map has to have at least one level.'
												message={count > 0 ? `This removes everything on ${TacticalMapLogic.getLevelName(props.map, z)}, including any minis.` : undefined}
												onConfirm={() => deleteLevel(z)}
											/>
										</div>
										<div className='ds-text dimmed-text'>
											{count === 0 ? 'Empty' : `${count} ${count === 1 ? 'item' : 'items'}`}
											{hidden ? ' · Hidden from players, unless one of their minis is on it' : ''}
										</div>
									</div>
								</div>
							);
						})
					}
					<Button block={true} icon={<PlusOutlined />} onClick={() => addLevel(bottom - LEVEL_SPACING)}>Add a level below</Button>
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
