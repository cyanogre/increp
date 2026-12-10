import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { STAMPS, XP } from '@/domain/rpg';
import { Screen, Section, Surface } from '@/ui/components/Layout';
import { Txt } from '@/ui/components/Text';
import { useFormat } from '@/ui/format';
import { Mascot } from '@/ui/mascot/Mascot';
import { JellyIn } from '@/ui/motion/jelly';
import { MonthCalendar } from '@/ui/progress/MonthCalendar';
import { AttributeHex, BeltBadge, StampSeal, XpBar, rankLabel } from '@/ui/rpg/parts';
import { useCharacter } from '@/ui/rpg/useCharacter';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { radius, space } from '@/ui/theme/tokens';
import { useNow } from '@/ui/workout/useNow';

/** "Tu camino": level, belt, attributes, stamp card and seals. */
export default function CharacterScreen() {
  const { t } = useTranslation();
  const f = useFormat();
  const { palette } = useTheme();
  const now = useNow(true, 60_000);
  const [month, setMonth] = useState(now);
  const data = useCharacter();
  if (!data) return <Screen title={t('rpg.title')} back testID="character">{null}</Screen>;
  const { character, stamps } = data;
  const { level } = character;
  const earned = STAMPS.filter((id) => character.stamps[id] != null).length;
  return (
    <Screen title={t('rpg.title')} subtitle={t('rpg.subtitle')} back large testID="character">
      <Surface style={styles.hero}>
        <JellyIn>
          <Mascot pose="cheer" size={130} />
        </JellyIn>
        <View style={styles.rank}>
          <BeltBadge belt={level.belt} size={64} />
          <View>
            <Txt variant="title">{rankLabel(t, level)}</Txt>
            <Txt variant="small" color="textSecondary">
              {t('rpg.level', { n: level.level })} · {t(`rpg.belt.${level.belt}`)}
            </Txt>
          </View>
        </View>
        <View style={{ alignSelf: 'stretch', gap: 6 }}>
          <XpBar value={level.ratio} height={16} delay={250} label={t('rpg.xpOf', { into: level.into, span: level.span })} />
          <View style={styles.between}>
            <Txt variant="micro" color="textSecondary" tabular>
              {t('rpg.xpOf', { into: f.num(level.into, 0), span: f.num(level.span, 0) })}
            </Txt>
            <Txt variant="micro" color="textSecondary" tabular>
              {t('rpg.totalXp', { xp: f.num(character.xp, 0) })}
            </Txt>
          </View>
        </View>
      </Surface>

      <Section title={t('rpg.attributes')}>
        <Surface>
          <AttributeHex attributes={character.attributes} />
          <View style={{ gap: space.sm, marginTop: space.sm }}>
            {character.attributes.map((a) => (
              <View key={a.key} style={styles.attr} accessible accessibilityLabel={`${t(`rpg.attr.${a.key}`)}: ${t('rpg.level', { n: a.level })}`}>
                <Txt variant="smallStrong" style={{ width: 96 }}>
                  {t(`rpg.attr.${a.key}`)}
                </Txt>
                <View style={{ flex: 1 }}>
                  <XpBar value={a.ratio} height={8} delay={350} />
                </View>
                <Txt variant="smallStrong" tabular style={{ width: 28, textAlign: 'right' }}>
                  {a.level}
                </Txt>
              </View>
            ))}
          </View>
          <Txt variant="micro" color="textSecondary" style={{ marginTop: space.sm }}>
            {t('rpg.attributesHint')}
          </Txt>
        </Surface>
      </Section>

      <Section title={t('rpg.stampCard')}>
        <Surface>
          <MonthCalendar month={month} onMonthChange={setMonth} stamps={stamps} maxDate={now} today={now} testID="stamp-card" />
          <View style={styles.legend}>
            {(['check', 'loop', 'star'] as const).map((g) => (
              <Txt key={g} variant="micro" color="textSecondary">
                {t(`rpg.stampLegend.${g}`)}
              </Txt>
            ))}
          </View>
        </Surface>
      </Section>

      <Section title={t('rpg.seals', { earned, total: STAMPS.length })}>
        <View style={styles.seals}>
          {STAMPS.map((id, i) => {
            const at = character.stamps[id];
            return (
              <JellyIn key={id} delay={i * 35} style={[styles.seal, { backgroundColor: palette.surface, borderColor: palette.line }]}>
                <View accessible accessibilityLabel={`${t(`rpg.stamp.${id}.name`)}. ${t(`rpg.stamp.${id}.how`)}${at ? `. ${t('rpg.earnedOn', { date: f.date(at, 'medium') })}` : ''}`} style={{ alignItems: 'center', gap: 4 }}>
                  <StampSeal id={id} earned={at != null} />
                  <Txt variant="smallStrong" align="center" numberOfLines={2}>
                    {t(`rpg.stamp.${id}.name`)}
                  </Txt>
                  <Txt variant="micro" color="textSecondary" align="center" numberOfLines={3}>
                    {at != null ? f.date(at, 'medium') : t(`rpg.stamp.${id}.how`)}
                  </Txt>
                </View>
              </JellyIn>
            );
          })}
        </View>
      </Section>

      <Section title={t('rpg.howTitle')}>
        <Surface>
          {(
            [
              ['session', XP.session],
              ['setDone', XP.setDone],
              ['ladder', XP.ladder],
              ['circuit', XP.circuit],
              ['record', XP.record],
            ] as const
          ).map(([k, v]) => (
            <View key={k} style={[styles.between, { paddingVertical: 4 }]}>
              <Txt variant="small" style={{ flex: 1 }}>
                {t(`rpg.how.${k}`)}
              </Txt>
              <Txt variant="smallStrong" color="accentText" tabular numberOfLines={1}>
                +{v} XP
              </Txt>
            </View>
          ))}
          <Txt variant="micro" color="textSecondary" style={{ marginTop: space.sm }}>
            {t('rpg.fairPlay')}
          </Txt>
        </Surface>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.md },
  rank: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  attr: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: 4, marginTop: space.sm },
  seals: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  seal: { width: '31.5%', padding: space.sm, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
});
