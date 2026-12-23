import { CheckCircleFilled, CloseCircleFilled, EllipsisOutlined, ExclamationCircleFilled, LoadingOutlined } from '@ant-design/icons';
import { useChangeCount } from '@/hooks/use-change-count';

import './check-icon.scss';

interface Props {
	state?: 'pending' | 'success' | 'warning' | 'failure';
}

export const CheckIcon = (props: Props) => {
	switch (props.state) {
		case 'pending':
			return (
				<div className='check-icon pending'>
					<LoadingOutlined />
				</div>
			);
		case 'success':
			return (
				<div className='check-icon success'>
					<CheckCircleFilled />
				</div>
			);
		case 'warning':
			return (
				<div className='check-icon warning'>
					<ExclamationCircleFilled />
				</div>
			);
		case 'failure':
			return (
				<div className='check-icon failure'>
					<CloseCircleFilled />
				</div>
			);
		default:
			return (
				<div className='check-icon none'>
					<EllipsisOutlined />
				</div>
			);
	}
};

/**
 * A check icon that turns over to its new state when the state changes, so the change is seen.
 * It doesn't turn when it first appears. How much it moves follows the Motion option.
 */
export const TurningCheckIcon = (props: Props) => {
	const changes = useChangeCount(props.state);

	return (
		<span key={changes} className={changes > 0 ? 'check-icon-turning turned' : 'check-icon-turning'}>
			<CheckIcon state={props.state} />
		</span>
	);
};
