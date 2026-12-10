import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { HomeSection } from '@/data/repos/preferences';
import { useApp } from '@/state/app';
import { useWorkout } from '@/state/workout';
import { Screen } from '@/ui/components/Layout';
import { useNow } from '@/ui/workout/useNow';
import { useProgressData } from '@/ui/progress/useProgressData';
import { useFormat } from '@/ui/format';
import { FreeSection, LastSection, NextCard, ProgramSection, RecommendationsSection, UpcomingSection, WeekSection } from '@/ui/today/TodaySections';
import { space } from '@/ui/theme/tokens';
import { LevelCard } from '@/ui/rpg/parts';
import { useCharacter } from '@/ui/rpg/useCharacter';

function greetingKey(hour: number) {
  return hour < 6 ? 'evening' : hour < 13 ? 'morning' : hour < 21 ? 'afternoon' : 'evening';
}

/** Home: what to do now, then the blocks the user chose, in their order. */
export default function TodayScreen() {
  const { t } = useTranslation();
  const f = useFormat();
  const now = useNow(true, 60_000);
  const sections = useApp((s) => s.prefs.homeSections);
  const open = useWorkout((s) => s.session);
  const q = useProgressData();
  const sessions = q.data?.sessions ?? [];
  const program = q.data?.program ?? null;
  const path = useCharacter();

  const render = (key: HomeSection) => {
    switch (key) {
      case 'next':
        return (
          <View key={key} style={{ gap: space.md }}>
            <NextCard open={open} program={program} />
            {path ? <LevelCard character={path.character} /> : null}
          </View>
        );
      case 'program':
        return program ? <ProgramSection key={key} program={program} /> : null;
      case 'recommendations':
        return <RecommendationsSection key={key} />;
      case 'upcoming':
        return program && !open ? <UpcomingSection key={key} program={program} /> : null;
      case 'last':
        return <LastSection key={key} session={sessions[0]} />;
      case 'summary':
        return <WeekSection key={key} sessions={sessions} now={now} />;
      case 'free':
        return open ? null : <FreeSection key={key} />;
    }
  };

  return (
    <Screen title={t(`today.greeting.${greetingKey(new Date(now).getHours())}`)} subtitle={f.date(now, 'long')} large testID="today">
      <View style={{ height: space.sm }} />
      {q.data ? sections.map(render) : null}
    </Screen>
  );
}
