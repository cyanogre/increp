import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { sanitizeWeekPlan } from '@/data/repos/programs';
import type { WeekKind, WeekModifier } from '@/domain/types';
import { weekOfKind, weekPlanPreset } from '@/domain/weekPlan';
import { Chip, Segmented, Stepper } from '../components/Inputs';
import { Row, Surface } from '../components/Layout';
import { Txt } from '../components/Text';
import { space } from '../theme/tokens';

/** Program-level progression (layer 3): one modifier per week. */
export function WeekPlanEditor({ plan, weeks, onChange }: { plan: WeekModifier[]; weeks: number; onChange: (p: WeekModifier[]) => void }) {
  const { t } = useTranslation();
  const safe = sanitizeWeekPlan(plan, weeks);
  const update = (i: number, patch: Partial<WeekModifier>) => onChange(safe.map((w, j) => (j === i ? { ...w, ...patch } : w)));
  const sign = (n: number) => (n > 0 ? `+${n}` : String(n));
  return (
    <View style={{ gap: space.md }}>
      <Txt variant="small" color="textSecondary">
        {t('builder.weekPlanHint')}
      </Txt>
      <Row wrap gap={space.xs}>
        <Chip small label={t('builder.weekPresets.flat')} onPress={() => onChange(weekPlanPreset('flat', weeks))} />
        <Chip small label={t('builder.weekPresets.deloadLast')} onPress={() => onChange(weekPlanPreset('deloadLast', weeks))} />
        <Chip small label={t('builder.weekPresets.blocks')} onPress={() => onChange(weekPlanPreset('blocks', weeks))} />
      </Row>
      {safe.map((w, i) => (
        <Surface key={i} tone="surfaceAlt">
          <Txt variant="label" caps color="textSecondary" style={{ marginBottom: space.sm }}>
            {t('common.week')} {i + 1}
          </Txt>
          <Segmented<WeekKind>
            value={w.kind}
            onChange={(kind) => update(i, weekOfKind(kind))}
            options={(['base', 'build', 'peak', 'deload'] as const).map((k) => ({ value: k, label: t(`programs.weekKind.${k}`) }))}
          />
          <View style={styles.grid}>
            <Stepper style={styles.cell} label={t('builder.week.reps')} value={w.repsDelta} min={-10} max={10} format={sign} onChange={(v) => v != null && update(i, { repsDelta: v })} />
            <Stepper style={styles.cell} label={t('builder.week.sets')} value={w.setsDelta} min={-5} max={5} format={sign} onChange={(v) => v != null && update(i, { setsDelta: v })} />
            <Stepper style={styles.cell} label={t('builder.week.load')} value={w.loadPercent} min={30} max={150} step={5} unit="%" onChange={(v) => v != null && update(i, { loadPercent: v })} />
            <Stepper style={styles.cell} label={t('builder.week.rir')} value={w.rirDelta} min={-5} max={5} format={sign} onChange={(v) => v != null && update(i, { rirDelta: v })} />
          </View>
        </Surface>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  cell: { flexBasis: '47%', flexGrow: 1 },
});
