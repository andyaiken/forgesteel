import { Button, Drawer, Select, Space } from 'antd';
import { CloseOutlined, InfoCircleOutlined, LinkOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { RegionMapLinkTarget, RegionMapLogic } from '@/logic/region-map-logic';
import { RegionMapPinLink, RegionMapPinLinkKind } from '@/models/region-map';
import { Sourcebook, SourcebookElementKind } from '@/models/sourcebook';
import { AdventureLogic } from '@/logic/adventure-logic';
import { Element } from '@/models/element';
import { ElementModal } from '@/components/modals/element/element-modal';
import { Modal } from '@/components/modals/modal/modal';
import { PanelMode } from '@/enums/panel-mode';
import { Plot } from '@/models/plot';
import { PlotContentIcon } from '@/components/controls/plot-content-icon/plot-content-icon';
import { PlotPanel } from '@/components/panels/elements/plot-panel/plot-panel';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

interface Props {
	links: RegionMapPinLink[];
	editing: boolean;
	sourcebooks: Sourcebook[];
	// Set in the library's editor, where nothing may lead away from the page (as that would lose unsaved changes)
	preview?: boolean;
	onChange: (links: RegionMapPinLink[]) => void;
	// Where an encounter, montage, negotiation or tactical map can be started (in the session, or from the library)
	onStart?: (kind: SourcebookElementKind, element: Element) => void;
}

/**
 * The plot points, encounters and so on linked to a place on a regional map: the director can look at them, or start them, from the place.
 */
export const RegionMapPinLinks = (props: Props) => {
	const [ adding, setAdding ] = useState<boolean>(false);
	const [ addKind, setAddKind ] = useState<RegionMapPinLinkKind>('plot-point');
	// What's being looked at in the drawer: a plot point (which can lead to others in its adventure) or another element
	const [ shown, setShown ] = useState<RegionMapLinkTarget | null>(null);

	const start = (kind: SourcebookElementKind, element: Element) => {
		setShown(null);
		props.onStart?.(kind, element);
	};

	const addLink = (option: { contentID: string, adventureID?: string }) => {
		const link: RegionMapPinLink = {
			id: Utils.guid(),
			kind: addKind,
			contentID: option.contentID,
			adventureID: option.adventureID
		};
		props.onChange([ ...props.links, link ]);
		setAdding(false);
	};

	const removeLink = (link: RegionMapPinLink) => {
		props.onChange(props.links.filter(l => l.id !== link.id));
	};

	const getLink = (link: RegionMapPinLink) => {
		const target = RegionMapLogic.getLinkTarget(link, props.sourcebooks);
		const iconKind = link.kind === 'plot-point' ? 'adventure' : link.kind;

		return (
			<div key={link.id} className={target ? 'region-map-pin-link' : 'region-map-pin-link missing'}>
				<PlotContentIcon kind={iconKind} />
				<div className='region-map-pin-link-name'>
					{target ? target.name : `This ${RegionMapLogic.getLinkKindName(link.kind).toLowerCase()} can't be found`}
				</div>
				{
					target && (target.kind !== 'tactical-map') ?
						<Button type='text' size='small' title='Info' icon={<InfoCircleOutlined />} onClick={() => setShown(target)} />
						: null
				}
				{
					target && (target.kind !== 'plot-point') && props.onStart ?
						<Button type='text' size='small' title='Start' icon={<PlayCircleOutlined />} onClick={() => start(target.kind, target.element)} />
						: null
				}
				{
					props.editing ?
						<Button type='text' size='small' title='Remove link' icon={<CloseOutlined />} onClick={() => removeLink(link)} />
						: null
				}
			</div>
		);
	};

	const getAdder = () => {
		if (!props.editing) {
			return null;
		}

		if (!adding) {
			return <Button block={true} icon={<LinkOutlined />} onClick={() => setAdding(true)}>Link to...</Button>;
		}

		const linked = props.links.filter(l => l.kind === addKind).map(l => l.contentID);
		const options = RegionMapLogic.getLinkOptions(addKind, props.sourcebooks).filter(o => !linked.includes(o.contentID));

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<Select
					style={{ width: '100%' }}
					options={[ ...RegionMapLogic.linkKinds ].sort((a, b) => a.label.localeCompare(b.label))}
					optionRender={option => <div className='ds-text'>{option.data.label}</div>}
					value={addKind}
					onChange={value => setAddKind(value as RegionMapPinLinkKind)}
				/>
				<Select
					key={addKind}
					style={{ width: '100%' }}
					placeholder={options.length === 0 ? 'There\'s nothing to link to' : `Choose a${addKind === 'encounter' ? 'n' : ''} ${RegionMapLogic.getLinkKindName(addKind).toLowerCase()}`}
					disabled={options.length === 0}
					showSearch={{ optionFilterProp: 'label' }}
					options={options.map(o => ({ value: o.contentID, label: o.label })).sort((a, b) => a.label.localeCompare(b.label))}
					optionRender={option => <div className='ds-text'>{option.data.label}</div>}
					value={null}
					onChange={id => {
						const option = options.find(o => o.contentID === id);
						if (option) {
							addLink(option);
						}
					}}
				/>
				<Button block={true} onClick={() => setAdding(false)}>Cancel</Button>
			</Space>
		);
	};

	const getShown = () => {
		if (!shown) {
			return null;
		}

		if (shown.kind === 'plot-point') {
			// Moving between plot points stays in the drawer
			const showPlot = (plot: Plot) => setShown({ kind: 'plot-point', name: RegionMapLogic.getPlotPointName(shown.adventure, plot), adventure: shown.adventure, plot: plot });
			const path = AdventureLogic.getPath(shown.adventure.plot, shown.plot.id);
			return (
				<Modal
					content={
						<div style={{ padding: '0 20px' }}>
							{
								path.length > 1 ?
									<div className='ds-text dimmed-text' style={{ marginTop: '10px' }}>{path.slice(0, -1).map(p => p.id === shown.adventure.plot.id ? (shown.adventure.name || 'Unnamed Adventure') : (p.name || 'Unnamed Plot Point')).join(' › ')}</div>
									: null
							}
							<PlotPanel
								plot={shown.plot}
								adventure={shown.adventure}
								sourcebooks={props.sourcebooks}
								mode={PanelMode.Full}
								preview={props.preview}
								onSelect={showPlot}
								onStart={props.onStart ? (kind, element) => start(kind, element) : undefined}
							/>
						</div>
					}
					onClose={() => setShown(null)}
				/>
			);
		}

		return (
			<ElementModal
				category={shown.kind}
				element={shown.element}
				sourcebooks={props.sourcebooks}
				preview={props.preview}
				onClose={() => setShown(null)}
			/>
		);
	};

	if (!props.editing && (props.links.length === 0)) {
		return null;
	}

	return (
		<div className='region-map-pin-links'>
			<div className='ds-text bold-text'>Linked</div>
			{props.links.length === 0 ? <div className='ds-text dimmed-text'>Link a plot point, encounter, montage, negotiation or tactical map that happens here.</div> : null}
			{props.links.map(getLink)}
			{getAdder()}
			<Drawer open={!!shown} onClose={() => setShown(null)} closeIcon={null} size={500}>
				{getShown()}
			</Drawer>
		</div>
	);
};
