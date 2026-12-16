import { Alert, Button, Flex, Select, Space, Upload } from 'antd';
import { FilePdfOutlined, UploadOutlined } from '@ant-design/icons';
import { Session, SharedFile } from '@/models/session';
import { useDataManager, useHeroes, useOptions, useSession } from '@/contexts/data-context';
import { Collections } from '@/utils/collections';
import { DangerButton } from '@/components/controls/danger-button/danger-button';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { LabelControl } from '@/components/controls/label-control/label-control';
import { Modal } from '@/components/modals/modal/modal';
import { Toggle } from '@/components/controls/toggle/toggle';
import { Utils } from '@/utils/utils';
import { usePlayerHostContext } from '@/hooks/use-player-host';
import { useSecondScreenContext } from '@/hooks/use-second-screen';
import { useSharedFilesContext } from '@/hooks/use-shared-files';
import { useState } from 'react';

import './sharing-modal.scss';

// Loaded images are shrunk to this (on their longest side), so they reach players' devices quickly
const MAX_IMAGE_SIZE = 2048;
// PDFs can't be shrunk, so only small ones can be loaded (in bytes)
const MAX_PDF_SIZE = 5 * 1024 * 1024;

interface Props {
	updateSession: (session: Session) => void;
	onClose: () => void;
}

/**
 * Director side: choose which tactical map or file (an image or PDF) players see, on the second screen and on joined devices.
 * Files are loaded in here as they're needed, and aren't saved.
 */
