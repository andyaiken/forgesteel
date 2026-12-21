import { Ancestry } from '@/models/ancestry';
import { Career } from '@/models/career';
import { Complication } from '@/models/complication';
import { ConditionExtractionLogic } from '@/logic/condition-extraction-logic';
import { Culture } from '@/models/culture';
import { DamageModifierType } from '@/enums/damage-modifier-type';
import { Domain } from '@/models/domain';
import { DownOutlined } from '@ant-design/icons';
import { Expander } from '@/components/controls/expander/expander';
import { Hero } from '@/models/hero';
import { HeroClass } from '@/models/class';
import { HeroLogic } from '@/logic/hero-logic';
import { HeroModalType } from '@/enums/hero-modal-type';
import { Kit } from '@/models/kit';
import { Markdown } from '@/components/controls/markdown/markdown';
import { Popover } from 'antd';
import { ProjectLogic } from '@/logic/project-logic';
import { ReactNode } from 'react';
import { RollLogic } from '@/logic/roll-logic';
import { RollModifierMarker } from '@/components/controls/roll-modifier-marker/roll-modifier-marker';
import { RulesPage } from '@/enums/rules-page';
import { SkillList } from '@/enums/skill-list';
import { Sourcebook } from '@/models/sourcebook';
import { Title } from '@/models/title';

import './details-panel.scss';

interface Props {
	hero: Hero;
	sourcebooks: Sourcebook[];
	// A list is every field, one under another, for a sidebar.
	// A strip is for a header: a chip for each choice made in building the hero, then one for each of the rest (languages, skills and so on), and one more that opens the whole list
	mode: 'list' | 'strip';
	onSelectAncestry: (ancestry: Ancestry) => void;
	onSelectCulture: (culture: Culture) => void;
	onSelectCareer: (career: Career) => void;
	onSelectClass: (heroClass: HeroClass) => void;
	onSelectComplication: (complication: Complication) => void;
	onSelectDomain: (domain: Domain) => void;
	onSelectKit: (kit: Kit) => void;
	onSelectTitle: (title: Title) => void;
	onShowState: (state: HeroModalType) => void;
	onShowReference: (page: RulesPage) => void;
}

interface DetailField {
	key: string;
	label: string;
	// What it is ('High Elf'), and anything else worth knowing about it ('Secluded · Bureaucratic · Martial')
	value: ReactNode;
	extra?: string;
	missing?: boolean;
	onClick?: () => void;
}

