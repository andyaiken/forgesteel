import { AbilityCustomization, Hero } from '@/models/hero';
import { CSSProperties, useState } from 'react';
import { CopyOutlined, ThunderboltFilled, ThunderboltOutlined } from '@ant-design/icons';
import { HeaderTag, HeaderText } from '@/components/controls/header-text/header-text';
import { Pill, ResourcePill } from '@/components/controls/pill/pill';
import { AbilityLogic } from '@/logic/ability-logic';
import { AbilityPanel } from '@/components/panels/elements/ability-panel/ability-panel';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Feature } from '@/models/feature';
import { FeatureType } from '@/enums/feature-type';
import { Field } from '@/components/controls/field/field';
import { FollowerPanel } from '@/components/panels/elements/follower-panel/follower-panel';
import { InfoFeature } from '@/components/features/feature';
import { Markdown } from '@/components/controls/markdown/markdown';
import { PanelMode } from '@/enums/panel-mode';
import { Perk } from '@/models/perk';
import { SheetFormatter } from '@/logic/classic-sheet/sheet-formatter';
import { Sourcebook } from '@/models/sourcebook';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { SourcebookType } from '@/enums/sourcebook-type';
import { useClipboard } from '@/hooks/use-clipboard';
import { useOptions } from '@/contexts/data-context';

import './feature-panel.scss';

interface Props {
	feature: Feature | Perk;
	source?: string;
	cost?: number | 'signature';
	repeatable?: boolean;
	hero?: Hero;
	sourcebooks?: Sourcebook[];
	mode?: PanelMode;
	style?: CSSProperties;
}

export const FeaturePanel = (props: Props) => {
	const [ autoCalc, setAutoCalc ] = useState<boolean>(true);
	const options = useOptions();
	const clipboard = useClipboard();

	const getTags = () => {
		const tags: HeaderTag[] = [];

		const list = (props.feature as Perk).list;
		if (list !== undefined) {
			if (props.sourcebooks && (props.sourcebooks.length > 0)) {
				const sourcebook = SourcebookLogic.getPerkSourcebook(props.sourcebooks, props.feature as Perk);
				if (sourcebook && (sourcebook.type !== SourcebookType.Official)) {
					tags.push({ label: sourcebook.type, title: sourcebook.name });
				}
			}

			tags.push(list);
		}

		if (props.source) {
			tags.push(props.source);
		}

		if (props.feature.type === FeatureType.AddOn) {
			tags.push(props.feature.data.category);
		}

		if (props.feature.type === FeatureType.HeroicResource) {
			switch (props.feature.data.type) {
				case 'heroic':
					tags.push('Heroic Resource');
					break;
				case 'epic':
					tags.push('Epic Resource');
					break;
			}
		}

		if ((props.feature.type === FeatureType.Malice) || (props.feature.type === FeatureType.MaliceAbility)) {
			if (props.feature.data.echelon > 1) {
				tags.push(`Echelon ${props.feature.data.echelon}`);
			}
		}

		if (props.feature.type === FeatureType.TaggedFeature) {
			tags.push(props.feature.data.tag);
		}

		return tags;
	};

	const autoCalcAvailable = () => {
		if (props.feature.type !== FeatureType.Ability) {
			return false;
		}

		let customization: AbilityCustomization | null = null;
		if (props.hero) {
			customization = props.hero.abilityCustomizations.find(ac => ac.abilityID === props.feature.id) || null;
		}

		const text = customization?.description || props.feature.description;
		return AbilityLogic.getTextEffect(text, props.hero) !== text;
	};

	if ((props.feature.type === FeatureType.Ability) || (props.feature.type === FeatureType.MaliceAbility)) {
		return (
			<AbilityPanel
				ability={props.feature.data.ability}
				hero={props.hero}
				cost={props.cost}
				repeatable={props.repeatable}
				mode={PanelMode.Full}
				tags={getTags()}
				style={props.style}
			/>
		);
	}

	if (props.feature.type === FeatureType.AncestryFeatureChoice) {
		if (props.feature.data.selected) {
			return (
				<FeaturePanel feature={props.feature.data.selected} style={props.style} />
			);
		}
	}

	if (props.feature.type === FeatureType.Follower) {
		return (
			<FollowerPanel follower={props.feature.data.follower} mode={PanelMode.Full} />
		);
	}

	let customization: AbilityCustomization | null = null;
	if (props.hero) {
		customization = props.hero.abilityCustomizations.find(ac => ac.abilityID === props.feature.id) || null;
	}

	return (
		<ErrorBoundary>
			<div className={props.mode === PanelMode.Full ? 'feature-panel' : 'feature-panel compact'} id={props.mode === PanelMode.Full ? SheetFormatter.getPageId('feature', props.feature.id) : undefined} style={props.style}>
				<HeaderText
					ribbon={
						props.cost === 'signature' ?
							<Pill>Signature</Pill>
							:
							props.cost ?
								<ResourcePill value={props.cost} repeatable={props.repeatable} />
								: null
					}
					tags={getTags()}
					extra={
						<ButtonGroup
							buttons={[
								autoCalcAvailable() ?
									{
										type: 'button',
										icon: autoCalc ? <ThunderboltFilled style={{ color: 'var(--fs-accent)' }} /> : <ThunderboltOutlined />,
										tooltip: 'Auto-calculate damage, potency, etc',
										onClick: () => setAutoCalc(!autoCalc)
									}
									: null,
								options.showClipboardOptions ?
									{ type: 'button', icon: <CopyOutlined />, tooltip: 'Copy Feature', onClick: () => clipboard.setData(props.feature) }
									: null
							]}
						/>
					}
				>
					{customization?.name || props.feature.name || 'Unnamed Feature'}
				</HeaderText>
				<Markdown
					text={AbilityLogic.getTextEffect(customization?.description || props.feature.description, autoCalc ? props.hero : undefined)}
				/>
				{
					props.mode === PanelMode.Full ?
						<InfoFeature
							feature={props.feature}
							hero={props.hero}
							sourcebooks={props.sourcebooks}
						/>
						: null
				}
				{
					customization && customization.notes ?
						<Field
							label='Notes'
							value={<Markdown text={customization.notes} useSpan={true} />}
						/>
						: null
				}
			</div>
		</ErrorBoundary>
	);
};
