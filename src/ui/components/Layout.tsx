import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme/ThemeProvider';
import { layout, radius, space } from '../theme/tokens';
import { IconButton } from './Button';
import { Txt } from './Text';

export interface ScreenProps {
  title?: string;
  /** Large condensed title used by the main tabs. */
  large?: boolean;
  subtitle?: string;
  back?: boolean;
  onBack?: () => void;
  right?: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  scrollProps?: ScrollViewProps;
  testID?: string;
}

export function Screen({ title, large, subtitle, back, onBack, right, scroll = true, footer, children, contentStyle, scrollProps, testID }: ScreenProps) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const header = title || back || right ? (
    <Header title={title} large={large} subtitle={subtitle} back={back} onBack={onBack} right={right} />
  ) : null;
  const body = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: footer ? space.lg : space.xxxl + insets.bottom }, contentStyle]}
      {...scrollProps}
    >
      <View style={styles.center}>{children}</View>
    </ScrollView>
  ) : (
    <View style={[styles.flex, contentStyle]}>{children}</View>
  );
  return (
    <View testID={testID} style={[styles.flex, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
      {header}
      {body}
      {footer ? (
        <View style={[styles.footer, { borderTopColor: palette.line, backgroundColor: palette.bg, paddingBottom: Math.max(insets.bottom, space.md) }]}>
          <View style={styles.center}>{footer}</View>
        </View>
      ) : null}
    </View>
  );
}

export function Header({
  title,
  large,
  subtitle,
  back,
  onBack,
  right,
}: Pick<ScreenProps, 'title' | 'large' | 'subtitle' | 'back' | 'onBack' | 'right'>) {
  const router = useRouter();
  const { t } = useTranslation();
  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  if (large) {
    return (
      <View style={styles.largeHeader}>
        <View style={styles.flex}>
          <Txt variant="display" accessibilityRole="header" numberOfLines={1}>
            {title}
          </Txt>
          {subtitle ? (
            <Txt variant="small" color="textSecondary" numberOfLines={2}>
              {subtitle}
            </Txt>
          ) : null}
        </View>
        {right ? <View style={styles.actions}>{right}</View> : null}
      </View>
    );
  }
  return (
    <View style={styles.header}>
      {back ? <IconButton icon={ChevronLeft} label={t('common.back')} onPress={goBack} /> : <View style={{ width: space.sm }} />}
      <View style={styles.flex}>
        {title ? (
          <Txt variant="heading" numberOfLines={1} accessibilityRole="header">
            {title}
          </Txt>
        ) : null}
        {subtitle ? (
          <Txt variant="micro" color="textSecondary" numberOfLines={1}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right ? <View style={styles.actions}>{right}</View> : null}
    </View>
  );
}

export function Section({
  title,
  action,
  children,
  style,
  first,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  first?: boolean;
}) {
  const { palette } = useTheme();
  return (
    <View style={[{ marginTop: first ? space.sm : space.xxl }, style]}>
      {title || action ? (
        <View style={styles.sectionHead}>
          {title ? (
            <View style={[styles.flex, styles.sectionTitle]}>
              <View style={[styles.sectionMark, { backgroundColor: palette.accent }]} />
              <Txt variant="label" color="textSecondary" accessibilityRole="header" style={styles.flex}>
                {title}
              </Txt>
            </View>
          ) : (
            <View style={styles.flex} />
          )}
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Flat surface block. No shadow; a hairline border separates it. */
export function Surface({ children, style, padded = true, tone = 'surface' }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean; tone?: 'surface' | 'surfaceAlt' }) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        { backgroundColor: palette[tone], borderRadius: radius.lg, borderWidth: 1, borderColor: palette.line },
        padded && { padding: space.lg },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Divider({ inset = 0, style }: { inset?: number; style?: StyleProp<ViewStyle> }) {
  const { palette } = useTheme();
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: palette.line, marginLeft: inset }, style]} />;
}

export function Row({ children, gap = space.sm, style, wrap }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

export function Spacer({ size = space.lg }: { size?: number }) {
  return <View style={{ height: size }} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm },
  center: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: space.xs, gap: space.xs },
  largeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: layout.screenPadding,
    paddingTop: space.md,
    paddingBottom: space.sm,
    gap: space.sm,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginBottom: space.sm, minHeight: 24 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  sectionMark: { width: 4, height: 14, borderRadius: 2 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: layout.screenPadding, paddingTop: space.md },
});
