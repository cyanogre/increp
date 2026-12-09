import { Tabs } from 'expo-router';
import { ChartLine, Dumbbell, House, LayoutList, Settings } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { fonts } from '@/ui/theme/tokens';

export default function TabsLayout() {
  const { palette } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const icon = (Icon: typeof House) => {
    const TabIcon = ({ color, focused }: { color: unknown; focused: boolean }) => (
      <Icon size={22} color={typeof color === 'string' ? color : palette.textSecondary} strokeWidth={focused ? 2.5 : 2} />
    );
    return TabIcon;
  };
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.accentText,
        tabBarInactiveTintColor: palette.textSecondary,
        tabBarStyle: {
          backgroundColor: palette.bg,
          borderTopColor: palette.line,
          height: 60 + insets.bottom,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontFamily: fonts.displaySemi, fontSize: 12, letterSpacing: 0.8, textTransform: 'uppercase' },
        sceneStyle: { backgroundColor: palette.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.today'), tabBarIcon: icon(House) }} />
      <Tabs.Screen name="programs" options={{ title: t('tabs.programs'), tabBarIcon: icon(LayoutList) }} />
      <Tabs.Screen name="exercises" options={{ title: t('tabs.exercises'), tabBarIcon: icon(Dumbbell) }} />
      <Tabs.Screen name="progress" options={{ title: t('tabs.progress'), tabBarIcon: icon(ChartLine) }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings'), tabBarIcon: icon(Settings) }} />
    </Tabs>
  );
}
