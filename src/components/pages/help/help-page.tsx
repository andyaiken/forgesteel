import { AppFooter, FooterParams } from '@/components/panels/app-footer/app-footer';
import { Button, Flex, Select } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { useMemo, useState } from 'react';
import { AppHeader } from '@/components/panels/app-header/app-header';
import { ButtonGroup } from '@/components/controls/button-group/button-group';
import { Empty } from '@/components/controls/empty/empty';
import { ErrorBoundary } from '@/components/controls/error-boundary/error-boundary';
import { HeaderText } from '@/components/controls/header-text/header-text';
import { HelpData } from '@/data/help-data';
import { HelpTopic } from '@/models/help';
import { Markdown } from '@/components/controls/markdown/markdown';
import { SearchBox } from '@/components/controls/text-input/text-input';
import { useIsSmall } from '@/hooks/use-is-small';
import { useNavigation } from '@/hooks/use-navigation';
import { useParams } from 'react-router';

import './help-page.scss';

interface Props {
	params: FooterParams;
}

const matches = (topic: HelpTopic, term: string) => {
	const text = `${topic.title} ${topic.summary} ${topic.content}`.toLowerCase();
	return term.toLowerCase().split(' ').filter(word => !!word).every(word => text.includes(word));
};

export const HelpPage = (props: Props) => {
	const isSmall = useIsSmall();
	const navigation = useNavigation();
	const { topicID } = useParams<{ topicID: string }>();
	const [ searchTerm, setSearchTerm ] = useState<string>('');

	const sections = useMemo(() => HelpData.getSections(), []);
	const topics = sections.flatMap(s => s.topics);
	const topic = HelpData.getTopic(topicID) ?? topics[0];
	const index = topics.indexOf(topic);
	const previous = index > 0 ? topics[index - 1] : null;
	const next = index < topics.length - 1 ? topics[index + 1] : null;

	const visibleSections = sections
		.map(s => ({ ...s, topics: s.topics.filter(t => !searchTerm || matches(t, searchTerm)) }))
		.filter(s => s.topics.length > 0);

	const selectTopic = (id: string) => {
		navigation.goToHelp(id);
		document.querySelector('.help-topic-column')?.scrollTo({ top: 0 });
	};

	const getNavigation = () => {
		if (isSmall) {
			return (
				<Select
					className='help-topic-select'
					showSearch={{ optionFilterProp: 'label' }}
					options={sections.map(s => ({
						label: s.title,
						options: s.topics.map(t => ({ value: t.id, label: t.title }))
					}))}
					value={topic.id}
					onChange={selectTopic}
				/>
			);
		}

		return (
			<div className='help-nav-column'>
				{
					visibleSections.map(s => (
						<div key={s.id} className='help-nav-section'>
							<div className='help-nav-section-title'>{s.title}</div>
							{
								s.topics.map(t => (
									<div
										key={t.id}
										className={t.id === topic.id ? 'help-nav-topic selected' : 'help-nav-topic'}
										onClick={() => selectTopic(t.id)}
									>
										<div className='help-nav-topic-title'>{t.title}</div>
										{searchTerm ? <div className='help-nav-topic-summary'>{t.summary}</div> : null}
									</div>
								))
							}
						</div>
					))
				}
				{visibleSections.length === 0 ? <Empty text='No topics match your search' /> : null}
			</div>
		);
	};

	return (
		<ErrorBoundary>
			<div className='help-page'>
				<AppHeader subheader='Help'>
					{
						isSmall ?
							null
							:
							<ButtonGroup
								buttons={[
									{ type: 'control', control: <SearchBox searchTerm={searchTerm} setSearchTerm={setSearchTerm} /> }
								]}
							/>
					}
				</AppHeader>
				<ErrorBoundary>
					<div className={isSmall ? 'help-page-content compact' : 'help-page-content'}>
						{getNavigation()}
						<div className='help-topic-column'>
							<div className='help-topic'>
								<HeaderText level={1}>{topic.title}</HeaderText>
								<div className='help-topic-summary'>{topic.summary}</div>
								{
									topic.image ?
										<img className='help-topic-image' src={topic.image} alt={topic.title} />
										: null
								}
								<Markdown className='help-topic-content' text={topic.content} />
								<Flex className='help-topic-footer' justify='space-between' gap={10}>
									{
										previous ?
											<Button icon={<LeftOutlined />} onClick={() => selectTopic(previous.id)}>{previous.title}</Button>
											: <div />
									}
									{
										next ?
											<Button icon={<RightOutlined />} iconPlacement='end' onClick={() => selectTopic(next.id)}>{next.title}</Button>
											: <div />
									}
								</Flex>
							</div>
						</div>
					</div>
				</ErrorBoundary>
				<AppFooter
					page='help'
					hero={null}
					params={props.params}
				/>
			</div>
		</ErrorBoundary>
	);
};
