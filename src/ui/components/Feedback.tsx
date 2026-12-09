import { useEffect, type ComponentType, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { X, type LucideProps } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme/ThemeProvider';
import { layout, radius, space } from '../theme/tokens';
import { Button, IconButton } from './Button';
import { Txt } from './Text';
import { Mascot } from '../mascot/Mascot';
import type { PoseName } from '../mascot/art';
import { Illustration } from '../illustrations/Illustration';
import type { ArtName } from '../illustrations/registry';

// ---------------------------------------------------------------------------
// Bottom sheet
// ---------------------------------------------------------------------------

export function Sheet({ visible, onClose, title, children, footer, scroll = true, testID }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; footer?: ReactNode; scroll?: boolean; testID?: string }) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <Pressable style={[styles.overlay, { backgroundColor: palette.overlay }]} onPress={onClose} accessibilityLabel={t('common.close')} />
        <View testID={testID} style={[styles.sheet, { backgroundColor: palette.bg, borderColor: palette.lineStrong, paddingBottom: Math.max(insets.bottom, space.lg) }]}>
          <View style={[styles.grabber, { backgroundColor: palette.lineStrong }]} />
          <View style={styles.sheetHead}>
            <Txt variant="heading" style={styles.flex} accessibilityRole="header" numberOfLines={2}>
              {title ?? ''}
            </Txt>
            <IconButton icon={X} label={t('common.close')} onPress={onClose} />
          </View>
          {scroll ? (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetBody}>
              {children}
            </ScrollView>
          ) : (
            <View style={styles.sheetBody}>{children}</View>
          )}
          {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Confirmation dialog (works on web too, unlike Alert.alert)
// ---------------------------------------------------------------------------

interface DialogRequest {
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  resolve: (ok: boolean) => void;
}

const useDialog = create<{ current: DialogRequest | null }>(() => ({ current: null }));

export function confirmDialog(req: Omit<DialogRequest, 'resolve'>): Promise<boolean> {
  return new Promise((resolve) => {
    useDialog.getState().current?.resolve(false);
    useDialog.setState({ current: { ...req, resolve } });
  });
}

export function DialogHost() {
  const current = useDialog((s) => s.current);
  const { palette } = useTheme();
  const { t } = useTranslation();
  const close = (ok: boolean) => {
    current?.resolve(ok);
    useDialog.setState({ current: null });
  };
  return (
    <Modal visible={!!current} transparent animationType="fade" onRequestClose={() => close(false)}>
      <View style={[styles.dialogWrap, { backgroundColor: palette.overlay }]}>
        <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: palette.surface, borderColor: palette.lineStrong }]}>
          <Txt variant="heading" accessibilityRole="header">
            {current?.title}
          </Txt>
          {current?.body ? (
            <Txt variant="body" color="textSecondary" style={{ marginTop: space.sm }}>
              {current.body}
            </Txt>
          ) : null}
          <View style={styles.dialogActions}>
            <Button label={current?.cancelLabel ?? t('common.cancel')} variant="ghost" onPress={() => close(false)} style={styles.flex} testID="dialog-cancel" />
            <Button
              label={current?.confirmLabel ?? t('common.confirm')}
              variant={current?.destructive ? 'danger' : 'primary'}
              onPress={() => close(true)}
              style={styles.flex}
              testID="dialog-confirm"
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Toast (with optional action, e.g. Undo)
// ---------------------------------------------------------------------------

interface ToastState {
  id: number;
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
  duration: number;
}

const useToastStore = create<ToastState>(() => ({ id: 0, message: null, duration: 2600 }));

export function toast(message: string, opts: { actionLabel?: string; onAction?: () => void; duration?: number } = {}) {
  useToastStore.setState((s) => ({ id: s.id + 1, message, actionLabel: opts.actionLabel, onAction: opts.onAction, duration: opts.duration ?? (opts.actionLabel ? 4500 : 2600) }));
}

