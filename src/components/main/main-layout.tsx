import { ReactNode, useEffect, useState } from 'react';
import { CountingHoldContext } from '@/components/controls/counting-number/counting-number';
import { Drawer } from 'antd';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { Outlet } from 'react-router';
import { useMotion } from '@/hooks/use-motion';
import { useOptions } from '@/contexts/data-context';

interface Props {
	drawer: ReactNode;
	setDrawer: React.Dispatch<React.SetStateAction<ReactNode>>;
}

export const MainLayout = (props: Props) => {
	const options = useOptions();
	const motion = useMotion(options.motion);

	// While the drawer covers the page, what's on the page waits to show a change, so that the change is seen when the page is back in view
	const covered = props.drawer !== null;
	// ... and for a moment longer, while the drawer slides away
	const [ lingering, setLingering ] = useState(false);
	if (covered && !lingering) {
		setLingering(true);
	}
	useEffect(() => {
		if (covered || !lingering) {
			return;
		}
		const timer = setTimeout(() => setLingering(false), 300);
		return () => clearTimeout(timer);
	}, [ covered, lingering ]);
	const held = (motion !== 'off') && (covered || lingering);

	return (
		<ErrorBoundary name='main-layout'>
			<div className='main'>
				<CountingHoldContext value={held}>
					<Outlet />
				</CountingHoldContext>
			</div>
			<Drawer open={props.drawer !== null} onClose={() => props.setDrawer(null)} closeIcon={null} size={500}>
				{props.drawer}
			</Drawer>
		</ErrorBoundary>
	);
};
