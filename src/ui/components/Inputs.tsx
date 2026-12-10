import { useEffect, useRef, useState, type ComponentRef, type ComponentType, type ReactNode } from 'react';
import { playSound } from '@/services/feedback';
import { Platform, Pressable, StyleSheet, Switch, TextInput, View, type StyleProp, type ViewStyle, type TextInputProps } from 'react-native';
import { Check, ChevronRight, Minus, Plus, type LucideProps } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { clamp, roundDecimals } from '@/domain/units';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, touch } from '../theme/tokens';
import { Txt } from './Text';
import Animated from 'react-native-reanimated';
import { COMPOSITED, useJelly } from '../motion/jelly';

// ---------------------------------------------------------------------------
// ListRow
// ---------------------------------------------------------------------------

export interface ListRowProps {
  title: string;
  subtitle?: string;
  value?: string;
  icon?: ComponentType<LucideProps>;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  chevron?: boolean;
  destructive?: boolean;
  selected?: boolean;
  disabled?: boolean;
  divider?: boolean;
  testID?: string;
  numberOfLines?: number;
}

export function ListRow({ title, subtitle, value, icon: Icon, left, right, onPress, onLongPress, chevron, destructive, selected, disabled, divider = true, testID, numberOfLines = 2 }: ListRowProps) {
  const { palette } = useTheme();
  const content = (
    <>
      {Icon ? <Icon size={20} color={destructive ? palette.danger : palette.textSecondary} strokeWidth={2} /> : null}
      {left}
      <View style={styles.flex}>
        <Txt variant="bodyStrong" color={destructive ? 'danger' : disabled ? 'textTertiary' : 'text'} numberOfLines={numberOfLines}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="small" color="textSecondary" numberOfLines={numberOfLines}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {value ? (
        <Txt variant="small" color="textSecondary" numberOfLines={1} style={styles.value}>
          {value}
        </Txt>
      ) : null}
      {right}
      {selected ? <Check size={20} color={palette.accentText} strokeWidth={2.5} /> : null}
      {chevron ? <ChevronRight size={18} color={palette.textTertiary} /> : null}
    </>
  );
  const rowStyle = [styles.row, divider && { borderBottomColor: palette.line, borderBottomWidth: StyleSheet.hairlineWidth }];
  if (!onPress && !onLongPress) return <View testID={testID} style={rowStyle}>{content}</View>;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected: !!selected }}
      disabled={disabled}
      onPress={onPress ? () => { playSound('tap'); onPress(); } : undefined}
      onLongPress={onLongPress}
      style={({ pressed }) => [rowStyle, pressed && { backgroundColor: palette.surfacePressed }]}
    >
      {content}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Chip
// ---------------------------------------------------------------------------

export function Chip({ label, selected, onPress, icon: Icon, count, testID, small }: { label: string; selected?: boolean; onPress?: () => void; icon?: ComponentType<LucideProps>; count?: number; testID?: string; small?: boolean }) {
  const { palette } = useTheme();
  const fg = selected ? palette.onAccent : palette.text;
  const jelly = useJelly(1.2);
  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) jelly.wobble(0.8);
    mounted.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);
  return (
    <Animated.View style={[COMPOSITED, jelly.style]}>
    <Pressable
      testID={testID}
      onPressIn={jelly.pressIn}
      onPressOut={jelly.pressOut}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress ? () => { playSound('select'); onPress(); } : undefined}
      hitSlop={small ? 6 : 0}
      style={({ pressed }) => [
        styles.chip,
        {
          minHeight: small ? 32 : 38,
          backgroundColor: selected ? palette.accent : pressed ? palette.surfacePressed : palette.surface,
          borderColor: selected ? palette.accent : palette.lineStrong,
        },
      ]}
    >
      {Icon ? <Icon size={15} color={fg} strokeWidth={2.25} /> : null}
      <Txt variant="smallStrong" style={{ color: fg }} numberOfLines={1}>
        {label}
      </Txt>
      {count != null ? (
        <Txt variant="micro" style={{ color: selected ? palette.onAccent : palette.textSecondary }}>
          {count}
        </Txt>
      ) : null}
    </Pressable>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Segmented control
