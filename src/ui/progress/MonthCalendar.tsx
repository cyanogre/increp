import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { addDays, dayKey, startOfDay, startOfWeek } from '@/domain/stats';
import { IconButton } from '../components/Button';
import { Hanko, type HankoGlyph } from '../decor/Decor';
import { JellyIn } from '../motion/jelly';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';

export interface DayRange {
  from: number;
  to: number;
}

/**
 * Month grid (weeks start on Monday). Shows trained days and, in range mode,
 * lets the user pick a custom period: first tap = start, second tap = end.
 */
export function MonthCalendar({
  month,
  onMonthChange,
  activity,
  stamps,
  range,
  onDayPress,
  maxDate,
  today: todayTs,
  testID,
}: {
  /** Any timestamp inside the month shown. */
  month: number;
  onMonthChange: (month: number) => void;
  /** Sessions per day key (YYYY-MM-DD). */
  activity?: Map<string, number>;
  /** Stamp card mode: a hanko per trained day instead of a dot. */
  stamps?: Map<string, HankoGlyph>;
  range?: DayRange | null;
  onDayPress?: (day: number) => void;
  maxDate?: number;
  /** Highlights this day as today (pass the screen's clock). */
  today?: number;
  testID?: string;
}) {
  const { palette } = useTheme();
  const { t } = useTranslation();
  const f = useFormat();
  const first = useMemo(() => {
    const d = new Date(month);
    return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  }, [month]);
  const monthIndex = new Date(first).getMonth();
  const weeks = useMemo(() => {
    const out: number[][] = [];
    let day = startOfWeek(first, 1);
    for (let w = 0; w < 6; w++) {
      const row: number[] = [];
      for (let i = 0; i < 7; i++) {
        row.push(day);
        day = addDays(day, 1);
      }
      if (w > 3 && new Date(row[0]).getMonth() !== monthIndex) break;
      out.push(row);
    }
    return out;
  }, [first, monthIndex]);
  const weekdays = weeks[0].map((d) => f.weekday(d).replace('.', '').slice(0, 2));
  const rawTitle = new Intl.DateTimeFormat(f.locale, { month: 'long', year: 'numeric' }).format(first);
  const title = rawTitle.charAt(0).toLocaleUpperCase(f.locale) + rawTitle.slice(1);
  const today = todayTs != null ? startOfDay(todayTs) : null;
  const limit = maxDate != null ? startOfDay(maxDate) : null;
  const shift = (n: number) => {
    const d = new Date(first);
    onMonthChange(new Date(d.getFullYear(), d.getMonth() + n, 1).getTime());
  };
  const nextDisabled = limit != null && new Date(first).getMonth() === new Date(limit).getMonth() && new Date(first).getFullYear() === new Date(limit).getFullYear();

  return (
    <View testID={testID}>
      <View style={styles.head}>
        <IconButton icon={ChevronLeft} label={t('common.previous')} onPress={() => shift(-1)} />
        <Txt variant="heading" style={{ flex: 1, textAlign: 'center' }}>
          {title}
        </Txt>
        <IconButton icon={ChevronRight} label={t('common.next')} onPress={() => shift(1)} disabled={nextDisabled} />
      </View>
      <View style={styles.row}>
        {weekdays.map((w, i) => (
          <Txt key={i} variant="micro" color="textTertiary" style={styles.weekday}>
            {w}
          </Txt>
        ))}
      </View>
      {weeks.map((row) => (
        <View key={row[0]} style={styles.row}>
          {row.map((d) => {
            const inMonth = new Date(d).getMonth() === monthIndex;
            const count = activity?.get(dayKey(d)) ?? 0;
            const stamp = inMonth ? stamps?.get(dayKey(d)) : undefined;
            const disabled = limit != null && d > limit;
            const inRange = !!range && d >= startOfDay(range.from) && d <= startOfDay(range.to);
            const edge = !!range && (d === startOfDay(range.from) || d === startOfDay(range.to));
            const label = `${f.date(d, 'long')}${count ? ` · ${t('common.sessions', { count })}` : ''}`;
            return (
              <Pressable
                key={d}
                disabled={!onDayPress || disabled}
                onPress={() => onDayPress?.(d)}
                accessibilityRole={onDayPress ? 'button' : undefined}
                accessibilityLabel={label}
                accessibilityState={{ selected: edge || inRange, disabled }}
                style={[
                  styles.cell,
                  inRange && { backgroundColor: palette.accentMuted },
                  edge && { backgroundColor: palette.accent },
                ]}
                testID={testID ? `${testID}-${dayKey(d)}` : undefined}
              >
                {stamp ? (
                  <JellyIn key={`${d}-${stamp}`} delay={(new Date(d).getDate() % 7) * 40} style={styles.stamp}>
                    <Hanko size={34} glyph={stamp} rotate={((new Date(d).getDate() * 37) % 17) - 8} color={edge ? palette.onAccent : palette.accentText} />
                  </JellyIn>
                ) : null}
                <Txt
                  variant={stamp ? 'micro' : 'smallStrong'}
                  tabular
                  style={[
                    {
                      color: edge ? palette.onAccent : stamp ? palette.textTertiary : !inMonth || disabled ? palette.textTertiary : d === today ? palette.accentText : palette.text,
                      opacity: inMonth ? 1 : 0.5,
                    },
                    stamp ? styles.stampedDay : null,
                  ]}
                >
                  {new Date(d).getDate()}
                </Txt>
                {stamps ? null : count > 0 ? <View style={[styles.dot, { backgroundColor: edge ? palette.onAccent : palette.chartMark }]} /> : <View style={styles.dotSpace} />}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: space.xs },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: space.xs },
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, gap: 2 },
  stamp: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  stampedDay: { position: 'absolute', top: 0, left: 2, fontSize: 9, lineHeight: 11 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotSpace: { height: 6 },
});