// Who the hero is: the choices made in building them, and what those add up to (skills, languages and so on).
// Each is one field among many, not a tile of its own
export const DetailsPanel = (props: Props) => {
	const hero = props.hero;

	const join = (items: (string | null | undefined | false)[]) => items.filter(i => !!i).join(' · ') || undefined;

	// #region Choices

	const choices: DetailField[] = [];

	if (hero.ancestry) {
		const ancestry = hero.ancestry;
		choices.push({
			key: 'ancestry',
			label: 'Ancestry',
			value: ancestry.name,
			extra: join(HeroLogic.getFormerAncestries(hero).map(a => `formerly ${a.name}`)),
			onClick: () => props.onSelectAncestry(ancestry)
		});
	} else {
		choices.push({ key: 'ancestry', label: 'Ancestry', value: 'Not chosen', missing: true });
	}

	if (hero.culture) {
		const culture = hero.culture;
		choices.push({
			key: 'culture',
			label: 'Culture',
			value: culture.name,
			extra: join([ culture.environment?.name, culture.organization?.name, culture.upbringing?.name ]),
			onClick: () => props.onSelectCulture(culture)
		});
	} else {
		choices.push({ key: 'culture', label: 'Culture', value: 'Not chosen', missing: true });
	}

	if (hero.career) {
		const career = hero.career;
		choices.push({
			key: 'career',
			label: 'Career',
			value: career.name,
			extra: career.incitingIncidents.selected?.name,
			onClick: () => props.onSelectCareer(career)
		});
	} else {
		choices.push({ key: 'career', label: 'Career', value: 'Not chosen', missing: true });
	}

	if (hero.class) {
		const heroClass = hero.class;
		choices.push({
			key: 'class',
			label: 'Class',
			value: heroClass.name,
			extra: join([ `Level ${heroClass.level}`, ...HeroLogic.getClassSpecialization(hero) ]),
			onClick: () => props.onSelectClass(heroClass)
		});
	} else {
		choices.push({ key: 'class', label: 'Class', value: 'Not chosen', missing: true });
	}

	HeroLogic.getDomains(hero).forEach(domain => {
		choices.push({ key: `domain-${domain.id}`, label: 'Domain', value: domain.name, onClick: () => props.onSelectDomain(domain) });
	});

	HeroLogic.getKits(hero).forEach(kit => {
		choices.push({
			key: `kit-${kit.id}`,
			label: 'Kit',
			value: kit.name,
			extra: join([ ...kit.armor, ...kit.weapon ]),
			onClick: () => props.onSelectKit(kit)
		});
	});

	HeroLogic.getTitles(hero).forEach(title => {
		choices.push({ key: `title-${title.id}`, label: 'Title', value: title.name, onClick: () => props.onSelectTitle(title) });
	});

	HeroLogic.getComplications(hero).forEach(complication => {
		choices.push({ key: `complication-${complication.id}`, label: 'Complication', value: complication.name, onClick: () => props.onSelectComplication(complication) });
	});

	hero.state.projects.forEach(project => {
		choices.push({
			key: `project-${project.id}`,
			label: 'Project',
			value: project.name,
			extra: project.progress ? ProjectLogic.getStatus(project) : undefined,
			onClick: () => props.onShowState(HeroModalType.Projects)
		});
	});

	// #endregion

	// #region Reference

	// Languages are a group of their own, apart from the skills
	const getLanguages = (): DetailField => {
		const languages = HeroLogic.getLanguages(hero, props.sourcebooks);
		return {
			key: 'languages',
			label: 'Languages',
			value: languages.length > 0 ? <span className='languages'>{languages.map(l => l.name).join(', ')}</span> : 'None',
			missing: languages.length === 0,
			onClick: () => props.onShowReference(RulesPage.Languages)
		};
	};

	// One field for each skill list the hero has skills in or, where there's less room, one field for the lot; in either, the skills are in alphabetical order
	const getSkills = (single: boolean) => {
		const reference: DetailField[] = [];

		const skills = HeroLogic.getSkills(hero, props.sourcebooks);
		const cancelledSkills = HeroLogic.getCancelledSkills(hero, props.sourcebooks);
		const lists = [ SkillList.Crafting, SkillList.Exploration, SkillList.Interpersonal, SkillList.Intrigue, SkillList.Lore, SkillList.Custom ];
		const groups = single ? [ lists ] : lists.map(list => [ list ]);
		groups.forEach(group => {
			const inList = group.flatMap(list => [
				...skills.filter(s => s.list === list).map(s => ({ skill: s, cancelled: false })),
				...cancelledSkills.filter(s => s.list === list).map(s => ({ skill: s, cancelled: true }))
			]).sort((a, b) => a.skill.name.localeCompare(b.skill.name));
			if (inList.length === 0) {
				return;
			}

			reference.push({
				key: single ? 'skills' : `skills-${group[0]}`,
				label: single ? 'Skills' : group[0],
				value: inList.map((item, n) => {
					const rollModifier = item.cancelled ? null : RollLogic.combineModifiers(HeroLogic.getSkillModifiers(hero, item.skill));
					return (
						<span key={item.skill.name} className={item.cancelled ? 'skill dimmed-text' : 'skill'}>
							{item.cancelled ? <s>{item.skill.name}</s> : item.skill.name}
							{rollModifier ? <RollModifierMarker modifier={rollModifier} /> : null}
							{n < inList.length - 1 ? ', ' : null}
						</span>
					);
				}),
				onClick: () => props.onShowReference(RulesPage.Skills)
			});
		});

		return reference;
	};

	// What the hero can't be made, and what damage they shrug off or suffer more from
	const getDefenses = () => {
		const reference: DetailField[] = [];

		const conditionImmunities = HeroLogic.getConditionImmunities(hero);
		if (conditionImmunities.length > 0) {
			reference.push({ key: 'cannot-be', label: 'Cannot Be', value: conditionImmunities.join(', '), onClick: () => props.onShowReference(RulesPage.Conditions) });
		}

		const damageModifiers = HeroLogic.getDamageModifiers(hero);
		const damageImmunities = damageModifiers.filter(dm => dm.modifierType === DamageModifierType.Immunity);
		if (damageImmunities.length > 0) {
			reference.push({ key: 'immunities', label: 'Immunities', value: damageImmunities.map(dm => `${dm.damageType} ${dm.value}`).join(', ') });
		}

		const damageWeaknesses = damageModifiers.filter(dm => dm.modifierType === DamageModifierType.Weakness);
		if (damageWeaknesses.length > 0) {
			reference.push({ key: 'weaknesses', label: 'Weaknesses', value: damageWeaknesses.map(dm => `${dm.damageType} ${dm.value}`).join(', ') });
		}

		return reference;
	};

	// Last of all, as it's the longest and the least often wanted
	const getInflictedConditions = () => {
		const inflictedConditions = ConditionExtractionLogic.getConditionsForHero(hero, props.sourcebooks);
		if (inflictedConditions.length === 0) {
			return null;
		}

		const retinueNames = [ ...HeroLogic.getCompanions(hero), ...HeroLogic.getRetainers(hero), ...HeroLogic.getSummons(hero).map(s => s.monster) ].map(m => m.name);

		return (
			<div className='details-inflicted'>
				<div className='field-label'>Conditions You Inflict</div>
				{
					inflictedConditions.map((c, n) => (
						<Expander key={n} title={c.name} tags={[ c.ends ]}>
							<div className='ds-text dimmed-text'>
								From {c.abilities.join(', ')}{retinueNames.includes(c.owner) ? ` (${c.owner})` : null}
							</div>
							<Markdown text={c.rules} />
							{
								c.related.length > 0 ?
									<div className='ds-text dimmed-text'>Related: {c.related.join(', ')}</div>
									: null
							}
						</Expander>
					))
				}
			</div>
		);
	};

	// #endregion

	const getRow = (field: DetailField) => {
		const content = (
			<>
				<div className='field-label'>{field.label}</div>
				<div className={field.missing ? 'field-value missing' : 'field-value'}>
					<span className='value-main'>{field.value}</span>
					{field.extra ? <span className='value-extra'>{field.extra}</span> : null}
				</div>
			</>
		);

		return field.onClick ?
			<button key={field.key} type='button' className='details-field clickable' onClick={field.onClick}>{content}</button>
			:
			<div key={field.key} className='details-field'>{content}</div>;
	};

	// A group with nothing in it isn't shown
	const getGroup = (fields: DetailField[]) => {
		if (fields.length === 0) {
			return null;
		}

		return (
			<div className='details-group'>
				{fields.map(getRow)}
			</div>
		);
	};

	const getList = () => {
		return (
			<div className='hero-details-panel list'>
				<div className='details-group'>
					{choices.map(getRow)}
				</div>
				{getGroup(getSkills(false))}
				<div className='details-group'>
					{getRow(getLanguages())}
				</div>
				{getGroup(getDefenses())}
				{getInflictedConditions()}
			</div>
		);
	};

	const getChip = (field: DetailField) => {
		return (
			<button
				key={field.key}
				type='button'
				className={field.missing ? 'details-chip missing' : 'details-chip'}
				title={[ field.label, field.extra ].filter(t => !!t).join(': ')}
				disabled={!field.onClick}
				onClick={field.onClick}
			>
				<span className='field-label'>{field.label}</span>
				<span className='value-main'>{field.value}</span>
			</button>
		);
	};

	if (props.mode === 'list') {
		return getList();
	}

	return (
		<div className='hero-details-panel strip'>
			<div className='strip-scroll'>
				{choices.map(getChip)}
				<span className='strip-break' />
				{[ ...getSkills(true), getLanguages(), ...getDefenses() ].map(getChip)}
			</div>
			<Popover
				trigger='click'
				placement='bottomRight'
				content={<div className='hero-details-popover'>{getList()}</div>}
			>
				<button type='button' className='details-chip more' title='Everything about this hero, in one list'>
					<span className='value-main'>All details</span>
					<DownOutlined />
				</button>
			</Popover>
		</div>
	);
};
