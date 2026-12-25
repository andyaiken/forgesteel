import { CSSProperties, useState } from 'react';
import { MoteKind } from '@/components/controls/resource-tokens/resource-motes';

import './resource-tokens.scss';

interface Props {
	count: number;
	kind: MoteKind;
}

const MAX_TOKENS = 10;

/**
 * What a creature has to spend, as things to be held: a token for each (a crystal for a surge, a shard for malice), to go by the number of them.
 * No more than ten are shown: the number says the rest.
 */
export const ResourceTokens = (props: Props) => {
	// How many there were last time, to know which have just been gained
	const [ seen, setSeen ] = useState({ count: props.count, from: props.count });
	if (seen.count !== props.count) {
		setSeen({ count: props.count, from: seen.count });
	}

	const shown = Math.max(Math.min(props.count, MAX_TOKENS), 0);
	return (
		<div className='resource-tokens' aria-hidden={true}>
			{Array.from({ length: shown }, (_, n) => <span key={n} className={`resource-token ${props.kind}${n >= seen.from ? ' arrived' : ''}`} style={{ '--token-order': n - seen.from } as CSSProperties} />)}
			<span className='resource-tokens-end' />
		</div>
	);
};