// ---------------------------------------------------------------------------

export function Segmented<T extends string | number>({ options, value, onChange, testID }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; testID?: string }) {
  const { palette } = useTheme();
  return (
    <View testID={testID} accessibilityRole="tablist" style={[styles.segmented, { backgroundColor: palette.surfaceAlt, borderColor: palette.line }]}>
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: sel }}
            onPress={() => {
              if (o.value !== value) playSound('select');
              onChange(o.value);
            }}
            style={[styles.segment, sel && { backgroundColor: palette.surface, borderColor: palette.lineStrong }]}
          >
            <Txt variant="smallStrong" color={sel ? 'text' : 'textSecondary'} numberOfLines={1}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Stepper (numeric field with −/+ and direct entry)
// ---------------------------------------------------------------------------

export interface StepperProps {
  value: number | null;
  onChange: (v: number | null) => void;
  step?: number;
  min?: number;
  max?: number;
  decimals?: number;
  unit?: string;
  label?: string;
  size?: 'md' | 'lg';
  allowNull?: boolean;
  nullLabel?: string;
  /** Value the first +/− press jumps to when the field is empty (e.g. 170 cm). */
  startAt?: number;
  format?: (v: number) => string;
  /** Convert the shown value to/from the stored value (e.g. kg ↔ lb). */
  testID?: string;
  invalid?: boolean;
  style?: StyleProp<ViewStyle>;
}

