import { ConfigProvider, theme as antdTheme } from 'antd';
import { ReactNode } from 'react';
import { useTheme } from '@/hooks/use-theme';

interface Props {
	children: ReactNode;
}

export const AppTheme = (props: Props) => {
	const { theme } = useTheme();
	const isDark = theme === 'dark';

	return (
		<ConfigProvider
			// colorInfo matches the accent too: antd uses it for Progress (the stamina gauge),
			// info alerts and icons, and it would otherwise stay antd's default blue.
			// colorText matches --fs-text in tokens.scss; antd's dark default (0.85) is dimmer
			// than the rest of the app's text, while its light default already matches
			theme={{
				algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
				token: isDark ?
					{ colorPrimary: '#4a86e8', colorInfo: '#4a86e8', colorLink: '#7ba7e0', colorBgBase: '#18191b', colorText: 'rgba(255, 255, 255, 0.95)' }
					: { colorPrimary: '#1e5bb8', colorInfo: '#1e5bb8', colorLink: '#1e5bb8', colorBgLayout: '#e6e8ec' }
			}}
		>
			{props.children}
		</ConfigProvider>
	);
};
