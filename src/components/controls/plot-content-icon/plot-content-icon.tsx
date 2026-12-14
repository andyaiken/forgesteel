import { AdventureLogic, PlotContentKind } from '@/logic/adventure-logic';
import { AlignLeftOutlined, BookOutlined, CommentOutlined, CompassOutlined, EnvironmentOutlined, FireOutlined, PictureOutlined, ThunderboltOutlined, UnorderedListOutlined } from '@ant-design/icons';

interface Props {
	kind: PlotContentKind;
}

// The icon that stands for a kind of plot point content, wherever a plot point shows what it holds
export const PlotContentIcon = (props: Props) => {
	const title = AdventureLogic.getContentKindName(props.kind);

	switch (props.kind) {
		case 'text':
		case 'read-aloud':
		case 'director':
			return <AlignLeftOutlined title={title} />;
		case 'image':
			return <PictureOutlined title={title} />;
		case 'roll':
			return <ThunderboltOutlined title={title} />;
		case 'adventure':
			return <CompassOutlined title={title} />;
		case 'encounter':
			return <FireOutlined title={title} />;
		case 'montage':
			return <UnorderedListOutlined title={title} />;
		case 'negotiation':
			return <CommentOutlined title={title} />;
		case 'tactical-map':
			return <EnvironmentOutlined title={title} />;
		case 'element':
			return <BookOutlined title={title} />;
	}
};