function parseNumber(s: string): number | null {
  const n = Number(s.replace(',', '.').trim());
  return s.trim() === '' || !Number.isFinite(n) ? null : n;
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 9999, decimals = 0, unit, label, size = 'md', allowNull, nullLabel = '—', startAt, format, testID, invalid, style }: StepperProps) {
  const { palette, type } = useTheme();
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const fmt = (v: number) => (format ? format(v) : String(roundDecimals(v, decimals)));
  const big = size === 'lg';
  const btn = big ? touch.large : touch.min;

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const commit = () => {
    setEditing(false);
    const n = parseNumber(text);
    if (n == null) {
      if (allowNull && text.trim() === '') onChange(null);
      return;
    }
    onChange(clamp(roundDecimals(n, decimals), min, max));
  };
  const bump = (dir: 1 | -1) => {
    // From "not set", the first + jumps to the first useful value (e.g. 2.5 kg, not 0).
    if (value == null) {
      if (startAt != null) return onChange(clamp(startAt, min, max));
      onChange(dir > 0 ? clamp(min > 0 ? min : step, min, max) : min);
      return;
    }
    const next = clamp(roundDecimals(value + dir * step, Math.max(decimals, 2)), min, max);
    onChange(next);
  };

  return (
    <View testID={testID} style={style}>
      {label ? (
        <Txt variant="micro" color="textSecondary" style={{ marginBottom: space.xs }}>
          {label}
        </Txt>
      ) : null}
      <View style={[styles.stepper, { borderColor: invalid ? palette.danger : palette.lineStrong, backgroundColor: palette.surface, height: btn }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label ?? ''} −${step}`}
          onPress={() => {
            playSound('select');
            bump(-1);
          }}
          disabled={value != null && value <= min}
          style={({ pressed }) => [styles.stepBtn, { width: btn, backgroundColor: pressed ? palette.surfacePressed : 'transparent' }]}
        >
          <Minus size={big ? 24 : 18} color={value != null && value <= min ? palette.textTertiary : palette.text} strokeWidth={2.5} />
        </Pressable>
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ text: value == null ? nullLabel : `${fmt(value)} ${unit ?? ''}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => bump(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
          onPress={() => {
            setText(value == null ? '' : String(roundDecimals(value, decimals)));
            setEditing(true);
          }}
          style={[styles.stepValue, { borderColor: palette.line }]}
        >
          {editing ? (
            <TextInput
              ref={inputRef}
              value={text}
              onChangeText={setText}
              onBlur={commit}
              onSubmitEditing={commit}
              keyboardType={decimals > 0 ? 'decimal-pad' : 'number-pad'}
              returnKeyType="done"
              selectTextOnFocus
              accessibilityLabel={label ?? t('common.edit')}
              style={[big ? type.title : type.number, styles.input, { color: palette.text }]}
            />
          ) : (
            <View style={styles.valueRow}>
              {value == null && nullLabel.length > 3 ? (
                <Txt variant="smallStrong" color="textSecondary" align="center" numberOfLines={2}>
                  {nullLabel}
                </Txt>
              ) : (
                <Txt variant={big ? 'title' : 'number'} tabular numberOfLines={1}>
                  {value == null ? nullLabel : fmt(value)}
                </Txt>
              )}
              {unit && value != null ? (
                <Txt variant="micro" color="textSecondary">
                  {unit}
                </Txt>
              ) : null}
            </View>
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label ?? ''} +${step}`}
          onPress={() => {
            playSound('select');
            bump(1);
          }}
          disabled={value != null && value >= max}
          style={({ pressed }) => [styles.stepBtn, { width: btn, backgroundColor: pressed ? palette.surfacePressed : 'transparent' }]}
        >
          <Plus size={big ? 24 : 18} color={value != null && value >= max ? palette.textTertiary : palette.text} strokeWidth={2.5} />
        </Pressable>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Text field & toggle row
// ---------------------------------------------------------------------------

export function TextField({ label, error, style, ...props }: TextInputProps & { label?: string; error?: string | null }) {
  const { palette, type } = useTheme();
  return (
    <View style={style as StyleProp<ViewStyle>}>
      {label ? (
        <Txt variant="micro" color="textSecondary" style={{ marginBottom: space.xs }}>
          {label}
        </Txt>
      ) : null}
      <TextInput
        placeholderTextColor={palette.textTertiary}
        accessibilityLabel={label}
        {...props}
        style={[
          type.body,
          styles.field,
          { color: palette.text, backgroundColor: palette.surface, borderColor: error ? palette.danger : palette.lineStrong },
          props.multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: space.md },
        ]}
      />
      {error ? (
        <Txt variant="small" color="danger" style={{ marginTop: space.xs }}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

export function ToggleRow({ title, subtitle, value, onChange, testID }: { title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void; testID?: string }) {
  const { palette } = useTheme();
  return (
    <ListRow
      testID={testID}
      title={title}
      subtitle={subtitle}
      onPress={() => {
        playSound(value ? 'toggle-off' : 'toggle-on');
        onChange(!value);
      }}
      right={
        <Switch
          value={value}
          onValueChange={(v) => {
            playSound(v ? 'toggle-on' : 'toggle-off');
            onChange(v);
          }}
          accessibilityLabel={title}
          trackColor={{ false: palette.lineStrong, true: palette.accent }}
          thumbColor={value ? palette.onAccent : palette.textSecondary}
          ios_backgroundColor={palette.lineStrong}
          // react-native-web paints the "on" thumb with its own teal unless told otherwise.
          {...(Platform.OS === 'web' ? ({ activeThumbColor: palette.onAccent } as object) : null)}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.xs },
  value: { maxWidth: '45%', textAlign: 'right' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1 },
  segmented: { flexDirection: 'row', borderRadius: radius.md, borderWidth: 1, padding: 3, gap: 3 },
  segment: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: space.sm },
  stepper: { flexDirection: 'row', alignItems: 'stretch', borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  stepBtn: { alignItems: 'center', justifyContent: 'center' },
  stepValue: { flex: 1, alignItems: 'center', justifyContent: 'center', borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.xs },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  input: { textAlign: 'center', minWidth: 60, padding: 0 },
  field: { borderWidth: 1, borderRadius: radius.md, minHeight: touch.min + 4, paddingHorizontal: space.md },
});
