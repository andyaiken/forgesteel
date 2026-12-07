import { Feature } from '@/models/feature';
import { FeatureEditPanel } from '@/components/panels/edit/feature-edit/feature-edit-panel';
import { Hero } from '@/models/hero';
import { InfoFeature } from '../feature';
import { Sourcebook } from '@/models/sourcebook';
import { Space } from 'antd';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

// Shared by the 'for controller' and 'for companion' features, which both wrap a single feature
interface WrapperData {
	feature: Feature;
}

interface InfoProps {
	data: WrapperData;
	feature: Feature;
	hero?: Hero;
	sourcebooks?: Sourcebook[];
}

export const InfoForController = (props: InfoProps) => {
	return (
		<InfoFeature feature={props.data.feature} />
	);
};

interface EditProps {
	data: WrapperData;
	sourcebooks: Sourcebook[];
	setData: (data: WrapperData) => void;
}

export const EditForController = (props: EditProps) => {
	const [ data, setData ] = useState<WrapperData>(Utils.copy(props.data));

	const setFeature = (value: Feature) => {
		const copy = Utils.copy(data);
		copy.feature = value;
		setData(copy);
		props.setData(copy);
	};

	return (
		<Space orientation='vertical' style={{ width: '100%' }}>
			<FeatureEditPanel
				feature={props.data.feature}
				sourcebooks={props.sourcebooks}
				onChange={setFeature}
			/>
		</Space>
	);
};
