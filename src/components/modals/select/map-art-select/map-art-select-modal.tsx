import { MapArtCategory, MapArtPreview } from '@/components/panels/elements/tactical-map-panel/map-art-preview/map-art-preview';
import { Empty } from '@/components/controls/empty/empty';
import { Modal } from '@/components/modals/modal/modal';
import { SearchBox } from '@/components/controls/text-input/text-input';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

import './map-art-select-modal.scss';

interface Props {
	category: MapArtCategory;
	options: { value: string, label: string }[];
	selected?: string;
	onClose: () => void;
	onSelect: (value: string) => void;
}

// Picks a floor, wall, furniture piece or sticker from a grid of previews
export const MapArtSelectModal = (props: Props) => {
	const [ searchTerm, setSearchTerm ] = useState<string>('');

	const options = props.options.filter(o => Utils.textMatches([ o.label ], searchTerm));

	return (
		<Modal
			toolbar={
				<SearchBox searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
			}
			content={
				<div className='map-art-select-modal'>
					<div className='map-art-grid'>
						{
							options.map(o => (
								<div
									key={o.value}
									className={o.value === props.selected ? 'map-art-option selected' : 'map-art-option'}
									onClick={() => props.onSelect(o.value)}
								>
									<MapArtPreview category={props.category} value={o.value} width={120} />
									<div className='map-art-label ds-text'>{o.label}</div>
								</div>
							))
						}
					</div>
					{
						options.length === 0 ?
							<Empty />
							: null
					}
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
