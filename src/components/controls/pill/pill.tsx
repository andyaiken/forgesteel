import { CSSProperties, ReactNode } from 'react';
import { useChangeCount } from '@/hooks/use-change-count';

import './pill.scss';

interface Props {
	className?: string;
	style?: CSSProperties;
	children?: ReactNode;
}

export const Pill = (props: Props) => (
	<span className={`pill ${props.className || ''}`} style={props.style}>
		{props.children}
	</span>
);

interface ResourcePillProps {
	value: ReactNode;
	repeatable?: boolean;
	satisfied?: boolean;
	units?: string;
	style?: CSSProperties;
}

export const ResourcePill = (props: ResourcePillProps) => {
	// Whether it has just become affordable (or stopped being), while it's been on the page
	const changes = useChangeCount(!!props.satisfied);

	return (
		<Pill key={changes} className={props.satisfied ? ((changes > 0) ? 'satisfied ignited' : 'satisfied') : undefined} style={props.style}>
			{props.value}{props.units ?? (props.value === 1 ? 'pt' : 'pts')}
			{props.repeatable ? '+' : null}
		</Pill>
	);
};
