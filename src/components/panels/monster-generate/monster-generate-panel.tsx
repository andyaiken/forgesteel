import { Alert, Button, Select, Space } from 'antd';
import { MonsterGenerateResult, MonsterGeneratorLogic } from '@/logic/monster-generator-logic';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Modal } from '@/components/modals/modal/modal';
import { Monster } from '@/models/monster';
import { MonsterGroup } from '@/models/monster-group';
import { MonsterOrganizationType } from '@/enums/monster-organization-type';
import { MonsterRoleType } from '@/enums/monster-role-type';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { Sourcebook } from '@/models/sourcebook';
import { ThunderboltOutlined } from '@ant-design/icons';
import { useState } from 'react';

interface Props {
	monsterGroup: MonsterGroup;
	sourcebooks: Sourcebook[];
	onGenerate: (monster: Monster) => void;
	onClose: () => void;
}

const organizations = [
	MonsterOrganizationType.Minion,
	MonsterOrganizationType.Horde,
	MonsterOrganizationType.Platoon,
	MonsterOrganizationType.Elite,
	MonsterOrganizationType.Leader,
	MonsterOrganizationType.Solo
];

const roles = Object.values(MonsterRoleType).filter(r => r !== MonsterRoleType.NoRole);

export const MonsterGeneratePanel = (props: Props) => {
	const [ level, setLevel ] = useState<number>(1);
	const [ organization, setOrganization ] = useState<MonsterOrganizationType>(MonsterOrganizationType.Platoon);
	const [ role, setRole ] = useState<MonsterRoleType>(MonsterRoleType.Brute);
	const [ result, setResult ] = useState<MonsterGenerateResult | null | undefined>(undefined);

	const generate = () => {
		const candidates = props.sourcebooks.flatMap(sb => sb.monsterGroups).flatMap(g => g.monsters.map(m => ({ monster: m, group: g })));
		const generated = MonsterGeneratorLogic.generate(props.monsterGroup, { level: level, organization: organization, role: role }, candidates);
		setResult(generated);
		if (generated) {
			props.onGenerate(generated.monster);
		}
	};

	const getResult = () => {
		if (result === undefined) {
			return null;
		}

		if (result === null) {
			return (
				<Alert
					type='warning'
					showIcon={true}
					title='There are no monsters like this to generate from.'
				/>
			);
		}

		const names = result.sources.map(s => s.monster.name);
		return (
			<Alert
				type='success'
				showIcon={true}
				title={`Added ${result.monster.name} to the group.`}
				description={
					<Space orientation='vertical'>
						<div>Generated from {names.length} {result.match}: {names.join(', ')}.</div>
						{
							result.rescaled ?
								<div>Some of these are a different level or kind of monster, so the damage and potencies in their abilities were adjusted. Check them, and any numbers in other rules text.</div>
								: null
						}
						<div>Its features came from those monsters and have been renamed for it; read them through before you use it.</div>
					</Space>
				}
			/>
		);
	};

	return (
		<Modal
			content={
				<div style={{ padding: '0 20px' }}>
					<Space orientation='vertical' style={{ width: '100%' }}>
						<HeaderText level={1}>Generate a Monster</HeaderText>
						<div className='ds-text'>
							Choose a level, organization and role, and a monster is generated for this group from the monsters most like it:
							stats from the rules, and characteristics, movement and features drawn from those monsters.
						</div>
						<HeaderText>Level</HeaderText>
						<NumberSpin min={1} max={10} value={level} onChange={setLevel} />
						<HeaderText>Organization</HeaderText>
						<Select
							style={{ width: '100%' }}
							options={organizations.map(o => ({ value: o, label: o }))}
							value={organization}
							onChange={setOrganization}
						/>
						<HeaderText>Role</HeaderText>
						<Select
							style={{ width: '100%' }}
							options={roles.map(r => ({ value: r, label: r }))}
							value={role}
							onChange={setRole}
						/>
						<Button type='primary' block={true} icon={<ThunderboltOutlined />} onClick={generate}>
							Generate
						</Button>
						{getResult()}
					</Space>
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
