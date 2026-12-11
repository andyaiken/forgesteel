import { Button, Select, Space } from 'antd';
import { useHeroes, useSession, useSourcebooks } from '@/contexts/data-context';
import { Campaign } from '@/models/campaign';
import { Collections } from '@/utils/collections';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { Empty } from '@/components/controls/empty/empty';
import { Expander } from '@/components/controls/expander/expander';
import { FactoryLogic } from '@/logic/factory-logic';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { Modal } from '@/components/modals/modal/modal';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { PlusOutlined } from '@ant-design/icons';
import { Session } from '@/models/session';
import { SourcebookLogic } from '@/logic/sourcebook-logic';
import { SourcebookType } from '@/enums/sourcebook-type';
import { TextInput } from '@/components/controls/text-input/text-input';
import { Toggle } from '@/components/controls/toggle/toggle';
import { Utils } from '@/utils/utils';
import { useState } from 'react';

import './campaigns-modal.scss';

interface Props {
	updateSession: (session: Session) => void;
	onClose: () => void;
}

const SOURCEBOOK_TYPES = [ SourcebookType.Official, SourcebookType.ThirdParty, SourcebookType.Community, SourcebookType.Homebrew ];

/**
 * Director side: the campaigns in this session - which party plays each one, and the rules for its heroes.
 */
export const CampaignsModal = (props: Props) => {
	const [ session, setSession ] = useState<Session>(Utils.copy(useSession()));
	const heroes = useHeroes();
	const sourcebooks = useSourcebooks().filter(sb => SourcebookLogic.getElements(sb).length > 0);

	const folders = Collections.distinct([ ...heroes.map(h => h.folder), ...session.campaigns.map(c => c.party) ], f => f).sort();

	const save = (campaigns: Campaign[]) => {
		const copy = Utils.copy(session);
		copy.campaigns = campaigns;
		setSession(copy);
		props.updateSession(copy);
	};

	const addCampaign = () => {
		const officialIDs = sourcebooks.filter(sb => sb.type === SourcebookType.Official).map(sb => sb.id);
		const campaign = FactoryLogic.createCampaign(folders[0] ?? '', officialIDs);
		save([ ...session.campaigns, campaign ]);
	};

	const updateCampaign = (campaign: Campaign) => {
		save(session.campaigns.map(c => c.id === campaign.id ? campaign : c));
	};

	const deleteCampaign = (id: string) => {
		save(session.campaigns.filter(c => c.id !== id));
	};

	const getEditor = (campaign: Campaign) => {
		const update = (change: Partial<Campaign>) => updateCampaign({ ...campaign, ...change });
		const partyHeroes = heroes.filter(h => h.folder === campaign.party);

		return (
			<Space orientation='vertical' style={{ width: '100%' }}>
				<HeaderText>Name</HeaderText>
				<TextInput
					placeholder='Name'
					allowClear={true}
					value={campaign.name}
					onChange={value => update({ name: value })}
				/>
				<HeaderText>Party</HeaderText>
				<Select
					style={{ width: '100%' }}
					value={campaign.party}
					options={folders.map(f => ({ value: f, label: f || 'Heroes (no folder)' }))}
					optionRender={option => <div className='ds-text'>{option.data.label}</div>}
					onChange={value => update({ party: value })}
				/>
				<div className='ds-text dimmed-text'>
					{
						partyHeroes.length === 0 ?
							'There are no heroes in this party yet; players can bring their own.'
							:
							`Players can claim: ${partyHeroes.map(h => h.name || 'Unnamed Hero').join(', ')}.`
					}
				</div>
				<HeaderText>Hero Level</HeaderText>
				<NumberSpin
					min={1}
					max={10}
					value={campaign.heroLevel}
					onChange={value => update({ heroLevel: value })}
				/>
				<HeaderText>Sourcebooks</HeaderText>
				<div className='ds-text'>Heroes in this campaign can use content from these sourcebooks:</div>
				{
					SOURCEBOOK_TYPES
						.map(type => ({ type: type, sourcebooks: sourcebooks.filter(sb => sb.type === type) }))
						.filter(item => item.sourcebooks.length > 0)
						.map(item => (
							<div key={item.type}>
								<HeaderText level={3}>{item.type} Sourcebooks</HeaderText>
								{
									item.sourcebooks.map(sb => (
										<Toggle
											key={sb.id}
											label={sb.name || 'Unnamed Sourcebook'}
											value={campaign.sourcebookIDs.includes(sb.id)}
											onChange={value => update({ sourcebookIDs: value ? [ ...campaign.sourcebookIDs, sb.id ] : campaign.sourcebookIDs.filter(id => id !== sb.id) })}
										/>
									))
								}
							</div>
						))
				}
			</Space>
		);
	};

	return (
		<Modal
			content={
				<div className='campaigns-modal'>
					<HeaderText
						level={1}
						extra={<Button type='text' title='Add a campaign' icon={<PlusOutlined />} onClick={addCampaign} />}
					>
						Campaigns
					</HeaderText>
					{
						session.campaigns.length === 0 ?
							<Empty text='No campaigns yet' />
							:
							session.campaigns.map(campaign => (
								<Expander
									key={campaign.id}
									title={campaign.name || 'Unnamed Campaign'}
									expandedByDefault={!campaign.name}
									extra={[
										<DangerButton key='delete' mode='clear' onConfirm={e => { e.stopPropagation(); deleteCampaign(campaign.id); }} />
									]}
								>
									{getEditor(campaign)}
								</Expander>
							))
					}
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
