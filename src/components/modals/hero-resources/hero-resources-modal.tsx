import { Hero } from '@/models/hero';
import { HeroResourcesPanel } from '@/components/panels/hero-resources/hero-resources-panel';
import { Modal } from '@/components/modals/modal/modal';
import { Sourcebook } from '@/models/sourcebook';

import './hero-resources-modal.scss';

interface Props {
	hero: Hero;
	sourcebooks: Sourcebook[];
	onClose: () => void;
	onChange: (hero: Hero) => void;
}

export const HeroResourcesModal = (props: Props) => {
	return (
		<Modal
			content={
				<div className='hero-resources-modal'>
					<HeroResourcesPanel hero={props.hero} sourcebooks={props.sourcebooks} onChange={props.onChange} />
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
