import type { ComponentType, ReactNode } from 'react';
import { playSound } from '@/services/feedback';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { LucideProps } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, touch } from '../theme/tokens';
import { Txt } from './Text';
import Animated from 'react-native-reanimated';
import { COMPOSITED, useJelly } from '../motion/jelly';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'quiet';
export type ButtonSize = 'md' | 'lg' | 'xl';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  onLongPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ComponentType<LucideProps>;
  iconRight?: ComponentType<LucideProps>;
  disabled?: boolean;
  loading?: boolean;
  full?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  testID?: string;
  children?: ReactNode;
  /** Screen-reader label when it should differ from the visible one. */
  accessibilityLabel?: string;
}

const HEIGHT: Record<ButtonSize, number> = { md: touch.min, lg: touch.large, xl: touch.xl };

export function Button({
  label,
  onPress,
  onLongPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  disabled,
  loading,
  full,
  style,
  accessibilityHint,
  testID,
  children,
  accessibilityLabel,
}: ButtonProps) {
  const { palette } = useTheme();
  const colors = {
    primary: { bg: palette.accent, fg: palette.onAccent, border: palette.accent, pressed: palette.accentPressed },
    secondary: { bg: palette.surface, fg: palette.text, border: palette.lineStrong, pressed: palette.surfacePressed },
    ghost: { bg: 'transparent', fg: palette.text, border: palette.lineStrong, pressed: palette.surfacePressed },
    quiet: { bg: 'transparent', fg: palette.accentText, border: 'transparent', pressed: palette.surfacePressed },
    danger: { bg: 'transparent', fg: palette.danger, border: palette.danger, pressed: palette.surfacePressed },
  }[variant];
  const fg = disabled ? palette.textTertiary : colors.fg;
  const jelly = useJelly(size === 'md' ? 1 : 0.8);
  return (
    <Animated.View style={[{ alignSelf: full ? 'stretch' : 'auto' }, style, COMPOSITED, jelly.style]}>
    <Pressable
      testID={testID}
      onPressIn={jelly.pressIn}
      onPressOut={jelly.pressOut}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress ? () => { playSound('tap'); onPress(); } : undefined}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: HEIGHT[size],
          backgroundColor: pressed ? colors.pressed : disabled && variant === 'primary' ? palette.surfacePressed : colors.bg,
          borderColor: disabled ? palette.line : colors.border,
          paddingHorizontal: size === 'md' ? space.lg : space.xl,
          flexGrow: 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {Icon ? <Icon size={size === 'md' ? 18 : 22} color={fg} strokeWidth={2.25} /> : null}
          <Txt variant={size === 'md' ? 'bodyStrong' : 'heading'} style={{ color: fg }} numberOfLines={1}>
            {label}
          </Txt>
          {children}
          {IconRight ? <IconRight size={size === 'md' ? 18 : 22} color={fg} strokeWidth={2.25} /> : null}
        </View>
      )}
    </Pressable>
    </Animated.View>
  );
}

export interface IconButtonProps {
  icon: ComponentType<LucideProps>;
  label: string;
  onPress?: () => void;
  onLongPress?: () => void;
  size?: number;
  color?: string;
  active?: boolean;
  disabled?: boolean;
  bordered?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function IconButton({ icon: Icon, label, onPress, onLongPress, size = touch.min, color, active, disabled, bordered, style, testID }: IconButtonProps) {
  const { palette } = useTheme();
  const jelly = useJelly(1.3);
  return (
    <Animated.View style={[style, COMPOSITED, jelly.style]}>
    <Pressable
      testID={testID}
      onPressIn={jelly.pressIn}
      onPressOut={jelly.pressOut}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: !!active }}
      disabled={disabled}
      hitSlop={size < touch.min ? (touch.min - size) / 2 : 0}
      onPress={onPress ? () => { playSound('tap'); onPress(); } : undefined}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: radius.md,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: active ? palette.accent : pressed ? palette.surfacePressed : 'transparent',
          borderWidth: bordered ? 1 : 0,
          borderColor: palette.lineStrong,
        },
      ]}
    >
      <Icon
        size={Math.round(size * 0.46)}
        color={disabled ? palette.textTertiary : active ? palette.onAccent : (color ?? palette.text)}
        strokeWidth={2.25}
      />
    </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
