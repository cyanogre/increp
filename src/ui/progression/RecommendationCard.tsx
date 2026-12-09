import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Check, Pencil, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { RecommendationStatus, SetConfiguration } from '@/domain/types';
import type { StoredRecommendation } from '@/data/repos/recommendations';
import { useApp } from '@/state/app';
import { Button } from '../components/Button';
import { Sheet, Tag } from '../components/Feedback';
import { Stepper } from '../components/Inputs';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import { RECOMMENDATION_FIELDS, changeLines, fieldValue, recommendationReason, type RecommendationField } from './text';

type Decision = 'accepted' | 'rejected' | 'modified';

/**
 * One progression recommendation: what changes, why, and the user's decision.
 * The engine proposes; nothing is applied until the user accepts or modifies.
 */
export function RecommendationCard({
  rec,
  title,
  base,
  status,
  onResolve,
  testID,
}: {
  rec: StoredRecommendation;
  title: string;
  /** Current configuration the change would apply to (for "from" values). */
  base: SetConfiguration | null;
  status: RecommendationStatus;
  onResolve: (decision: Decision, changes?: Partial<SetConfiguration>) => Promise<void> | void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const { palette } = useTheme();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const maintain = rec.kind === 'maintain';
  const lines = changeLines(rec, base, t, f);
  const pending = status === 'pending';

  const resolve = async (d: Decision, changes?: Partial<SetConfiguration>) => {
    setBusy(true);
    try {
      await onResolve(d, changes);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View testID={testID} style={[styles.card, { backgroundColor: palette.surface, borderColor: maintain ? palette.line : palette.lineStrong }]}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Txt variant="smallStrong" numberOfLines={2}>
            {title}
          </Txt>
          <Txt variant="micro" color={maintain ? 'textSecondary' : 'accentText'} caps>
            {t(`progression.kinds.${rec.kind}`)}
          </Txt>
        </View>
        {rec.temporary ? <Tag label={t('progression.temporary')} tone="info" /> : null}
      </View>
      <Txt variant="small" color="textSecondary">
        {recommendationReason(rec, t, f)}
      </Txt>
      {lines.map((l) => (
        <Txt key={l} variant="bodyStrong" tabular>
          {l}
        </Txt>
      ))}
      {!maintain ? (
        <Txt variant="micro" color="textTertiary">
          {t(`progression.confidence.${rec.confidence}`)}
        </Txt>
      ) : null}
      {!maintain && pending ? (
        <View style={styles.actions}>
          <Button label={t('common.accept')} icon={Check} onPress={() => resolve('accepted')} disabled={busy} style={{ flex: 1 }} testID={testID ? `${testID}-accept` : undefined} />
          <Button label={t('common.modify')} icon={Pencil} variant="secondary" onPress={() => setEditing(true)} disabled={busy} style={{ flex: 1 }} />
          <Button label={t('common.reject')} icon={X} variant="ghost" onPress={() => resolve('rejected')} disabled={busy} style={{ flex: 1 }} testID={testID ? `${testID}-reject` : undefined} />
        </View>
      ) : !maintain ? (
        <Txt variant="smallStrong" color={status === 'rejected' || status === 'expired' ? 'textSecondary' : 'accentText'}>
          {t(`progression.status.${status}`)}
        </Txt>
      ) : null}
      {editing ? (
        <ModifySheet
          rec={rec}
          base={base}
          onClose={() => setEditing(false)}
          onSave={(changes) => {
            setEditing(false);
            void resolve('modified', changes);
          }}
        />
      ) : null}
    </View>
  );
}

const LIMITS: Record<RecommendationField, { min: number; max: number; step: number }> = {
  startLoad: { min: 0, max: 1000, step: 2.5 },
  startReps: { min: 1, max: 100, step: 1 },
  repIncrement: { min: 0, max: 10, step: 1 },
  setCount: { min: 1, max: 12, step: 1 },
  restSeconds: { min: 0, max: 600, step: 15 },
};

function ModifySheet({
  rec,
  base,
  onClose,
  onSave,
}: {
  rec: StoredRecommendation;
  base: SetConfiguration | null;
  onClose: () => void;
  onSave: (changes: Partial<SetConfiguration>) => void;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const loadStep = useApp((s) => s.prefs.loadStep);
  const timeBased = base?.tracking === 'time';
  const fields = RECOMMENDATION_FIELDS.filter((k) => rec.changes[k] !== undefined);
  const [values, setValues] = useState<Partial<Record<RecommendationField, number>>>(() => {
    const v: Partial<Record<RecommendationField, number>> = {};
    for (const k of fields) {
      const x = rec.changes[k];
      if (typeof x === 'number') v[k] = x;
    }
    return v;
  });

  return (
    <Sheet
      visible
      onClose={onClose}
      title={t('progression.modifyTitle')}
      footer={<Button label={t('common.apply')} full onPress={() => onSave(values)} testID="rec-modify-apply" />}
    >
      <Txt variant="small" color="textSecondary" style={{ marginBottom: space.md }}>
        {t('progression.modifyHint')}
      </Txt>
      <View style={{ gap: space.lg }}>
        {fields.map((k) => {
          const lim = LIMITS[k];
          const isLoad = k === 'startLoad';
          const v = values[k];
          return (
            <View key={k} style={{ gap: space.xs }}>
              <Stepper
                size="lg"
                label={`${t(`progression.fields.${k}`)}${isLoad ? ` (${f.unit})` : ''}`}
                value={v == null ? null : isLoad ? f.weightValue(v) : v}
                min={lim.min}
                max={isLoad && f.unit === 'lb' ? 2200 : lim.max}
                step={isLoad ? loadStep : k === 'startReps' && timeBased ? 5 : lim.step}
                decimals={isLoad ? 2 : 0}
                format={(x) => (isLoad ? f.num(x, 2) : k === 'restSeconds' ? f.rest(x) : f.num(x, 0))}
                onChange={(x) => x != null && setValues((s) => ({ ...s, [k]: isLoad ? f.toKg(x) : x }))}
              />
              {base ? (
                <Txt variant="micro" color="textSecondary">
                  {t('progression.current', { value: fieldValue(k, base[k], f, timeBased) })}
                </Txt>
              ) : null}
            </View>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
});
