/**
 * Review sheet for equipment swaps. Each proposed change is one row:
 * current exercise (muted, struck through) above the replacement (strong),
 * each with its thumbnail, and a checkbox so the user picks which swaps to
 * accept. Opened through `reviewSwaps`, which resolves with the accepted
 * swaps (or null when dismissed). Nothing is applied here.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArrowDown, Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import type { ProposedSwap } from '@/state/actions';
import { useLibrary } from '@/state/library';
import { Button } from '../components/Button';
import { ExerciseImage } from '../components/ExerciseImage';
import { Sheet } from '../components/Feedback';
import { Txt } from '../components/Text';
import { playSound } from '@/services/feedback';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';

interface Request {
  profile: string;
  swaps: ProposedSwap[];
  resolve: (accepted: ProposedSwap[] | null) => void;
}

const useSwapReview = create<{ current: Request | null }>(() => ({ current: null }));

export function reviewSwaps(profile: string, swaps: ProposedSwap[]): Promise<ProposedSwap[] | null> {
  return new Promise((resolve) => {
    useSwapReview.getState().current?.resolve(null);
    useSwapReview.setState({ current: { profile, swaps, resolve } });
  });
}

export function SwapReviewHost() {
  const current = useSwapReview((s) => s.current);
  // Remount per request so the checkboxes start fresh.
  return current ? <SwapReview key={current.swaps.map((s) => s.programExerciseId).join()} request={current} /> : null;
}

function SwapReview({ request }: { request: Request }) {
  const { t } = useTranslation();
  const doable = request.swaps.filter((s) => s.toId);
  const missing = request.swaps.filter((s) => !s.toId);
  const [chosen, setChosen] = useState(() => new Set(doable.map((s) => s.programExerciseId)));
  const close = (accepted: ProposedSwap[] | null) => {
    useSwapReview.setState({ current: null });
    request.resolve(accepted);
  };
  const toggle = (id: string) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <Sheet
      visible
      onClose={() => close(null)}
      title={t('adapt.title', { profile: request.profile })}
      testID="swap-review"
      footer={
        <View style={styles.footer}>
          <Button label={t('common.cancel')} variant="ghost" onPress={() => close(null)} style={styles.flex} testID="swap-cancel" />
          <Button
            label={t('adapt.confirmCount', { count: chosen.size })}
            onPress={() => close(doable.filter((s) => chosen.has(s.programExerciseId)))}
            disabled={chosen.size === 0}
            style={styles.wide}
            testID="swap-confirm"
          />
        </View>
      }
    >
      <Txt color="textSecondary" style={{ marginBottom: space.md }}>
        {t('adapt.intro')}
      </Txt>
      <View style={{ gap: space.sm }}>
        {doable.map((s) => (
          <SwapRow key={s.programExerciseId} swap={s} selected={chosen.has(s.programExerciseId)} onToggle={() => toggle(s.programExerciseId)} />
        ))}
      </View>
      {missing.length ? (
        <View style={{ marginTop: space.lg, gap: space.xs }}>
          <Txt variant="label">{t('adapt.keptTitle')}</Txt>
          {missing.map((s) => (
            <Txt key={s.programExerciseId} variant="small" color="textSecondary">
              {s.fromName}
            </Txt>
          ))}
          <Txt variant="micro" color="textSecondary">
            {t('adapt.keptNote')}
          </Txt>
        </View>
      ) : null}
    </Sheet>
  );
}

function SwapRow({ swap, selected, onToggle }: { swap: ProposedSwap; selected: boolean; onToggle: () => void }) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const byId = useLibrary((s) => s.byId);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={t('adapt.rowLabel', { from: swap.fromName, to: swap.toName })}
      onPress={() => {
        playSound('select');
        onToggle();
      }}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? palette.surfacePressed : palette.surface,
          borderColor: selected ? palette.accent : palette.line,
          borderWidth: selected ? 2 : 1,
        },
      ]}
    >
      <View style={styles.pair}>
        <View style={styles.line}>
          <ExerciseImage exercise={byId.get(swap.fromId)} size={40} style={{ opacity: 0.55 }} />
          <Txt variant="small" color="textSecondary" style={[styles.flex, styles.struck]} numberOfLines={2}>
            {swap.fromName}
          </Txt>
        </View>
        <View style={styles.arrow}>
          <ArrowDown size={16} color={palette.accentText} />
        </View>
        <View style={styles.line}>
          <ExerciseImage exercise={byId.get(swap.toId!)} size={40} />
          <Txt variant="bodyStrong" style={styles.flex} numberOfLines={2}>
            {swap.toName}
          </Txt>
        </View>
      </View>
      <View style={[styles.check, { borderColor: selected ? palette.accent : palette.lineStrong, backgroundColor: selected ? palette.accent : 'transparent' }]}>
        {selected ? <Check size={16} color={palette.onAccent} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wide: { flex: 1.4 },
  footer: { flexDirection: 'row', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, padding: space.md },
  pair: { flex: 1 },
  // Thumbnails share one column; names start on the same vertical line.
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  // The arrow sits centred under the 40 pt thumbnail column.
  arrow: { width: 40, alignItems: 'center', paddingVertical: 2 },
  struck: { textDecorationLine: 'line-through' },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
