import { EllipsisOutlined } from '@ant-design/icons';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroModalType } from '@/enums/hero-modal-type';
import { Menu } from 'antd';

import './toolbar-panel.scss';

interface Props {
	hero: Hero;
	onShowState: (type: HeroModalType) => void;
}

// The hero's tools: each opens one of the hero's modals. Whatever doesn't fit is folded into a '...' at the end
export const ToolbarPanel = (props: Props) => {
	// Short names, as there's a row of them; the modal each opens has its full name
	const getLabel = (type: HeroModalType) => {
		switch (type) {
			case HeroModalType.Respite:
				return 'Respite';
			case HeroModalType.Settings:
				return 'Options';
		}

		return type;
	};

	return (
		<Menu
			className='hero-toolbar-panel'
			mode='horizontal'
			items={
				[
					HeroModalType.Resources,
					HeroModalType.Vitals,
					HeroModalType.Inventory,
					HeroModalType.Projects,
					HeroModalType.Titles,
					HeroModalType.Notes,
					(HeroLogic.getConditionalFeatures(props.hero).length > 0 || HeroLogic.hasSelectableKitDamageBonuses(props.hero)) ? HeroModalType.Conditional : null,
					HeroModalType.Respite,
					HeroModalType.Customize,
					HeroModalType.Settings
				]
					.filter(item => item !== null)
					.map(a => ({ key: a, label: getLabel(a) }))
			}
			onClick={item => props.onShowState(item.key as HeroModalType)}
			selectable={false}
			overflowedIndicator={<EllipsisOutlined />}
		/>
	);
};
