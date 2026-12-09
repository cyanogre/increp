import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Copy, Play } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { getTemplate, templateDays, tr } from '@/content/programs';
import { changeProgramStatus, createProgramFromTemplate } from '@/state/actions';
import { Button } from '@/ui/components/Button';
import { EmptyState, Tag, confirmDialog, toast } from '@/ui/components/Feedback';
import { Row, Screen, Section, Surface } from '@/ui/components/Layout';
import { Txt } from '@/ui/components/Text';
import { AnalysisPanel } from '@/ui/programs/AnalysisPanel';
import { adaptToEquipmentFlow, boostFocusFlow } from '@/ui/programs/adapt';
import { DayView, WeekPlanStrip, weekModifierText } from '@/ui/programs/DayView';
import { space } from '@/ui/theme/tokens';

/** Official template detail. Templates are read-only: actions create copies. */
export default function TemplateDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const tpl = getTemplate(id);
  const lang = i18n.language;
  const days = useMemo(() => (tpl ? templateDays(tpl, lang).days : []), [tpl, lang]);
  const [busy, setBusy] = useState(false);
  const [week, setWeek] = useState<number | null>(null);

  if (!tpl) {
    return (
      <Screen back title={t('programs.title')}>
        <EmptyState title={t('programs.templateNotFound')} />
      </Screen>
    );
  }

  const use = async (edit: boolean) => {
    setBusy(true);
    try {
      const res = await createProgramFromTemplate(tpl.id);
      if (res.missing.length) toast(t('programs.importMissing', { count: res.missing.length }));
      else toast(t('programs.usedTemplate'));
      // Proposals only: each one asks before changing the new copy.
      await adaptToEquipmentFlow(res.id, t, { quietWhenNothing: true });
      await boostFocusFlow(res.id, t);
      if (edit) {
        router.replace({ pathname: '/program/edit/[id]', params: { id: res.id } });
        return;
      }
      const activate = await confirmDialog({
        title: t('programs.confirm.activateTitle'),
        body: t('programs.activateNowBody'),
        confirmLabel: t('programs.actions.activate'),
        cancelLabel: t('programs.later'),
      });
      if (activate) await changeProgramStatus(res.id, 'active');
      router.replace({ pathname: '/program/[id]', params: { id: res.id } });
    } finally {
      setBusy(false);
    }
  };

  const w = week ? tpl.weekPlan[week - 1] : null;

  return (
    <Screen
      back
      title={t('programs.templateBadge')}
      footer={
        <View style={styles.footer}>
          <Button label={t('programs.actions.editCopy')} variant="secondary" icon={Copy} onPress={() => use(true)} disabled={busy} style={{ flex: 1 }} />
          <Button label={t('programs.actions.use')} icon={Play} onPress={() => use(false)} loading={busy} style={{ flex: 1.4 }} testID="template-use" />
        </View>
      }
    >
      <Txt variant="label" color="accentText">
        {t(`programs.goal.${tpl.goal}`)} · {t(`programs.level.${tpl.level}`)}
      </Txt>
      <Txt variant="display" accessibilityRole="header">
        {tr(tpl.name, lang)}
      </Txt>
      <Txt color="textSecondary" style={{ marginTop: space.xs }}>
        {tr(tpl.description, lang)}
      </Txt>
      <Row wrap gap={space.xs} style={{ marginTop: space.md }}>
        <Tag label={t('common.daysPerWeek', { count: tpl.daysPerWeek })} />
        <Tag label={t('common.weeks', { count: tpl.weeks })} />
        {tpl.tags.map((tag) => (
          <Tag key={tag} label={t(`programs.tags.${tag}`)} />
        ))}
      </Row>

      <Section title={t('programs.fields.strategy')}>
        <Surface>
          <Txt>{tr(tpl.strategy, lang)}</Txt>
        </Surface>
      </Section>

      <Section title={t('programs.fields.weekPlan')}>
        <Surface>
          <WeekPlanStrip plan={tpl.weekPlan} current={week ?? undefined} onPress={(n) => setWeek(week === n ? null : n)} />
          {w ? (
            <Txt variant="small" color="textSecondary" style={{ marginTop: space.sm }}>
              {t('common.week')} {week} · {t(`programs.weekKind.${w.kind}`)} — {weekModifierText(t, w)}
            </Txt>
          ) : (
            <Txt variant="micro" color="textTertiary" style={{ marginTop: space.sm }}>
              {t('programs.weekTapHint')}
            </Txt>
          )}
        </Surface>
      </Section>

      <Section title={t('programs.fields.days')}>
        <View style={{ gap: space.md }}>
          {days.map((d, i) => (
            <DayView key={d.id} day={d} index={i} />
          ))}
        </View>
      </Section>

      <Section title={t('builder.totals')}>
        <AnalysisPanel days={days} />
      </Section>

      <Section title={t('programs.fields.instructions')}>
        <Surface>
          <Txt>{tr(tpl.instructions, lang)}</Txt>
        </Surface>
      </Section>

      <Section title={t('programs.fields.rationale')}>
        <Surface>
          <Txt>{tr(tpl.rationale, lang)}</Txt>
        </Surface>
      </Section>
      <Txt variant="micro" color="textTertiary" style={{ marginTop: space.lg }}>
        {t('programs.templateVersion', { version: tpl.version })}
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', gap: space.sm },
});
