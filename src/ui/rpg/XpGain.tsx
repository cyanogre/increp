import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { buildCharacter, characterDelta } from '@/domain/rpg';
import type { WorkoutSession } from '@/domain/types';
import { metaLookup, useLibrary } from '@/state/library';
import { Button } from '../components/Button';
import { Surface } from '../components/Layout';
import { Txt } from '../components/Text';
import { JellyIn } from '../motion/jelly';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';
import { BeltBadge, StampSeal, XpBar, rankLabel } from './parts';
import { useCharacter } from './useCharacter';

/** Summary block: XP earned by this session, level-ups and new seals. */
export function XpGain({ session, records }: { session: WorkoutSession; records: number }) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const router = useRouter();
  const byId = useLibrary((s) => s.byId);
  const data = useCharacter();
  const view = useMemo(() => {
    if (!data) return null;
    const lookup = metaLookup(byId);
    const base = data.sessions.filter((s) => s.id !== session.id);
    const recordsOf = (id: string) => (id === session.id ? records : data.recordsOf(id));
    const before = buildCharacter(base, lookup, recordsOf);
    const after = buildCharacter([...base, { ...session, status: 'completed' }], lookup, recordsOf);
    return { before, after, delta: characterDelta(before, after) };
  }, [data, byId, session, records]);
  if (!view) return null;
  const { before, after, delta } = view;
  return (
    <Surface style={styles.card}>
      <View style={styles.row}>
        <JellyIn delay={150}>
          <Txt variant="hero" color="accentText" tabular testID="summary-xp">
            +{delta.xp}
          </Txt>
        </JellyIn>
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong">{t('rpg.xpEarned')}</Txt>
          <Txt variant="small" color="textSecondary">
            {t('rpg.level', { n: after.level.level })} · {rankLabel(t, after.level)}
          </Txt>
        </View>
        <BeltBadge belt={after.level.belt} size={52} />
      </View>
      <XpBar value={after.level.ratio} from={delta.levelUp ? 0 : before.level.ratio} height={14} delay={300} label={t('rpg.xpOf', { into: after.level.into, span: after.level.span })} />
      {delta.levelUp ? (
        <JellyIn delay={700} style={[styles.banner, { backgroundColor: palette.accentMuted }]}>
          <Txt variant="bodyStrong" align="center" testID="summary-levelup">
            {delta.beltUp ? t('rpg.beltUp', { belt: t(`rpg.belt.${after.level.belt}`) }) : t('rpg.levelUp', { rank: rankLabel(t, after.level) })}
          </Txt>
        </JellyIn>
      ) : null}
      {delta.stamps.length > 0 ? (
        <View style={{ gap: space.xs }}>
          <Txt variant="label" color="textSecondary">
            {t('rpg.newSeals')}
          </Txt>
          <View style={styles.seals}>
            {delta.stamps.map((id, i) => (
              <JellyIn key={id} delay={900 + i * 180} style={{ alignItems: 'center', width: 96 }}>
                <StampSeal id={id} earned size={52} />
                <Txt variant="micro" align="center" numberOfLines={2}>
                  {t(`rpg.stamp.${id}.name`)}
                </Txt>
              </JellyIn>
            ))}
          </View>
        </View>
      ) : null}
      <Button label={t('rpg.open')} variant="quiet" onPress={() => router.push('/character')} style={{ alignSelf: 'flex-start' }} testID="summary-path" />
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  banner: { padding: space.md, borderRadius: 999 },
  seals: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
