import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ProgramTemplate } from '@/content/programs';
import { tr } from '@/content/programs';
import type { Program } from '@/domain/types';
import { ProgressBar, Tag } from '../components/Feedback';
import { Txt } from '../components/Text';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';
import { LadderGlyph } from './LadderGlyph';
import { Image } from 'expo-image';
import type { TemplateTag } from '@/content/programs/types';
import { ART } from '@/ui/illustrations/registry';

export interface TemplateInfo {
  template: ProgramTemplate;
  minutes: number;
  /** Estimated kcal per session (null without body weight). */
  kcal: number | null;
  equipment: string[];
  compatible: boolean | null;
  /** Share of the weekly sets per muscle group (0–1). */
  groupShare: Partial<Record<string, number>>;
}

/** Cover scene by where the program is meant to be trained. */
function coverFor(tags: readonly TemplateTag[]) {
  if (tags.includes('no_equipment') || tags.includes('calisthenics')) return ART['program-outdoor'];
  if (tags.includes('home')) return ART['program-home'];
  return ART['program-gym'];
}

export function TemplateCard({ info, onPress }: { info: TemplateInfo; onPress: () => void }) {
  const { t, i18n } = useTranslation();
  const { palette, reduceMotion } = useTheme();
  const tpl = info.template;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? palette.surfacePressed : palette.surface, borderColor: palette.line }]}
      testID={`template-${tpl.id}`}
    >
      <Image source={coverFor(tpl.tags)} style={styles.cover} contentFit="cover" contentPosition="top" autoplay={!reduceMotion} cachePolicy="memory-disk" accessible={false} />
      <View style={styles.cardHead}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="label" color="accentText">
            {t(`programs.goal.${tpl.goal}`)} · {t(`programs.level.${tpl.level}`)}
          </Txt>
          <Txt variant="heading" numberOfLines={2}>
            {tr(tpl.name, i18n.language)}
          </Txt>
        </View>
        <LadderGlyph seed={tpl.daysPerWeek} />
      </View>
      <Txt variant="small" color="textSecondary" numberOfLines={2}>
        {tr(tpl.summary, i18n.language)}
      </Txt>
      <View style={styles.meta}>
        <Meta value={t('common.daysPerWeek', { count: tpl.daysPerWeek })} />
        <Meta value={t('common.weeks', { count: tpl.weeks })} />
        <Meta value={t('common.approxMinutes', { count: info.minutes })} />
        {info.kcal != null ? <Meta value={t('body.kcalValue', { value: Math.round(info.kcal) })} /> : null}
      </View>
      {info.compatible === false ? (
        <Txt variant="micro" color="warning">
          {t('programs.needsMoreEquipment')}
        </Txt>
      ) : null}
    </Pressable>
  );
}

function Meta({ value }: { value: string }) {
  return (
    <Txt variant="smallStrong" color="text" tabular>
      {value}
    </Txt>
  );
}

export function ProgramCard({ program, onPress }: { program: Program; onPress: () => void }) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const active = program.status === 'active';
  const progress = program.weeks > 0 ? ((program.currentWeek - 1) * Math.max(1, program.days.length) + program.currentDayIndex) / (program.weeks * Math.max(1, program.days.length)) : 0;
  const tone = active ? 'accent' : program.status === 'completed' ? 'info' : 'neutral';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: pressed ? palette.surfacePressed : palette.surface, borderColor: active ? palette.accent : palette.line },
      ]}
      testID={`program-${program.id}`}
    >
      <View style={styles.cardHead}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="heading" numberOfLines={2}>
            {program.name}
          </Txt>
          <Txt variant="small" color="textSecondary">
            {t(`programs.goal.${program.goal}`)} · {t('common.daysPerWeek', { count: program.days.length })} · {t('common.weeks', { count: program.weeks })}
          </Txt>
        </View>
        <Tag label={t(`programs.status.${program.status}`)} tone={tone} />
      </View>
      {program.status !== 'draft' || program.startedAt ? (
        <View style={{ gap: space.xs }}>
          <Txt variant="micro" color="textSecondary">
            {t('today.weekOf', { week: program.currentWeek, weeks: program.weeks })} · {program.days[program.currentDayIndex]?.name ?? ''}
          </Txt>
          <ProgressBar value={program.status === 'completed' ? 1 : progress} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.sm, overflow: 'hidden' },
  cover: { height: 150, marginTop: -space.lg, marginHorizontal: -space.lg, marginBottom: space.xs },
  cardHead: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  meta: { flexDirection: 'row', columnGap: space.lg, rowGap: space.xs, flexWrap: 'wrap' },
});
