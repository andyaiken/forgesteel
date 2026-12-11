import { CSSProperties, useState } from 'react';
import { HeaderTag, HeaderText } from '@/components/controls/header-text/header-text';
import { AbilityPanel } from '@/components/panels/elements/ability-panel/ability-panel';
import { Collections } from '@/utils/collections';
import { Empty } from '@/components/controls/empty/empty';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Expander } from '@/components/controls/expander/expander';
import { FeaturePanel } from '@/components/panels/elements/feature-panel/feature-panel';
import { Field } from '@/components/controls/field/field';
import { Hero } from '@/models/hero';
import { Markdown } from '@/components/controls/markdown/markdown';
import { PanelMode } from '@/enums/panel-mode';
import { Segmented } from 'antd';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { SheetFormatter } from '@/logic/classic-sheet/sheet-formatter';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { SourcebookType } from '@/enums/sourcebook-type';
import { SubClass } from '@/models/subclass';

import './subclass-panel.scss';

interface Props {
	subclass: SubClass;
	sourcebooks: Sourcebook[];
	hero?: Hero;
	mode?: PanelMode;
	style?: CSSProperties;
}

export const SubclassPanel = (props: Props) => {
	const [ page, setPage ] = useState<string>('overview');

	const heroClass = SourcebookLogic.getClasses(props.sourcebooks).find(c => c.id === props.subclass.classID);

	const getOverview = () => {
		return (
			<Markdown text={props.subclass.description} />
		);
	};

	const getFeatures = () => {
		return (
			<div className='subclass-features-list'>
				{
					props.subclass.featuresByLevel.filter(lvl => lvl.features.length > 0).map(lvl => {
						return (
							<Expander
								key={lvl.level}
								title={
									<Field
										label={`Level ${lvl.level.toString()}`}
										value={lvl.features.map(f => f.name).join(', ')}
									/>
								}
							>
								{
									...lvl.features.map(f =>
										<FeaturePanel key={f.id} feature={f} hero={props.hero} sourcebooks={props.sourcebooks} mode={PanelMode.Full} />
									)
								}
							</Expander>
						);
					})
				}
			</div>
		);
	};

	const getAbilities = () => {
		const costs = Collections.distinct(
			props.subclass.abilities
				.map(a => a.cost)
				.filter(c => c !== 'signature')
				.sort((a, b) => a - b),
			x => x
		);

		return (
			<div className='subclass-abilities-list'>
				{
					[ 'signature', ...costs ].map(cost => {
						const abilities = props.subclass.abilities.filter(a => a.cost === cost);
						if (abilities.length === 0) {
							return null;
						}
						return (
							<Expander key={cost} title={cost === 'signature' ? 'Signature Abilities' : `${cost}pt Abilities`}>
								<div className='subclass-abilities-grid'>
									{
										abilities.map(a => (
											<SelectablePanel key={a.id}>
												<AbilityPanel ability={a} hero={props.hero} mode={PanelMode.Full} />
											</SelectablePanel>
										))
									}
								</div>
							</Expander>
						);
					})
				}
				{props.subclass.abilities.length === 0 ? <Empty /> : null}
			</div>
		);
	};

	const getContent = () => {
		let content = null;
		switch (page) {
			case 'overview':
				content = getOverview();
				break;
			case 'features':
				content = getFeatures();
				break;
			case 'abilities':
				content = getAbilities();
				break;
		}

		const pages = [
			{ value: 'overview', label: 'Overview' },
			{ value: 'features', label: 'Features' }
		];

		if (props.subclass.abilities.length > 0) {
			pages.push({ value: 'abilities', label: 'Abilities' });
		}

		return (
			<>
				<Segmented
					style={{ marginBottom: '20px' }}
					block={true}
					options={pages}
					value={page}
					onChange={setPage}
					onClick={e => e.stopPropagation()}
				/>
				{content}
			</>
		);
	};

	const tags: HeaderTag[] = [];
	if (heroClass) {
		tags.push(heroClass.name);
	}
	if (props.sourcebooks.length > 0) {
		const sourcebook = SourcebookLogic.getSubclassSourcebook(props.sourcebooks, props.subclass);
		if (sourcebook && (sourcebook.type !== SourcebookType.Official)) {
			tags.push({ label: sourcebook.type, title: sourcebook.name });
		}
	}

	if (props.mode !== PanelMode.Full) {
		return (
			<div className='subclass-panel compact'>
				<HeaderText level={1} tags={tags}>
					{props.subclass.name || 'Unnamed Subclass'}
				</HeaderText>
				<Markdown text={props.subclass.description} />
			</div>
		);
	}

	return (
		<ErrorBoundary>
			<div className='subclass-panel' id={SheetFormatter.getPageId('subclass', props.subclass.id)} style={props.style}>
				<HeaderText level={1} tags={tags}>
					{props.subclass.name || 'Unnamed Subclass'}
				</HeaderText>
				{getContent()}
			</div>
		</ErrorBoundary>
	);
};
