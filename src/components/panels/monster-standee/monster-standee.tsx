import { KeyboardEvent, useEffect, useRef, useState } from 'react';
import { MonsterRoleType } from '@/enums/monster-role-type';
import type { StandeeScene } from '@/components/panels/monster-standee/standee-scene';
import { useMotion } from '@/hooks/use-motion';
import { useOptions } from '@/contexts/data-context';

import './monster-standee.scss';

interface Props {
	picture: string;
	role: MonsterRoleType;
}

/**
 * A monster's portrait as a paper standee, on a base in the colour of its role. It can be dragged round, and at full motion it turns slowly by itself.
 * If it can't be drawn (there's no 3D, or the portrait can't be read), the portrait is shown as a plain picture.
 */
export const MonsterStandee = (props: Props) => {
	const stageRef = useRef<HTMLDivElement>(null);
	const sceneRef = useRef<StandeeScene | null>(null);
	// The picture that's standing, and the one that couldn't be
	const [ standing, setStanding ] = useState<string | null>(null);
	const [ failed, setFailed ] = useState<string | null>(null);
	const motion = useMotion(useOptions().motion);

	useEffect(() => {
		let scene: StandeeScene | null = null;
		let gone = false;

		// (The 3D code is large, so it's fetched only when there's a standee to show)
		import('@/components/panels/monster-standee/standee-scene')
			.then(async module => {
				if (gone || !stageRef.current) {
					return;
				}
				scene = new module.StandeeScene(stageRef.current);
				await scene.load(props.picture);
				if (!gone) {
					sceneRef.current = scene;
					setStanding(props.picture);
				}
			})
			.catch(ex => {
				scene?.dispose();
				scene = null;
				if (!gone) {
					console.error(ex);
					setFailed(props.picture);
				}
			});

		return () => {
			gone = true;
			sceneRef.current = null;
			scene?.dispose();
		};
	}, [ props.picture ]);

	useEffect(() => {
		sceneRef.current?.setRole(props.role);
	}, [ props.role, standing ]);

	useEffect(() => {
		sceneRef.current?.setTurning(motion === 'full');
	}, [ motion, standing ]);

	const onKeyDown = (e: KeyboardEvent) => {
		if ((e.key === 'ArrowLeft') || (e.key === 'ArrowRight')) {
			e.preventDefault();
			sceneRef.current?.turnBy(e.key === 'ArrowLeft' ? -0.3 : 0.3);
		}
	};

	if (failed === props.picture) {
		return <img className='monster-standee-picture' src={props.picture} alt='Portrait' />;
	}

	return (
		<div
			ref={stageRef}
			className={standing === props.picture ? 'monster-standee standing' : 'monster-standee'}
			role='img'
			aria-label='The portrait as a standee. The left and right arrow keys turn it.'
			title='Drag to turn'
			tabIndex={0}
			onKeyDown={onKeyDown}
		/>
	);
};
