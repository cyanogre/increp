import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Plus, RotateCcw, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { estimateExerciseSeconds, generateLadder, LIMITS, setOverride, summarizeLadder, validateSetConfiguration, withSetCount } from '@/domain/ladder';
import type { SetConfiguration, SetOverride } from '@/domain/types';
import { useApp, loadStepKg } from '@/state/app';
import { Button, IconButton } from '../components/Button';
import { Segmented, Stepper } from '../components/Inputs';
import { Ladder, stepsFromPlan } from '../components/Ladder';
import { Surface } from '../components/Layout';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';

export function SetConfigEditor({ config, onChange, unilateral = false, showTracking = true }: { config: SetConfiguration; onChange: (c: SetConfiguration) => void; unilateral?: boolean; showTracking?: boolean }) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const f = useFormat();
  const prefs = useApp((s) => s.prefs);
  const stepKg = loadStepKg(prefs);
  const [editing, setEditing] = useState<number | null>(null);
  const isTime = config.tracking === 'time';
  const planned = useMemo(() => generateLadder(config, stepKg), [config, stepKg]);
  const summary = useMemo(() => summarizeLadder(planned), [planned]);
  const issues = useMemo(() => validateSetConfiguration(config), [config]);
  const seconds = estimateExerciseSeconds(config, stepKg, unilateral);
  const set = (patch: Partial<SetConfiguration>) => onChange({ ...config, ...patch });
  const loadLabel = (kg: number | null) => (kg == null ? null : f.weight(kg));
  const workIndexOffset = planned.filter((p) => p.kind === 'warmup').length;
  const issueFor = (field: string) => issues.find((i) => i.field === field);

  return (
    <View style={styles.gap}>
      <Surface>
        <Ladder
          steps={stepsFromPlan(planned, loadLabel)}
          timeBased={isTime}
          preview
          height={150}
          onPressStep={(i) => (i >= workIndexOffset ? setEditing(i - workIndexOffset) : undefined)}
        />
        <Txt variant="micro" color="textSecondary" style={{ marginTop: space.sm }}>
          {t('sets.formula', { start: config.startReps, inc: config.repIncrement })} · {t('sets.perSetHint')}
        </Txt>
        <View style={[styles.totals, { borderTopColor: palette.line }]}>
          <Total label={isTime ? t('sets.totalSeconds') : t('sets.totalReps')} value={isTime ? f.clock(summary.totalReps) : String(summary.totalReps)} />
          <Total label={t('sets.setCount')} value={String(summary.setCount)} />
          <Total label={t('sets.volume')} value={summary.volume != null ? f.volume(summary.volume) : '—'} />
          <Total label={t('sets.duration')} value={t('common.approxMinutes', { count: Math.max(1, Math.round(seconds / 60)) })} />
        </View>
      </Surface>

      {editing != null && editing < config.setCount ? (
        <OverrideEditor
          index={editing}
          config={config}
          planned={planned[workIndexOffset + editing]}
          onChange={(o) => onChange(setOverride(config, editing, o))}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {showTracking ? (
        <Segmented
          value={config.tracking}
          onChange={(v) => set({ tracking: v, startReps: v === 'time' ? Math.max(10, config.startReps) : Math.min(config.startReps, 30) })}
          options={[
            { value: 'reps', label: t('sets.trackingReps') },
            { value: 'time', label: t('sets.trackingTime') },
          ]}
        />
      ) : null}

      <View style={styles.grid}>
        <Stepper
          style={styles.cell}
          label={isTime ? t('sets.startSeconds') : t('sets.startReps')}
          value={config.startReps}
          step={isTime ? 5 : 1}
          min={isTime ? LIMITS.seconds.min : LIMITS.reps.min}
          max={isTime ? LIMITS.seconds.max : 100}
          onChange={(v) => v != null && set({ startReps: v })}
          invalid={!!issueFor('startReps')}
        />
        <Stepper
          style={styles.cell}
          label={t('sets.increment')}
          value={config.repIncrement}
          step={isTime ? 5 : 1}
          min={-20}
          max={isTime ? 120 : 20}
          format={(v) => (v > 0 ? `+${v}` : String(v))}
          onChange={(v) => v != null && set({ repIncrement: v })}
        />
        <Stepper style={styles.cell} label={t('sets.setCount')} value={config.setCount} min={1} max={LIMITS.setCount.max} onChange={(v) => v != null && onChange(withSetCount(config, v))} />
        <Stepper
          style={styles.cell}
          label={`${t('sets.rest')} (s)`}
          value={config.restSeconds}
          step={15}
          min={0}
          max={LIMITS.rest.max}
          onChange={(v) => v != null && set({ restSeconds: v })}
        />
        <Stepper
          style={styles.cell}
          label={t('sets.startLoad')}
          value={config.startLoad == null ? null : f.weightValue(config.startLoad)}
          step={prefs.loadStep}
          decimals={2}
          min={0}
          max={f.weightValue(LIMITS.load.max)}
          unit={f.unit}
          allowNull
          nullLabel={t('sets.loadDecided')}
          onChange={(v) => set({ startLoad: v == null ? null : f.toKg(v) })}
        />
        <Stepper
          style={styles.cell}
          label={t('sets.loadIncrement')}
          value={f.weightValue(config.loadIncrement)}
          step={prefs.loadStep}
          decimals={2}
          min={-100}
          max={100}
          unit={f.unit}
          format={(v) => (v > 0 ? `+${f.num(v, 2)}` : f.num(v, 2))}
          onChange={(v) => set({ loadIncrement: v == null ? 0 : f.toKg(v) })}
        />
        <Stepper
          style={styles.cell}
          label={t('sets.targetRir')}
          value={config.targetRir}
          min={0}
          max={10}
          allowNull
          onChange={(v) => set({ targetRir: v })}
        />
        <Stepper
          style={styles.cell}
          label={t('sets.targetRpe')}
          value={config.targetRpe}
          min={1}
          max={10}
          allowNull
          onChange={(v) => set({ targetRpe: v })}
        />
      </View>

      <View>
        <Txt variant="label" color="textSecondary" caps style={{ marginBottom: space.sm }}>
          {t('sets.warmups')}
        </Txt>
        {config.warmups.map((w, i) => (
          <View key={i} style={[styles.warm, { borderColor: palette.line }]}>
            <Txt variant="smallStrong" style={{ width: 28 }}>
              {i + 1}
            </Txt>
            <Stepper style={styles.flex} value={w.reps} min={1} max={30} unit={t('common.reps', { count: w.reps }).replace(/^\d+\s*/, '')} onChange={(v) => v != null && set({ warmups: config.warmups.map((x, j) => (j === i ? { ...x, reps: v } : x)) })} />
            <Stepper style={styles.flex} value={w.loadPercent} step={5} min={0} max={100} unit="%" onChange={(v) => v != null && set({ warmups: config.warmups.map((x, j) => (j === i ? { ...x, loadPercent: v } : x)) })} />
            <IconButton icon={X} label={t('common.remove')} onPress={() => set({ warmups: config.warmups.filter((_, j) => j !== i) })} />
          </View>
        ))}
        {config.warmups.length < LIMITS.warmups.max ? (
          <Button
            label={t('sets.addWarmup')}
            variant="ghost"
            icon={Plus}
            onPress={() => set({ warmups: [...config.warmups, { reps: config.warmups.length ? 5 : 8, loadPercent: config.warmups.length ? 70 : 50 }] })}
          />
        ) : null}
      </View>

      {issues.length ? (
        <View style={styles.gapSm}>
          {issues.map((i, k) => (
            <Txt key={k} variant="small" color={i.severity === 'error' ? 'danger' : 'warning'}>
              {t(`sets.issues.${i.code}`)}
            </Txt>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.total}>
      <Txt variant="number" tabular numberOfLines={1}>
        {value}
      </Txt>
      <Txt variant="micro" color="textSecondary" caps numberOfLines={2}>
        {label}
      </Txt>
    </View>
  );
}

function OverrideEditor({ index, config, planned, onChange, onClose }: { index: number; config: SetConfiguration; planned: { reps: number; load: number | null; restSeconds: number } | undefined; onChange: (o: SetOverride | null) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const f = useFormat();
  const prefs = useApp((s) => s.prefs);
  const o = config.overrides[String(index)] ?? {};
  const isTime = config.tracking === 'time';
  if (!planned) return null;
  return (
    <View style={[styles.override, { borderColor: palette.accent, backgroundColor: palette.surface }]}>
      <View style={styles.overrideHead}>
        <Txt variant="heading" caps style={styles.flex}>
          {t('sets.setLabel', { n: index + 1 })}
          {Object.keys(o).length ? ` · ${t('sets.overridden')}` : ''}
        </Txt>
        {Object.keys(o).length ? <IconButton icon={RotateCcw} label={t('sets.resetSet')} onPress={() => onChange(null)} /> : null}
        <IconButton icon={X} label={t('common.close')} onPress={onClose} />
      </View>
      <View style={styles.grid}>
        <Stepper
          style={styles.cell}
          label={isTime ? t('sets.startSeconds') : t('workout.targetReps')}
          value={planned.reps}
          step={isTime ? 5 : 1}
          min={1}
          max={isTime ? LIMITS.seconds.max : LIMITS.reps.max}
          onChange={(v) => v != null && onChange({ ...o, reps: v })}
        />
        <Stepper
          style={styles.cell}
          label={t('workout.load')}
          value={planned.load == null ? null : f.weightValue(planned.load)}
          step={prefs.loadStep}
          decimals={2}
          min={0}
          max={f.weightValue(LIMITS.load.max)}
          unit={f.unit}
          allowNull
          nullLabel={t('common.noLoad')}
          onChange={(v) => onChange({ ...o, load: v == null ? null : f.toKg(v) })}
        />
        <Stepper style={styles.cell} label={`${t('sets.rest')} (s)`} value={planned.restSeconds} step={15} min={0} max={LIMITS.rest.max} onChange={(v) => v != null && onChange({ ...o, restSeconds: v })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: space.lg },
  gapSm: { gap: space.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  cell: { flexBasis: '46%', flexGrow: 1 },
  totals: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, marginTop: space.md, paddingTop: space.md },
  total: { flex: 1, alignItems: 'flex-start', gap: 2 },
  warm: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.sm },
  override: { borderWidth: 1.5, borderRadius: radius.md, padding: space.md, gap: space.md },
  overrideHead: { flexDirection: 'row', alignItems: 'center' },
});

