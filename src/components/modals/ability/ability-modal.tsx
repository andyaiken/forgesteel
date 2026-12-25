import { AbilityCustomization, Hero } from '@/models/hero';
import { AbilityPanel, AbilityPay } from '@/components/panels/elements/ability-panel/ability-panel';
import { Button, Segmented, Select, Space, Tag } from 'antd';
import { HeroSheetStore, useHeroSheetStore } from '@/components/panels/hero/hero-sheet-store';
import { expectPaid, sendPaid, sendRefunded } from '@/components/controls/resource-tokens/resource-motes';
import { useEffect, useRef, useState } from 'react';
import { Ability } from '@/models/ability';
import { AbilityDistanceType } from '@/enums/ability-distance-type';
import { AbilityLogic } from '@/logic/ability-logic';
import { BumpingValue } from '@/components/controls/bumping-value/bumping-value';
import { Characteristic } from '@/enums/characteristic';
import { ChatRoll } from '@/models/player-chat';
import { Collections } from '@/utils/collections';
import { DieRollPanel } from '@/components/panels/die-roll/die-roll-panel';
import { Expander } from '@/components/controls/expander/expander';
import { FeatureType } from '@/enums/feature-type';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { HeroLogic } from '@/logic/hero-logic';
import { MarkdownEditor } from '@/components/controls/markdown/markdown';
import { Modal } from '@/components/modals/modal/modal';
import { Monster } from '@/models/monster';
import { MonsterLogic } from '@/logic/monster-logic';
import { NumberSpin } from '@/components/controls/number-spin/number-spin';
import { PanelMode } from '@/enums/panel-mode';
import { PlayerRollLogic } from '@/logic/player-roll-logic';
import { ResourceTokens } from '@/components/controls/resource-tokens/resource-tokens';
import { RollLogic } from '@/logic/roll-logic';
import { RollState } from '@/enums/roll-state';
import { SelectablePanel } from '@/components/controls/selectable-panel/selectable-panel';
import { TextInput } from '@/components/controls/text-input/text-input';
import { ThunderboltOutlined } from '@ant-design/icons';
import { Utils } from '@/utils/utils';

import './ability-modal.scss';

interface Props {
	ability: Ability;
	hero?: Hero;
	monster?: Monster;
	onClose: () => void;
	updateHero?: (hero: Hero) => void;
	/** When it was used at the table: how its power roll came out (shown, in place of rolling it here) */
	roll?: ChatRoll | null;
	/** Use it at the table (the director, for a creature on the map): choose its targets there, then roll it */
	onUse?: () => void;
	// The roll state to start at (eg a minion's strike, while its squad has a captain)
	rollState?: RollState;
	/** What a monster's ability is paid for from: the malice of the encounter it's in. (A hero's is paid for from their heroic resource, where the hero can be changed) */
	malice?: { value: number, onChange: (value: number) => void };
}

