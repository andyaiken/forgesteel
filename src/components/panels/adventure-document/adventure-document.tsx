import { Adventure } from '@/models/adventure';
import { AdventureLogic } from '@/logic/adventure-logic';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Plot } from '@/models/plot';
import { PlotContentPanel } from '@/components/panels/elements/plot-panel/plot-panel';
import { Sourcebook } from '@/models/sourcebook';

import './adventure-document.scss';

interface Props {
	adventure: Adventure;
	sourcebooks: Sourcebook[];
}

// The whole adventure as one document, to be read (or printed) from start to finish: what it says about itself,
// then every plot point in turn, each numbered so that where it leads can be followed on paper as well as on screen
export const AdventureDocument = (props: Props) => {
	const entries = AdventureLogic.getReadingOrder(props.adventure.plot);
	const victories = AdventureLogic.getVictories(props.adventure, props.sourcebooks);

	const getSectionID = (plot: Plot) => `adventure-document-${plot.id}`;

	const getName = (plot: Plot) => plot.name || 'Unnamed Plot Point';

	const getNumber = (plot: Plot) => entries.find(e => e.plot.id === plot.id)?.number || '';

	const scrollTo = (plot: Plot) => {
		const section = document.getElementById(getSectionID(plot));
		if (section) {
			section.scrollIntoView({ behavior: 'smooth', block: 'start' });
		}
	};

	const getLinks = (plot: Plot) => {
		// Links run between the points of one plot, so they lead to points alongside this one
		const parent = AdventureLogic.getPlotPointParent(props.adventure.plot, plot.id);
		const links = plot.links
			.map(link => ({ link: link, target: parent ? parent.plots.find(p => p.id === link.plotID) : undefined }))
			.filter(l => !!l.target);

		if (links.length === 0) {
			return null;
		}

		return (
			<div className='adventure-document-links'>
				<div className='adventure-document-links-label'>Leads to</div>
				{
					links.map(l => {
						const target = l.target as Plot;
						return (
							<div key={l.link.id} className='adventure-document-link'>
								{l.link.label ? <span className='adventure-document-link-label'>{l.link.label}: </span> : null}
								<a onClick={() => scrollTo(target)}>
									{getNumber(target)} {getName(target)}
								</a>
							</div>
						);
					})
				}
			</div>
		);
	};

	return (
		<div className='adventure-document'>
			<HeaderText level={1}>{props.adventure.name || 'Unnamed Adventure'}</HeaderText>
			<Markdown text={props.adventure.description} />
			<div className='ds-text'>
				A <b>DRAW STEEL</b> adventure for <b>{props.adventure.party.count} heroes of level {props.adventure.party.level}</b>, containing <b>{victories} {victories === 1 ? 'victory' : 'victories'}</b>.
			</div>
			{
				props.adventure.introduction
					.filter(section => !!section.description)
					.map(section => (
						<div key={section.id} className='adventure-document-section'>
							<HeaderText>{section.name || 'Unnamed Section'}</HeaderText>
							<Markdown text={section.description} />
						</div>
					))
			}
			{
				entries.map(entry => (
					<div
						key={entry.plot.id}
						id={getSectionID(entry.plot)}
						className={`adventure-document-plot depth-${Math.min(entry.depth, 2)}`}
					>
						<HeaderText level={entry.depth === 0 ? 1 : 2}>
							<span className='adventure-document-number'>{entry.number}</span>
							{getName(entry.plot)}
						</HeaderText>
						<Markdown text={entry.plot.description} />
						{
							entry.plot.content.map(c => (
								<div key={c.id} className='plot-content-row'>
									<PlotContentPanel content={c} sourcebooks={props.sourcebooks} />
								</div>
							))
						}
						{
							!entry.plot.description && (entry.plot.content.length === 0) && (entry.plot.plots.length === 0) ?
								<div className='ds-text dimmed-text'>No details</div>
								: null
						}
						{getLinks(entry.plot)}
					</div>
				))
			}
		</div>
	);
};
