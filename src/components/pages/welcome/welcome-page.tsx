import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { Button, Divider, Space } from 'antd';
import { ButtonGroup, DropdownConfig } from '@/components/controls/button-group/button-group';
import { EllipsisOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { Sourcebook, SourcebookElementKind } from '@/models/sourcebook';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { Element } from '@/models/element';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Hero } from '@/models/hero';
import { QuickStartPanel } from '@/components/panels/quick-start/quick-start-panel';
import { RecentPanel } from '@/components/panels/recent/recent-panel';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useNavigation } from '@/hooks/use-navigation';

import './welcome-page.scss';

interface Props {
	sourcebooks: Sourcebook[];
	params: FooterParams;
	addHero: (folder: string) => void;
	importHero: (hero: Hero, folder: string) => void;
	createElement: (kind: SourcebookElementKind, sourcebookID: string, element: Element | null, then?: 'edit' | 'show') => void;
}

export const WelcomePage = (props: Props) => {
	const isSmall = useMediaQuery('(max-width: 1000px)');
	const navigation = useNavigation();

	const menu: DropdownConfig = {
		type: 'dropdown',
		icon: <EllipsisOutlined />,
		popover: (
			<Space orientation='vertical'>
				<Button block={true} type='text' onClick={() => navigation.goToHeroList()}>Heroes</Button>
				<Button block={true} type='text' onClick={() => navigation.goToLibrary('ancestry')}>Library</Button>
				<Button block={true} type='text' onClick={() => navigation.goToSession()}>Session</Button>
				<Divider size='small' />
				<Button block={true} type='text' onClick={() => navigation.goToBackup()}>Backup</Button>
				<Button block={true} type='text' onClick={() => navigation.goToClocktower()}>Clocktower</Button>
			</Space>
		)
	};

	return (
		<ErrorBoundary name='welcome-page'>
			<div className='welcome-page'>
				<AppHeader>
					<ButtonGroup buttons={[ menu ]} />
				</AppHeader>
				<ErrorBoundary>
					<div className={isSmall ? 'welcome-page-content compact' : 'welcome-page-content'}>
						<div className='welcome-column'>
							<div className='welcome-intro'>
								<div>
									<b>FORGE STEEL</b> is an app for <b>DRAW STEEL</b> players, directors, and content creators.
								</div>
								<div>
									New here? The help pages explain everything the app can do, and how to get started.
								</div>
								<Button type='primary' icon={<QuestionCircleOutlined />} onClick={() => navigation.goToHelp('welcome')}>Getting Started</Button>
								<Divider />
							</div>
							<RecentPanel sourcebooks={props.sourcebooks} />
							<QuickStartPanel
								sourcebooks={props.sourcebooks}
								addHero={props.addHero}
								importHero={props.importHero}
								createElement={props.createElement}
							/>
						</div>
					</div>
				</ErrorBoundary>
				<AppFooter
					page='welcome'
					hero={null}
					params={props.params}
				/>
			</div>
		</ErrorBoundary>
	);
};
