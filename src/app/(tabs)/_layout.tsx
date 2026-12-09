import { View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { playSound } from '@/services/feedback';
import { ChartLine, Dumbbell, House, LayoutList, Settings } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/state/app';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { fonts } from '@/ui/theme/tokens';
import { ACTIVE_WORKOUT_BAR_HEIGHT, ActiveWorkoutBar, useHasOpenWorkout } from '@/ui/workout/ActiveWorkoutBar';

export default function TabsLayout() {
  const { palette } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const hasWorkout = useHasOpenWorkout();
  const onboardingDone = useApp((s) => s.prefs.onboardingDone);
  const tabBarHeight = 60 + insets.bottom;
  const icon = (Icon: typeof House) => {
    const TabIcon = ({ color, focused }: { color: unknown; focused: boolean }) => (
      <Icon size={22} color={typeof color === 'string' ? color : palette.textSecondary} strokeWidth={focused ? 2.5 : 2} />
    );
    return TabIcon;
  };
  // First run: the welcome flow comes before anything else (it can be skipped in one tap).
  if (!onboardingDone) return <Redirect href="/onboarding" />;
  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      <Tabs
        screenListeners={{ tabPress: () => playSound('select') }}
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: palette.accentText,
          tabBarInactiveTintColor: palette.textSecondary,
          tabBarStyle: {
            backgroundColor: palette.bg,
            borderTopColor: palette.line,
            height: tabBarHeight,
            paddingTop: 6,
          },
          tabBarLabelStyle: { fontFamily: fonts.displayMedium, fontSize: 11, letterSpacing: 0.1 },
          // Leave room for the "workout in progress" bar so it never hides content.
          sceneStyle: { backgroundColor: palette.bg, paddingBottom: hasWorkout ? ACTIVE_WORKOUT_BAR_HEIGHT : 0 },
        }}
      >
        <Tabs.Screen name="index" options={{ title: t('tabs.today'), tabBarIcon: icon(House) }} />
        <Tabs.Screen name="programs" options={{ title: t('tabs.programs'), tabBarIcon: icon(LayoutList) }} />
        <Tabs.Screen name="exercises" options={{ title: t('tabs.exercises'), tabBarIcon: icon(Dumbbell) }} />
        <Tabs.Screen name="progress" options={{ title: t('tabs.progress'), tabBarIcon: icon(ChartLine) }} />
        <Tabs.Screen name="settings" options={{ title: t('tabs.settings'), tabBarIcon: icon(Settings) }} />
      </Tabs>
      <ActiveWorkoutBar bottom={tabBarHeight} />
    </View>
  );
}
