import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Check, Pause, Timer } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { SessionSet } from '@/domain/types';
import { useApp } from '@/state/app';
import { Button } from '../components/Button';
import { Chip, Stepper } from '../components/Inputs';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import { useNow } from './useNow';

export interface SetResult {
  reps: number;
  load: number | null;
  rir: number | null;
  pain: boolean;
}

const RIR_OPTIONS = [0, 1, 2, 3, 4];

/**
 * Logging block for the current set: target, editable reps/seconds and load,
 * optional RIR and pain flag, and the big one-tap "Done" button. Remount it
 * with `key={set.id}` so it starts from the planned values of each set.
 */
export function SetEntry({
  set,
  label,
  timeBased,
  unilateral,
  onComplete,
  disabled,
}: {
  set: SessionSet;
  label: string;
  timeBased: boolean;
  unilateral: boolean;
  onComplete: (r: SetResult) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const f = useFormat();
  const loadStep = useApp((s) => s.prefs.loadStep);
  const [reps, setReps] = useState(set.planned.reps);
  const [load, setLoad] = useState<number | null>(set.planned.load);
  const [rir, setRir] = useState<number | null>(null);
  const [pain, setPain] = useState(false);
  // Hold timer for time-based sets (counts up, absolute timestamps).
  const [holdStart, setHoldStart] = useState<number | null>(null);
  const now = useNow(holdStart != null, 200);
  const held = holdStart != null ? Math.floor((now - holdStart) / 1000) : 0;
  const reached = useRef(false);
  useEffect(() => {
    if (holdStart != null && held >= set.planned.reps && !reached.current) {
      reached.current = true;
      void import('@/services/feedback').then((m) => {
        m.haptic('success');
        void m.playRestEnd();
      });
    }
  }, [held, holdStart, set.planned.reps]);

  const toggleHold = () => {
    if (holdStart == null) {
      reached.current = false;
      setHoldStart(Date.now());
    } else {
      setReps(Math.max(1, held));
      setHoldStart(null);
    }
  };

  const isWarm = set.kind === 'warmup';
  const unitLabel = timeBased ? t('common.sec') : t('common.repsUnit');
  const doneLabel = timeBased ? `${t('workout.done')} · ${f.clock(reps)}` : t('workout.doneWith', { reps: `${reps} ${unitLabel}` });

  return (
    <View style={styles.wrap}>
      <View style={styles.headRow}>
        <Txt variant="label" caps color={isWarm ? 'textSecondary' : 'accentText'}>
          {label}
        </Txt>
        <Txt variant="small" color="textSecondary">
          {t('workout.target')}: {timeBased ? f.clock(set.planned.reps) : `${set.planned.reps} ${unitLabel}`}
          {set.planned.load != null ? ` · ${f.weight(set.planned.load)}` : ''}
          {set.planned.rir != null ? ` · ${t('workout.rirShort')} ${set.planned.rir}` : ''}
          {unilateral ? ` · ${t('workout.perSide')}` : ''}
        </Txt>
      </View>

      <View style={styles.steppers}>
        <Stepper
          style={styles.flex}
          size="lg"
          label={timeBased ? t('workout.actualSeconds') : t('workout.actualReps')}
          value={reps}
          min={0}
          max={timeBased ? 3600 : 999}
          step={timeBased ? 5 : 1}
          format={timeBased ? (v) => f.clock(v) : undefined}
          onChange={(v) => v != null && setReps(v)}
          testID="entry-reps"
        />
        <Stepper
          style={styles.flex}
          size="lg"
          label={`${t('workout.load')} (${f.unit})`}
          value={load == null ? null : f.weightValue(load)}
          allowNull
          nullLabel="—"
          min={0}
          max={f.unit === 'kg' ? 1000 : 2200}
          step={loadStep}
          decimals={2}
          format={(v) => f.num(v, 2)}
          onChange={(v) => setLoad(v == null ? null : f.toKg(v))}
          testID="entry-load"
        />
      </View>

      {timeBased ? (
        <Button
          label={holdStart != null ? `${f.clock(held)} / ${f.clock(set.planned.reps)}` : t('workout.holdTimer')}
          icon={holdStart != null ? Pause : Timer}
          variant="secondary"
          size="lg"
          full
          onPress={toggleHold}
          testID="entry-hold"
        />
      ) : null}

      {!isWarm ? (
        <View style={styles.rirRow}>
          <Txt variant="micro" color="textSecondary" caps style={{ marginRight: space.xs }}>
            {t('workout.rirShort')}
          </Txt>
          {RIR_OPTIONS.map((r) => (
            <Chip key={r} small label={r === 4 ? '4+' : String(r)} selected={rir === r} onPress={() => setRir(rir === r ? null : r)} testID={`entry-rir-${r}`} />
          ))}
          <View style={{ flex: 1 }} />
          <Chip small label={t('workout.painShort')} selected={pain} onPress={() => setPain(!pain)} testID="entry-pain" />
        </View>
      ) : null}
      {pain ? (
        <Txt variant="micro" color="textSecondary" style={[styles.painNote, { borderColor: palette.line, borderRadius: radius.md }]}>
          {t('workout.painHint')}
        </Txt>
      ) : null}

      <Button
        label={doneLabel}
        icon={Check}
        size="xl"
        full
        disabled={disabled}
        onPress={() => {
          setHoldStart(null);
          onComplete({ reps, load, rir, pain });
        }}
        testID="entry-done"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  headRow: { gap: 2 },
  steppers: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  rirRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexWrap: 'wrap' },
  painNote: { padding: space.sm, borderWidth: StyleSheet.hairlineWidth },
});
