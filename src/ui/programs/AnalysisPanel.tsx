import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Info, Shuffle } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { analyzeProgram, type ProgramAnalysis } from '@/domain/analysis';
import { MUSCLE_GROUPS } from '@/domain/taxonomy';
import type { ProgramDay } from '@/domain/types';
import { loadStepKg, useActiveProfile, useApp } from '@/state/app';
import { metaLookup, useLibrary } from '@/state/library';
import { BodyMap } from '../components/BodyMap';
import { Button } from '../components/Button';
import { Tag } from '../components/Feedback';
import { Row, Section, Surface } from '../components/Layout';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';

export function useProgramAnalysis(days: ProgramDay[]): ProgramAnalysis {
  const byId = useLibrary((s) => s.byId);
  const prefs = useApp((s) => s.prefs);
  return useMemo(() => analyzeProgram(days, metaLookup(byId), loadStepKg(prefs)), [days, byId, prefs]);
}

/** Translated imbalance note (never alarmist; informative only). */
export function imbalanceText(t: TFunction, key: string, params: Record<string, string | number>): string {
  const p: Record<string, string | number> = { ...params };
  if (typeof params.group === 'string') p.group = t(`taxonomy.groups.${params.group}`);
  return t(`builder.imbalance.${key}`, p);
}

/**
 * Weekly totals, muscle distribution (body map + group bars), equipment and
 * informative notes for a set of program days. Pure presentation over
 * `analyzeProgram`; every number shown is an estimate and labelled as such.
 */
export function AnalysisPanel({ days, showNotes = true, compact = false, onAdapt }: { days: ProgramDay[]; showNotes?: boolean; compact?: boolean; onAdapt?: () => void }) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const f = useFormat();
  const profile = useActiveProfile();
  const a = useProgramAnalysis(days);
  const totalSets = a.days.reduce((s, d) => s + d.setCount, 0);
  const totalReps = a.days.reduce((s, d) => s + d.totalReps, 0);
  const maxGroup = Math.max(1, ...MUSCLE_GROUPS.map((g) => a.weeklyGroupSets[g] ?? 0));
  const maxMuscle = Math.max(1, ...Object.values(a.weeklyMuscleSets));
  const heat: Record<string, number> = {};
  for (const [m, v] of Object.entries(a.weeklyMuscleSets)) heat[m] = v / maxMuscle;
  const available = new Set(profile?.equipment ?? []);
  const missing = a.equipment.filter((e) => !available.has(e));

  if (totalSets === 0) {
    return (
      <Surface>
        <Txt color="textSecondary">{t('builder.noExercisesYet')}</Txt>
      </Surface>
    );
  }

  return (
    <View style={{ gap: space.md }}>
      <Surface>
        <View style={styles.totals}>
          <Total label={t('builder.totalSets')} value={String(totalSets)} />
          <Total label={t('builder.totalReps')} value={totalReps ? f.num(totalReps) : '—'} />
          <Total label={t('builder.avgSession')} value={t('common.approxMinutes', { count: Math.max(1, Math.round(a.averageSessionSeconds / 60)) })} />
        </View>
        <Txt variant="micro" color="textTertiary" style={{ marginTop: space.sm }}>
          {t('builder.estimatedNote')}
        </Txt>
      </Surface>

      <Section title={t('programs.fields.distribution')}>
        <Surface>
          {!compact ? (
            <View style={{ alignItems: 'center', marginBottom: space.md }}>
              <BodyMap values={heat} width={300} showLabels={false} />
            </View>
          ) : null}
          {MUSCLE_GROUPS.filter((g) => (a.weeklyGroupSets[g] ?? 0) > 0).map((g) => {
            const v = a.weeklyGroupSets[g] ?? 0;
            return (
              <View key={g} style={styles.barRow} accessible accessibilityLabel={`${t(`taxonomy.groups.${g}`)}: ${f.num(v, 1)}`}>
                <Txt variant="small" style={styles.barLabel} numberOfLines={1}>
                  {t(`taxonomy.groups.${g}`)}
                </Txt>
                <View style={[styles.barTrack, { backgroundColor: palette.surfaceAlt }]}>
                  <View style={[styles.barFill, { width: `${(v / maxGroup) * 100}%`, backgroundColor: palette.chartMark }]} />
                </View>
                <Txt variant="smallStrong" tabular style={styles.barValue}>
                  {f.num(v, 1)}
                </Txt>
              </View>
            );
          })}
        </Surface>
      </Section>

      <Section title={t('programs.fields.equipment')}>
        <Surface>
          {a.equipment.length === 0 ? (
            <Txt color="textSecondary">{t('common.bodyweight')}</Txt>
          ) : (
            <Row wrap gap={space.xs}>
              {a.equipment.map((e) => (
                <Tag key={e} label={t(`taxonomy.equipment.${e}`)} tone={available.has(e) ? 'neutral' : 'warning'} />
              ))}
            </Row>
          )}
          {profile ? (
            <Txt variant="small" color={missing.length ? 'warning' : 'textSecondary'} style={{ marginTop: space.sm }}>
              {missing.length ? t('programs.needsEquipment', { profile: profile.name }) : t('programs.matchesProfile')}
            </Txt>
          ) : null}
          {profile && missing.length && onAdapt ? (
            <Button label={t('adapt.action', { profile: profile.name })} icon={Shuffle} variant="secondary" onPress={onAdapt} style={{ marginTop: space.md, alignSelf: 'flex-start' }} testID="program-adapt" />
          ) : null}
        </Surface>
      </Section>

      {showNotes ? (
        <Section title={t('builder.imbalances')}>
          <Surface>
            {a.imbalances.length === 0 ? (
              <Txt color="textSecondary">{t('builder.noImbalances')}</Txt>
            ) : (
              a.imbalances.map((imb, i) => (
                <View key={`${imb.key}-${i}`} style={styles.note}>
                  <Info size={16} color={palette.info} />
                  <Txt variant="small" style={{ flex: 1 }}>
                    {imbalanceText(t, imb.key, imb.params)}
                  </Txt>
                </View>
              ))
            )}
          </Surface>
        </Section>
      ) : null}
    </View>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.total}>
      <Txt variant="number" tabular>
        {value}
      </Txt>
      <Txt variant="micro" color="textSecondary">
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  totals: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  total: { flex: 1, gap: 2 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 5 },
  barLabel: { width: 92 },
  barTrack: { flex: 1, height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill },
  barValue: { width: 36, textAlign: 'right' },
  note: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', paddingVertical: space.xs },
});
