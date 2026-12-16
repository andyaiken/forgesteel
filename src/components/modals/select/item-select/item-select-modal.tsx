import { Button, Divider, Space } from 'antd';
import { Analytics } from '@/utils/analytics';
import { Empty } from '@/components/controls/empty/empty';
import { Expander } from '@/components/controls/expander/expander';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { ImbuedItemData } from '@/data/items/imbued-item-data';
import { Item } from '@/models/item';
import { ItemPanel } from '@/components/panels/elements/item-panel/item-panel';
import { ItemType } from '@/enums/item-type';
import { Modal } from '@/components/modals/modal/modal';
import { PanelMode } from '@/enums/panel-mode';
import { PlusOutlined } from '@ant-design/icons';
import { SearchBox } from '@/components/controls/text-input/text-input';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { Toggle } from '@/components/controls/toggle/toggle';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

import './item-select-modal.scss';

interface Props {
	types: ItemType[];
	sourcebooks: Sourcebook[];
	/** The hero choosing, if any; without one, every item is shown, whoever can use it */
	hero?: Hero;
	onClose: () => void;
	onSelect: (item: Item) => void;
	onCustomize?: () => void;
}

export const ItemSelectModal = (props: Props) => {
	const [ searchTerm, setSearchTerm ] = useState<string>('');
	const [ showUsableOnly, setShowUsableOnly ] = useState<boolean>(true);
	const [ showTypes, setShowTypes ] = useState<{ [ type: string ]: boolean }>(() => {
		const types: { [ type: string ]: boolean } = {};
		props.types.forEach(type => {
			types[type] = true;
		});
		return types;
	});

	const setShowEverything = (value: boolean) => {
		const types = { ...showTypes };
		props.types.forEach(type => {
			types[type] = value;
		});
		setShowTypes(types);
	};

	const onSelect = (item: Item) => {
		Analytics.logElementSelected(item, 'Item');
		props.onSelect(item);
	};

	const items = [ ...SourcebookLogic.getItems(props.sourcebooks), ImbuedItemData.imbuedArmor, ImbuedItemData.imbuedImplement, ImbuedItemData.imbuedWeapon ]
		.filter(item => props.types.includes(item.type))
		.filter(item => !showUsableOnly || !props.hero || HeroLogic.canUseItem(props.hero, item))
		.filter(item => showTypes[item.type])
		.filter(item => Utils.textMatches([
			item.name,
			item.description,
			...item.keywords,
			...item.featuresByLevel.flatMap(lvl => lvl.features.map(f => f.name))
		], searchTerm));

	return (
		<Modal
			toolbar={
				<SearchBox searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
			}
			content={
				<div className='item-select-modal'>
					<Space orientation='vertical' style={{ width: '100%' }}>
						<Expander title='Filter'>
							<div className='item-type-filter-panel'>
								{
									props.types.length > 1 ?
										<>
											<Toggle label='Show everything' value={props.types.every(t => showTypes[t])} onChange={setShowEverything} />
											<Divider />
											{
												props.types.map(type => (
													<Toggle
														key={type}
														label={type}
														value={showTypes[type]}
														onChange={value => {
															const newTypes = { ...showTypes };
															newTypes[type] = value;
															setShowTypes(newTypes);
														}}
													/>
												))
											}
											<Divider />
										</>
										: null
								}
								{
									props.hero ?
										<Toggle label='Only show items you can use' value={showUsableOnly} onChange={setShowUsableOnly} />
										: null
								}
							</div>
						</Expander>
						<Divider />
						{
							items.map(item => (
								<Expander
									key={item.id}
									title={item.name}
									tags={[ item.type ]}
									extra={[
										<Button
											key='select'
											type='text'
											title='Select'
											icon={<PlusOutlined />}
											onClick={() => onSelect(item)}
										/>
									]}
								>
									<ItemPanel item={item} sourcebooks={props.sourcebooks} wielder={props.hero} mode={PanelMode.Full} />
								</Expander>
							))
						}
						{
							items.length === 0 ?
								props.onCustomize ?
									<div>
										<p>
											Can't find what you're looking for? It might be in a sourcebook that your hero doesn't have access to.
										</p>
										<Button block={true} onClick={props.onCustomize}>
											Click here to change your hero's sourcebooks
										</Button>
									</div>
									:
									<Empty text='Not found' />
								: null
						}
					</Space>
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