export function ToastHost({ bottomOffset = 0 }: { bottomOffset?: number }) {
  const { id, message, actionLabel, onAction, duration } = useToastStore();
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!message) return;
    const h = setTimeout(() => useToastStore.setState({ message: null }), duration);
    return () => clearTimeout(h);
  }, [id, message, duration]);
  if (!message) return null;
  return (
    <View pointerEvents="box-none" style={[styles.toastWrap, { bottom: insets.bottom + bottomOffset + space.lg }]}>
      <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.toast, { backgroundColor: palette.text }]}>
        <Txt variant="smallStrong" style={[styles.flex, { color: palette.bg }]}>
          {message}
        </Txt>
        {actionLabel ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onAction?.();
              useToastStore.setState({ message: null });
            }}
            hitSlop={10}
            style={styles.toastAction}
          >
            <Txt variant="smallStrong" style={{ color: palette.bg, textDecorationLine: 'underline' }}>
              {actionLabel}
            </Txt>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Empty state, progress bar, tag
// ---------------------------------------------------------------------------

export function EmptyState({ icon: Icon, mascot, art, title, body, action }: { icon?: ComponentType<LucideProps>; mascot?: PoseName; art?: ArtName; title: string; body?: string; action?: ReactNode }) {
  const { palette } = useTheme();
  return (
    <View style={[styles.empty, { borderColor: palette.lineStrong, backgroundColor: mascot || art ? palette.surface : 'transparent' }]}>
      {art ? <Illustration name={art} size={170} /> : mascot ? <Mascot pose={mascot} size={mascot === 'rest' ? 220 : 128} style={{ marginBottom: space.xs }} /> : Icon ? <Icon size={28} color={palette.textSecondary} strokeWidth={1.75} /> : null}
      <Txt variant="bodyStrong" align="center">
        {title}
      </Txt>
      {body ? (
        <Txt variant="small" color="textSecondary" align="center">
          {body}
        </Txt>
      ) : null}
      {action ? <View style={{ marginTop: space.sm }}>{action}</View> : null}
    </View>
  );
}

export function ProgressBar({ value, height = 4, color, label }: { value: number; height?: number; color?: string; label?: string }) {
  const { palette } = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height, backgroundColor: palette.line, borderRadius: radius.xs, overflow: 'hidden' }}
    >
      <View style={{ width: `${pct * 100}%`, height, backgroundColor: color ?? palette.accent }} />
    </View>
  );
}

export function Tag({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'accent' | 'warning' | 'danger' | 'info' }) {
  const { palette } = useTheme();
  const fg = { neutral: palette.textSecondary, accent: palette.accentText, warning: palette.warning, danger: palette.danger, info: palette.info }[tone];
  return (
    <View style={[styles.tag, { borderColor: tone === 'neutral' ? palette.lineStrong : fg }]}>
      <Txt variant="micro" style={{ color: fg, letterSpacing: 0.6 }} numberOfLines={1}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: StyleSheet.absoluteFill,
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '90%',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    borderBottomWidth: 0,
    alignSelf: 'center',
    width: '100%',
    maxWidth: layout.maxContentWidth + 40,
  },
  grabber: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: space.sm },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: layout.screenPadding, paddingRight: space.xs, paddingTop: space.xs },
  sheetBody: { paddingHorizontal: layout.screenPadding, paddingBottom: space.lg },
  sheetFooter: { paddingHorizontal: layout.screenPadding, paddingTop: space.sm },
  dialogWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  dialog: { width: '100%', maxWidth: 420, borderRadius: radius.lg, borderWidth: 1, padding: space.xl },
  dialogActions: { flexDirection: 'row', gap: space.sm, marginTop: space.xl },
  toastWrap: { position: 'absolute', left: space.lg, right: space.lg, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.md, maxWidth: 520, width: '100%' },
  toastAction: { paddingVertical: space.xs },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.xl, borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.lg },
  tag: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
});
