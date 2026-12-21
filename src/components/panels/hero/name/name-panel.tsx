import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroModalType } from '@/enums/hero-modal-type';
import { HeroToken } from '../../token/token';
import { ToolbarPanel } from '@/components/panels/hero/toolbar/toolbar-panel';
import { useIsSmall } from '@/hooks/use-is-small';

import './name-panel.scss';

interface Props {
	hero: Hero;
	onShowState: (type: HeroModalType) => void;
}

export const NamePanel = (props: Props) => {
	const isSmall = useIsSmall();

	return (
		<HeaderText
			className='name-panel'
			style={{ margin: '0 5px 10px 5px' }}
			level={isSmall ? 2 : 1}
			ribbon={<HeroToken hero={props.hero} size={isSmall ? 21 : 34} />}
			tags={props.hero.folder ? [ props.hero.folder ] : []}
			extra={
				<ToolbarPanel hero={props.hero} onShowState={props.onShowState} />
			}
		>
			<div className='hero-name' title={props.hero.name || undefined}>{props.hero.name || 'Unnamed Hero'}</div>
			{props.hero.class && props.hero.ancestry ? <div className='hero-identity'>{HeroLogic.getHeroDescription(props.hero)}</div> : null}
		</HeaderText>
	);
};
