import { Text as RNText, type TextProps, type TextStyle, type StyleProp } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import type { Palette, TypeVariant } from '../theme/tokens';

export type ColorKey = keyof Omit<Palette, 'heat'>;

export interface TxtProps extends TextProps {
  variant?: TypeVariant;
  color?: ColorKey;
  /** Uppercase + tracking, used for section labels and tab titles. */
  caps?: boolean;
  align?: TextStyle['textAlign'];
  tabular?: boolean;
  style?: StyleProp<TextStyle>;
}

export function Txt({ variant = 'body', color = 'text', caps, align, tabular, style, ...rest }: TxtProps) {
  const theme = useTheme();
  const base = theme.type[variant];
  return (
    <RNText
      maxFontSizeMultiplier={variant === 'hero' || variant === 'display' ? 1.3 : 1.6}
      {...rest}
      style={[
        base,
        { color: theme.palette[color] },
        caps && { textTransform: 'uppercase' },
        align && { textAlign: align },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
