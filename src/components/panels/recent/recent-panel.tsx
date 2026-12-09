import { useHeroes, useHiddenSourcebookIDs } from '@/contexts/data-context';
import { BookOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import { Format } from '@/utils/format';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroToken } from '@/components/panels/token/token';
import { RecentLogic } from '@/logic/recent-logic';
import { Sourcebook } from '@/models/sourcebook';
import { useNavigation } from '@/hooks/use-navigation';

import './recent-panel.scss';

interface Props {
	sourcebooks: Sourcebook[];
}

export const RecentPanel = (props: Props) => {
	const navigation = useNavigation();
	const heroes = useHeroes();
	const hiddenSourcebookIDs = useHiddenSourcebookIDs();

	const items = RecentLogic.getItems(heroes, props.sourcebooks.filter(sb => !hiddenSourcebookIDs.includes(sb.id)));
	if (items.length === 0) {
		return null;
	}

	return (
		<div className='recent-panel'>
			<HeaderText>Recently Viewed</HeaderText>
			<div className='recent-items tile-grid'>
				{
					items.map(item => item.type === 'hero' ?
						<Button
							key={`hero-${item.hero.id}`}
							className='tall-button'
							block={true}
							onClick={() => navigation.goToHeroView(item.hero.id)}
						>
							<div>
								<div className='recent-label'>
									<HeroToken hero={item.hero} size={20} />
									<div>{item.hero.name || 'Unnamed Hero'}</div>
								</div>
								<div className='subtext'>{HeroLogic.getHeroDescription(item.hero) || 'Hero'}</div>
							</div>
						</Button>
						:
						<Button
							key={`${item.kind}-${item.element.id}`}
							className='tall-button'
							block={true}
							onClick={() => navigation.goToLibrary(item.kind, item.element.id)}
						>
							<div>
								<div className='recent-label'>
									<div className='recent-element-icon'><BookOutlined /></div>
									<div>{item.element.name || `Unnamed ${Format.capitalize(item.kind, '-')}`}</div>
								</div>
								<div className='subtext'>{Format.capitalize(item.kind, '-')}</div>
							</div>
						</Button>
					)
				}
			</div>
		</div>
	);
};
