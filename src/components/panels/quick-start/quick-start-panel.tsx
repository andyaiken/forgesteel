import { Button, Popover, Space } from 'antd';
import { CommentOutlined, FieldTimeOutlined, FireOutlined, IdcardOutlined, UserAddOutlined } from '@ant-design/icons';
import { Sourcebook, SourcebookElementKind } from '@/models/sourcebook';
import { Collections } from '@/utils/collections';
import { Element } from '@/models/element';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { PregenData } from '@/data/pregen-data';
import { PregenInfo } from '@/components/panels/token/token';
import { PregenLogic } from '@/logic/pregen-logic';
import { ReactNode } from 'react';
import { SourcebookType } from '@/enums/sourcebook-type';
import { useOptions } from '@/contexts/data-context';

import './quick-start-panel.scss';

interface Props {
	sourcebooks: Sourcebook[];
	addHero: (folder: string) => void;
	importHero: (hero: Hero, folder: string) => void;
	createElement: (kind: SourcebookElementKind, sourcebookID: string, element: Element | null) => void;
}

export const QuickStartPanel = (props: Props) => {
	const options = useOptions();

	const homebrew = Collections.sort(props.sourcebooks.filter(sb => sb.type === SourcebookType.Homebrew), sb => sb.name);
	const sourcebookID = homebrew.length > 0 ? homebrew[0].id : '';

	const getTile = (icon: ReactNode, label: string, description: string, onClick?: () => void) => (
		<Button className='tall-button' block={true} onClick={onClick}>
			<div>
				<div className='quick-start-label'>
					{icon}
					<div>{label}</div>
				</div>
				<div className='subtext'>{description}</div>
			</div>
		</Button>
	);

	const pregens = (
		<Space orientation='vertical' style={{ width: '300px', maxHeight: '320px', overflowY: 'auto' }}>
			{
				PregenData.getPregens().map(p => (
					<Button
						key={p.id}
						className='container-button'
						block={true}
						onClick={() => props.importHero(PregenLogic.pregenToHero(p, props.sourcebooks, options), '')}
					>
						<PregenInfo pregen={p} />
					</Button>
				))
			}
		</Space>
	);

	return (
		<div className='quick-start-panel'>
			<HeaderText>Quick Start</HeaderText>
			<div className='quick-start-items tile-grid'>
				{getTile(<UserAddOutlined />, 'Create a Hero', 'Build a new hero', () => props.addHero(''))}
				<Popover trigger='click' placement='bottom' content={pregens}>
					{getTile(<IdcardOutlined />, 'Premade Hero', 'Start with a ready-made hero')}
				</Popover>
				{getTile(<FireOutlined />, 'Create an Encounter', 'Plan a combat encounter', () => props.createElement('encounter', sourcebookID, null))}
				{getTile(<FieldTimeOutlined />, 'Create a Montage', 'Plan a montage test', () => props.createElement('montage', sourcebookID, null))}
				{getTile(<CommentOutlined />, 'Create a Negotiation', 'Plan a social encounter', () => props.createElement('negotiation', sourcebookID, null))}
			</div>
		</div>
	);
};