export const AbilityModal = (props: Props) => {
	// If the hero's sheet is on screen, the card shows the hero as they are there now, and changes them the way the sheet does;
	// otherwise it has the hero as they were when it was opened
	const store = useHeroSheetStore();
	const sheet = props.updateHero ? store.getSheet(props.hero?.id) : null;
	const [ ownHero, setOwnHero ] = useState<Hero | undefined>(props.hero ? Utils.copy(props.hero) : undefined);
	const hero = sheet ? sheet.hero : ownHero;
	const setHero = setOwnHero;
	const saveHero = sheet ? sheet.onChange : props.updateHero;
	const [ page, setPage ] = useState<string>('Ability Card');
	const [ rollState, setRollState ] = useState<RollState>(props.rollState ?? RollState.Standard);
	const [ tier, setTier ] = useState<number | null>(props.roll?.tier ?? null);
	const [ critical, setCritical ] = useState<boolean>(props.roll?.critical ?? false);

	// The dice are rolled from the header of the card's power roll; what was rolled is shown under the card
	const rollRef = useRef<(() => void) | null>(null);

	// What the ability is paid for from, if anything: its costs are then buttons that pay them
	const heroicResource = hero && props.updateHero && !props.roll ? HeroLogic.getHeroicResources(hero).find(r => r.type === 'heroic') : undefined;
	// Where it can be used on a session's map, that's where it's paid for (with the rest of what's chosen for it), so nothing is paid here
	const purse = props.onUse
		? null
		: heroicResource ?
			{ name: heroicResource.name, value: heroicResource.value, canBeNegative: heroicResource.canBeNegative, kind: 'resource' as const }
			: props.malice && !props.roll ?
				{ name: 'Malice', value: props.malice.value, canBeNegative: false, kind: 'malice' as const }
				: null;
	// What has been paid for a hero's ability is kept with their sheet, so that it's still paid if the card is closed and opened again; it stays paid while the card is open.
	// Otherwise it's what has been paid while the card has been open
	const [ ownPaid, setOwnPaid ] = useState<Record<string, number>>({});
	const purseRef = useRef<HTMLDivElement>(null);
	const surgesRef = useRef<HTMLDivElement>(null);
	const sheetHeroID = sheet && heroicResource ? sheet.hero.id : null;
	const abilityID = props.ability.id;
	useEffect(() => {
		return sheetHeroID ? HeroSheetStore.hold(sheetHeroID, abilityID) : undefined;
	}, [ sheetHeroID, abilityID ]);
	const paid = sheetHeroID ? store.getPaid(sheetHeroID, abilityID) : ownPaid;

	const payCost = (key: string, amount: number, times: 1 | -1, element: HTMLElement) => {
		if (!purse) {
			return;
		}

		const surges = key.startsWith('surge-');
		if (sheetHeroID) {
			const unexpect = (times > 0) ? expectPaid(amount, surges ? 'surge' : 'resource') : undefined;
			if (!store.pay(sheetHeroID, abilityID, key, amount, times, surges ? 'surges' : 'resource')) {
				unexpect?.();
				return;
			}
		} else if (surges) {
			return;
		} else if (heroicResource) {
			const copy = Utils.copy(hero) as Hero;
			HeroLogic.getFeatures(copy, false)
				.map(f => f.feature)
				.forEach(f => {
					if ((f.type === FeatureType.HeroicResource) && (f.id === heroicResource.id)) {
						f.data.value -= amount * times;
					}
				});
			setHero(copy);
			saveHero?.(copy);
			setOwnPaid({ ...ownPaid, [key]: (ownPaid[key] || 0) + times });
		} else if (props.malice) {
			props.malice.onChange(Math.max(props.malice.value - (amount * times), 0));
			setOwnPaid({ ...ownPaid, [key]: (ownPaid[key] || 0) + times });
		}

		// What's paid is seen to go from the purse to the cost; what's taken back, to come back
		const from = surges ? surgesRef.current : purseRef.current;
		const held = from?.querySelector('.resource-tokens-end') || from;
		const kind = surges ? 'surge' : purse.kind;
		if (times > 0) {
			sendPaid(held, element, amount, kind);
		} else {
			sendRefunded(element, held, amount, kind);
		}
	};

	const hasCosts = ((props.ability.cost !== 'signature') && (props.ability.cost > 0)) || props.ability.sections.some(s => (s.type === 'field') && (s.value > 0));
	// A hero's surges are spent on a roll, where their sheet is on screen
	const surges = sheetHeroID && hero && props.ability.sections.some(s => s.type === 'roll') ? hero.state.surges : undefined;
	const surgesPaid = (paid['surge-damage'] || 0) + (paid['surge-potency'] || 0);
	const showSurges = (surges !== undefined) && (AbilityLogic.usesDamage(props.ability) || props.ability.sections.some(s => (s.type === 'roll') && AbilityLogic.usesPotency(s.roll))) && ((surges > 0) || (surgesPaid > 0));
	const pay: AbilityPay | undefined = purse && (hasCosts || (surges !== undefined)) ? { available: purse.value, canBeNegative: purse.canBeNegative, paid: paid, settling: sheetHeroID ? store.isSettling(sheetHeroID, abilityID) : false, surges: surges, onPay: payCost } : undefined;

	const customization = hero ? hero.abilityCustomizations.find(ac => ac.abilityID === props.ability.id) : undefined;

	const hasCost = props.ability.cost !== 'signature';
	const hasRange = props.ability.distance.some(d => ![ AbilityDistanceType.Self, AbilityDistanceType.Special ].includes(d.type));
	const hasDamage = AbilityLogic.usesDamage(props.ability);

	const getCharacteristic = (ch: Characteristic) => {
		if (hero) {
			return HeroLogic.getCharacteristic(hero, ch);
		}

		if (props.monster) {
			return MonsterLogic.getCharacteristic(props.monster, ch);
		}

		return 0;
	};

	const setName = (value: string) => {
		const copy = Utils.copy(hero) as Hero;

		let ac = copy.abilityCustomizations.find(ac => ac.abilityID === props.ability.id);
		if (!ac) {
			ac = createCustomization();
			copy.abilityCustomizations.push(ac);
		}
		ac.name = value;

		setHero(copy);
		saveHero?.(copy);
	};

	const setDescription = (value: string) => {
		const copy = Utils.copy(hero) as Hero;

		let ac = copy.abilityCustomizations.find(ac => ac.abilityID === props.ability.id);
		if (!ac) {
			ac = createCustomization();
			copy.abilityCustomizations.push(ac);
		}
		ac.description = value;

		setHero(copy);
		saveHero?.(copy);
	};

	const setNotes = (value: string) => {
		const copy = Utils.copy(hero) as Hero;

		let ac = copy.abilityCustomizations.find(ac => ac.abilityID === props.ability.id);
		if (!ac) {
			ac = createCustomization();
			copy.abilityCustomizations.push(ac);
		}
		ac.notes = value;

		setHero(copy);
		saveHero?.(copy);
	};

	const setCost = (value: number) => {
		const copy = Utils.copy(hero) as Hero;

		let ac = copy.abilityCustomizations.find(ac => ac.abilityID === props.ability.id);
		if (!ac) {
			ac = createCustomization();
			copy.abilityCustomizations.push(ac);
		}
		ac.costModifier = value;

		setHero(copy);
		saveHero?.(copy);
	};

	const setDistance = (value: number) => {
		const copy = Utils.copy(hero) as Hero;

		let ac = copy.abilityCustomizations.find(ac => ac.abilityID === props.ability.id);
		if (!ac) {
			ac = createCustomization();
			copy.abilityCustomizations.push(ac);
		}
		ac.distanceBonus = value;

		setHero(copy);
		saveHero?.(copy);
	};

	const setDamage = (value: number) => {
		const copy = Utils.copy(hero) as Hero;

		let ac = copy.abilityCustomizations.find(ac => ac.abilityID === props.ability.id);
		if (!ac) {
			ac = createCustomization();
			copy.abilityCustomizations.push(ac);
		}
		ac.damageBonus = value;

		setHero(copy);
		saveHero?.(copy);
	};

	const setCharacteristic = (value: Characteristic | null) => {
		const copy = Utils.copy(hero) as Hero;

		let ac = copy.abilityCustomizations.find(ac => ac.abilityID === props.ability.id);
		if (!ac) {
			ac = createCustomization();
			copy.abilityCustomizations.push(ac);
		}
		ac.characteristic = value;

		setHero(copy);
		saveHero?.(copy);
	};

	const createCustomization = (): AbilityCustomization => {
		return {
			abilityID: props.ability.id,
			name: '',
			description: '',
			notes: '',
			costModifier: 0,
			distanceBonus: 0,
			damageBonus: 0,
			characteristic: null
		};
	};

	const getContent = () => {
		switch (page) {
			case 'Ability Card': {
				const rollSection = props.ability.sections.find(s => s.type === 'roll');

				let odds: number[] | undefined = undefined;
				// The odds of each tier, unless it's already been rolled
				if (hero && rollSection && !props.roll) {
					const values = rollSection.roll.characteristic.map(ch => HeroLogic.getCharacteristic(hero!, ch));
					const bonus = Collections.max(values, v => v) || 0;
					odds = RollLogic.getOdds([ bonus ], rollState);
				}

				return (
					<div className='ability-section'>
						{
							showSurges && pay ?
								<div className='ability-purse' ref={surgesRef}>
									<div className='purse-name'>Surges</div>
									<ResourceTokens kind='surge' count={surges ?? 0} />
									<div className='purse-value' aria-live='polite'><BumpingValue value={surges ?? 0} /></div>
								</div>
								: null
						}
						{
							purse && pay && hasCosts ?
								<div className='ability-purse' ref={purseRef}>
									<div className='purse-name'>{purse.name}</div>
									<ResourceTokens kind={purse.kind} count={purse.value} />
									<div className={purse.value < 0 ? 'purse-value warning' : 'purse-value'} aria-live='polite'><BumpingValue value={purse.value} /></div>
								</div>
								: null
						}
						<SelectablePanel>
							<AbilityPanel
								ability={props.ability}
								hero={hero}
								monster={props.monster}
								highlightTier={tier || undefined}
								highlightCritical={critical}
								odds={odds}
								onRoll={rollSection && !props.roll ? () => rollRef.current?.() : undefined}
								pay={pay}
								mode={PanelMode.Full}
							/>
						</SelectablePanel>
						{
							props.roll ?
								<div className='ability-modal-roll'>
									<div className='ability-modal-roll-title'>Power roll{props.roll.characteristic ? ` + ${props.roll.characteristic}` : ''}</div>
									<div>{PlayerRollLogic.formatRoll(props.roll)}</div>
									<div className='ability-modal-roll-tags'>
										{props.roll.tier !== null ? <Tag>Tier {props.roll.tier}</Tag> : null}
										{props.roll.critical ? <Tag color='green'>Critical</Tag> : null}
									</div>
								</div>
								: null
						}
						{
							rollSection && !props.roll ?
								<DieRollPanel
									type='Power Roll'
									modifiers={[
										(rollSection.roll.characteristic.length > 0) ?
											Math.max(...rollSection.roll.characteristic.map(getCharacteristic))
											: rollSection.roll.bonus
									]}
									rollState={rollState}
									creature={hero || props.monster || null}
									onRollStateChange={setRollState}
									rollRef={rollRef}
									onRoll={(tier, critical) => {
										setTier(tier);
										setCritical(critical);
									}}
								/>
								: null
						}
					</div>
				);
			}
			case 'Customize':
				return (
					<div className='customize-section'>
						<Expander title='Name and Description'>
							<HeaderText>Name</HeaderText>
							<TextInput
								placeholder={props.ability.name}
								allowClear={true}
								value={customization?.name || ''}
								onChange={setName}
							/>
							<HeaderText>Description</HeaderText>
							<MarkdownEditor value={customization?.description || ''} onChange={setDescription} />
						</Expander>
						<Expander title='Notes'>
							<HeaderText>Notes</HeaderText>
							<MarkdownEditor value={customization?.notes || ''} onChange={setNotes} />
						</Expander>
						<Expander title='Modifiers'>
							<Space orientation='vertical' style={{ width: '100%' }}>
								<NumberSpin
									disabled={!hasCost}
									label='Cost'
									value={customization?.costModifier || 0}
									onChange={setCost}
								/>
								<NumberSpin
									disabled={!hasRange}
									label='Distance'
									min={0}
									value={customization?.distanceBonus || 0}
									onChange={setDistance}
								/>
								<NumberSpin
									disabled={!hasDamage}
									label='Damage'
									value={customization?.damageBonus || 0}
									onChange={setDamage}
								/>
							</Space>
						</Expander>
						{
							props.ability.sections.some(s => (s.type === 'roll')) ?
								<Expander title='Power Roll'>
									<Space orientation='vertical' style={{ width: '100%' }}>
										<Select
											style={{ width: '100%' }}
											allowClear={true}
											placeholder='Select a characteristic'
											options={[ Characteristic.Might, Characteristic.Agility, Characteristic.Reason, Characteristic.Intuition, Characteristic.Presence ].map(ch => ({ value: ch, label: <div className='ds-text'>{ch}</div> }))}
											value={customization?.characteristic}
											onChange={setCharacteristic}
										/>
									</Space>
								</Expander>
								: null
						}
					</div>
				);
		}
	};

	return (
		<Modal
			toolbar={
				props.updateHero || props.onUse ?
					<div style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '10px' }}>
						{
							props.updateHero ?
								<Segmented
									name='tabs'
									options={[ 'Ability Card', 'Customize' ]}
									value={page}
									onChange={setPage}
								/>
								: null
						}
						{props.onUse ? <Button type='primary' icon={<ThunderboltOutlined />} onClick={props.onUse}>Use on the map</Button> : null}
					</div>
					: null
			}
			content={
				<div className='ability-modal'>
					{getContent()}
				</div>
			}
			onClose={props.onClose}
		/>
	);
};
