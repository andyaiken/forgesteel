import { Button, Divider, Drawer, Space } from 'antd';
import { CaretDownOutlined, CaretUpOutlined, EyeInvisibleOutlined, EyeOutlined, PlusOutlined } from '@ant-design/icons';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Collections } from '@/utils/collections';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { Empty } from '@/components/controls/empty/empty';
import { Expander } from '@/components/controls/expander/expander';
import { FactoryLogic } from '@/logic/factory-logic';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Hero } from '@/models/hero';
import { HeroLogic } from '@/logic/hero-logic';
import { Item } from '@/models/item';
import { Modal } from '@/components/modals/modal/modal';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { PanelMode } from '@/enums/panel-mode';
import { Project } from '@/models/project';
import { ProjectLogic } from '@/logic/project-logic';
import { ProjectPanel } from '@/components/panels/elements/project-panel/project-panel';
import { ProjectSelectModal } from '@/components/modals/select/project-select/project-select-modal';
import { RollModifierPanel } from '@/components/panels/roll-modifier-panel/roll-modifier-panel';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { Sourcebook } from '@/models/sourcebook';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

import './hero-projects-modal.scss';

interface Props {
	hero: Hero;
	sourcebooks: Sourcebook[];
	onClose: () => void;
	onChange: (hero: Hero) => void;
	onCustomize: () => void;
}

export const HeroProjectsModal = (props: Props) => {
	const [ hero, setHero ] = useState<Hero>(Utils.copy(props.hero));
	const [ projectsVisible, setProjectsVisible ] = useState<boolean>(false);
	// Project points are out of the way until the hero has some
	const [ pointsVisible, setPointsVisible ] = useState<boolean>(() => HeroLogic.getProjectPoints(props.hero) > 0);

	const setProjectPoints = (value: number) => {
		const copy = Utils.copy(hero);
		copy.state.projectPoints = value;
		setHero(copy);
		props.onChange(copy);
	};

	const addProject = (project: Project) => {
		const projectCopy = Utils.copy(project);
		projectCopy.progress = FactoryLogic.createProjectProgress();

		const copy = Utils.copy(hero);
		copy.state.projects.push(projectCopy);
		setHero(copy);
		setProjectsVisible(false);
		props.onChange(copy);
	};

	const changeProject = (project: Project) => {
		const copy = Utils.copy(hero);
		const index = copy.state.projects.findIndex(p => p.id === project.id);
		copy.state.projects[index] = project;
		setHero(copy);
		props.onChange(copy);
	};

	const moveProject = (project: Project, direction: 'up' | 'down') => {
		const copy = Utils.copy(hero);
		const index = copy.state.projects.findIndex(p => p.id === project.id);
		copy.state.projects = Collections.move(copy.state.projects, index, direction);
		setHero(copy);
		props.onChange(copy);
	};

	const deleteProject = (project: Project) => {
		const copy = Utils.copy(hero);
		copy.state.projects = copy.state.projects.filter(p => p.id !== project.id);
		setHero(copy);
		props.onChange(copy);
	};

	const addItemAndDeleteProject = (item: Item, project: Project) => {
		const copy = Utils.copy(hero);
		copy.state.inventory.push(item);
		copy.state.projects = copy.state.projects.filter(p => p.id !== project.id);
		setHero(copy);
		props.onChange(copy);
	};

	const rollModifiers = HeroLogic.getRollModifiersForProject(hero);

	return (
		<Modal
			content={
				<div className='hero-projects-modal'>
					<Space orientation='vertical' style={{ width: '100%', paddingBottom: '20px' }}>
						<HeaderText
							extra={
								<ButtonGroup
									buttons={[
										{ type: 'button', icon: <PlusOutlined />, tooltip: 'Add a project', onClick: () => setProjectsVisible(true) },
										{ type: 'button', icon: pointsVisible ? <EyeInvisibleOutlined /> : <EyeOutlined />, tooltip: pointsVisible ? 'Hide project points' : 'Show project points', onClick: () => setPointsVisible(!pointsVisible) }
									]}
								/>
							}
						>
							Projects
						</HeaderText>
						{
							pointsVisible ?
								<SelectablePanel>
									<NumberSpin
										style={{ paddingTop: '15px' }}
										label='Project Points'
										value={hero.state.projectPoints}
										steps={[ 1, 10 ]}
										format={() => HeroLogic.getProjectPoints(hero).toString()}
										onChange={setProjectPoints}
									/>
								</SelectablePanel>
								: null
						}
						{
							rollModifiers.length > 0 ?
								<>
									<HeaderText>Project Roll Modifiers</HeaderText>
									{rollModifiers.map(f => <RollModifierPanel key={f.id} modifier={f} />)}
									<Divider />
								</>
								: null
						}
						{
							hero.state.projects.map(project => (
								<Expander
									key={project.id}
									title={project.name}
									tags={[ ProjectLogic.getStatus(project) ]}
									extra={[
										<Button key='up' type='text' title='Move Up' icon={<CaretUpOutlined />} onClick={e => { e.stopPropagation(); moveProject(project, 'up'); }} />,
										<Button key='down' type='text' title='Move Down' icon={<CaretDownOutlined />} onClick={e => { e.stopPropagation(); moveProject(project, 'down'); }} />,
										<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deleteProject(project); }} />
									]}
								>
									<ProjectPanel
										project={project}
										hero={hero}
										sourcebooks={props.sourcebooks}
										mode={PanelMode.Full}
										onChange={changeProject}
										addItemAndDeleteProject={addItemAndDeleteProject}
									/>
								</Expander>
							))
						}
						{
							hero.state.projects.length === 0 ?
								<Empty text='You have no projects underway.' />
								: null
						}
					</Space>
					<Drawer open={projectsVisible} onClose={() => setProjectsVisible(false)} closeIcon={null} size={500}>
						{
							projectsVisible ?
								<ProjectSelectModal
									sourcebooks={props.sourcebooks}
									onSelect={addProject}
									onCustomize={props.onCustomize}
									onClose={() => setProjectsVisible(false)}
								/>
								: null
						}
					</Drawer>
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
