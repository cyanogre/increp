import { Text as RNText, type TextProps, type TextStyle, type StyleProp } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import type { Palette, TypeVariant } from '../theme/tokens';

export type ColorKey = keyof Omit<Palette, 'heat' | 'belts'>;

export interface TxtProps extends TextProps {
  variant?: TypeVariant;
  color?: ColorKey;
  align?: TextStyle['textAlign'];
  tabular?: boolean;
  style?: StyleProp<TextStyle>;
}

export function Txt({ variant = 'body', color = 'text', align, tabular, style, ...rest }: TxtProps) {
  const theme = useTheme();
  const base = theme.type[variant];
  return (
    <RNText
      maxFontSizeMultiplier={variant === 'hero' || variant === 'display' ? 1.3 : 1.6}
      {...rest}
      style={[
        base,
        { color: theme.palette[color] },
        align && { textAlign: align },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