export const SharingModal = (props: Props) => {
	const [ session, setSession ] = useState<Session>(useSession());
	const secondScreen = useSecondScreenContext();
	const playerHost = usePlayerHostContext();
	const sharedFiles = useSharedFilesContext();
	const [ error, setError ] = useState<string | null>(null);
	const options = useOptions();
	const heroes = useHeroes();
	const dataManager = useDataManager();

	// The hero folders the party can be
	const parties = Collections.distinct(heroes.map(h => h.folder), f => f).filter(f => !!f).sort();

	// The same setting as the one encounters start with (in Settings, under Encounter Runner)
	const setParty = (value: string) => {
		dataManager.saveOptions({ ...Utils.copy(options), party: value }).catch(err => console.error(err));
	};

	const setPlayerViewID = (value: string | null) => {
		const copy = Utils.copy(session);
		copy.playerViewID = value;
		setSession(copy);
		props.updateSession(copy);
	};

	const loadFile = (file: File) => {
		const isPdf = (file.type === 'application/pdf') || file.name.toLowerCase().endsWith('.pdf');
		if (isPdf && (file.size > MAX_PDF_SIZE)) {
			setError(`${file.name} is too big to share: PDFs can be at most ${MAX_PDF_SIZE / (1024 * 1024)} MB.`);
			return false;
		}
		setError(null);

		const reader = new FileReader();
		reader.onload = async progress => {
			if (progress.target) {
				const content = progress.target.result as string;
				const type: SharedFile['type'] = isPdf ? 'pdf' : 'image';
				const data = isPdf ? content : await Utils.getShrunkImage(content, MAX_IMAGE_SIZE);
				// Name it after the file, without its extension
				const name = file.name.replace(/\.[^.]+$/, '') || (isPdf ? 'Document' : 'Image');
				const added = sharedFiles.addFile(name, type, data);
				// Show it straight away
				setPlayerViewID(added.id);
			}
		};
		reader.readAsDataURL(file);
		// Don't upload it anywhere
		return false;
	};

	const removeFile = (id: string) => {
		sharedFiles.removeFile(id);
		if (session.playerViewID === id) {
			setPlayerViewID(null);
		}
	};

	const getShownOn = () => {
		const places: string[] = [];
		if (secondScreen.open) {
			places.push('on the second screen');
		}
		if (playerHost.code) {
			const count = playerHost.players.length;
			places.push(`to ${count} connected ${count === 1 ? 'player' : 'players'}`);
		}
		return places.join(' and ');
	};

	return (
		<Modal
			content={
				<div className='sharing-modal'>
					<Space orientation='vertical' style={{ width: '100%' }}>
						<div className='ds-text'>The map or file you share here is shown {getShownOn() || 'to your players'}.</div>
						{
							secondScreen.open ?
								<Alert
									type='info'
									showIcon={true}
									title='To share the second screen with players who aren&apos;t in the room, don&apos;t share the link - share the window (ie in Discord or on another monitor).'
								/>
								: null
						}
						<HeaderText>Tactical Maps</HeaderText>
						{
							session.tacticalMaps.length === 0 ?
								<div className='ds-text dimmed-text'>There are no tactical maps in this session to share. Start one from the Session screen.</div>
								: null
						}
						{session.tacticalMaps.map(tm => <Toggle key={tm.id} label={tm.name} value={session.playerViewID === tm.id} onChange={value => setPlayerViewID(value ? tm.id : null)} />)}
						<HeaderText>Regional Maps</HeaderText>
						{
							session.regionMaps.length === 0 ?
								<div className='ds-text dimmed-text'>There are no regional maps in this session to share. Start one from the Session screen.</div>
								: <div className='ds-text dimmed-text'>Players only see the places you haven't hidden.</div>
						}
						{session.regionMaps.map(rm => <Toggle key={rm.id} label={rm.name || 'Unnamed Regional Map'} value={session.playerViewID === rm.id} onChange={value => setPlayerViewID(value ? rm.id : null)} />)}
						<HeaderText>Images and PDFs</HeaderText>
						<div className='ds-text dimmed-text'>Load a handout, a picture of a scene, or a short document (a PDF of up to {MAX_PDF_SIZE / (1024 * 1024)} MB). Files aren't saved: they're gone when you close or reload the app.</div>
						{
							sharedFiles.files.map(f => (
								<Flex key={f.id} className='sharing-modal-file' align='center' gap={10}>
									{
										f.type === 'pdf' ?
											<div className='sharing-modal-file-thumbnail pdf'><FilePdfOutlined /></div>
											:
											<img className='sharing-modal-file-thumbnail' src={f.data} alt={f.name} />
									}
									<Toggle style={{ flex: '1 1 0', minWidth: 0 }} label={f.name} value={session.playerViewID === f.id} onChange={value => setPlayerViewID(value ? f.id : null)} />
									<DangerButton mode='clear' label='Remove' message='Remove this file? It isn&apos;t saved, so you&apos;ll need to load it again to show it.' onConfirm={() => removeFile(f.id)} />
								</Flex>
							))
						}
						{error ? <Alert type='warning' showIcon={true} title={error} /> : null}
						<Upload
							accept='.png,.webp,.gif,.jpg,.jpeg,.svg,.pdf'
							showUploadList={false}
							beforeUpload={loadFile}
						>
							<Button icon={<UploadOutlined />}>Load an image or PDF</Button>
						</Upload>
						<HeaderText>When Nothing Is Shared</HeaderText>
						<div className='ds-text dimmed-text'>
							{session.playerViewID ? 'Once you stop sharing, players' : 'Players'} see the party: {
								playerHost.party.heroes.length > 0
									? playerHost.party.heroes.map(h => h.name || 'Unnamed Hero').join(', ')
									: 'no heroes, so they see a note that nothing is shared'
							}.
						</div>
						{
							playerHost.campaign ?
								<div className='ds-text dimmed-text'>While you're hosting {playerHost.campaign.name || 'a campaign'}, the party is the heroes your players are playing.</div>
								:
								<>
									<LabelControl
										label='Party'
										control={
											<Select
												style={{ width: '100%' }}
												options={[ ...parties, '' ].map(p => ({ value: p, label: p || 'Every active hero' }))}
												optionRender={option => <div className='ds-text'>{option.data.label}</div>}
												value={options.party}
												onChange={p => setParty(p || '')}
											/>
										}
									/>
									<div className='ds-text dimmed-text'>
										The party is the active heroes in this folder; hide anyone sitting out with the eye icon on the Heroes screen.
										It's also who your encounters start with (in Settings, under Encounter Runner){options.party ? '' : ': with no folder chosen, encounters start with no heroes'}.
									</div>
								</>
						}
					</Space>
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
