import { useEffect } from 'react';
import { SwapReviewHost } from '@/ui/programs/SwapReview';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Lexend_400Regular } from '@expo-google-fonts/lexend/400Regular';
import { Lexend_500Medium } from '@expo-google-fonts/lexend/500Medium';
import { Lexend_600SemiBold } from '@expo-google-fonts/lexend/600SemiBold';
import { Lexend_700Bold } from '@expo-google-fonts/lexend/700Bold';
import { Lexend_800ExtraBold } from '@expo-google-fonts/lexend/800ExtraBold';
import { initI18n } from '@/i18n';
import { useApp } from '@/state/app';
import { boot } from '@/state/boot';
import { ThemeProvider, useTheme } from '@/ui/theme/ThemeProvider';
import { Txt } from '@/ui/components/Text';
import { Button } from '@/ui/components/Button';
import { DialogHost, ToastHost } from '@/ui/components/Feedback';
import { Wordmark } from '@/ui/brand/Logo';
import { Mascot } from '@/ui/mascot/Mascot';
import { space } from '@/ui/theme/tokens';

initI18n('system');
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Lexend_400Regular,
    Lexend_500Medium,
    Lexend_600SemiBold,
    Lexend_700Bold,
    Lexend_800ExtraBold,
  });
  const prefs = useApp((s) => s.prefs);
  const status = useApp((s) => s.status);

  useEffect(() => {
    void boot();
  }, []);

  const fontsReady = fontsLoaded || !!fontError;
  useEffect(() => {
    if (fontsReady) void SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsReady]);

  if (!fontsReady) return null;

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <ThemeProvider preference={prefs.theme} textScale={prefs.textScale} reduceMotion={prefs.reduceMotion}>
          {status === 'ready' ? <AppStack /> : <BootScreen />}
          <DialogHost />
          <SwapReviewHost />
          <ToastHost bottomOffset={64} />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppStack() {
  const { palette, scheme } = useTheme();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="workout" options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
      </Stack>
    </>
  );
}

function BootScreen() {
  const { palette, scheme } = useTheme();
  const { t } = useTranslation();
  const status = useApp((s) => s.status);
  const error = useApp((s) => s.error);
  return (
    <View style={[styles.boot, { backgroundColor: palette.bg }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Mascot pose="lift" size={150} />
      <Wordmark size={30} />
      {status === 'error' ? (
        <View style={styles.bootMsg}>
          <Txt variant="bodyStrong" color="danger" align="center">
            {t('boot.failed')}
          </Txt>
          {error ? (
            <Txt variant="small" color="textSecondary" align="center">
              {error}
            </Txt>
          ) : null}
          <Button label={t('common.retry')} variant="secondary" onPress={() => void boot()} />
        </View>
      ) : (
        <View style={styles.bootMsg}>
          <ActivityIndicator color={palette.accent} />
          <Txt variant="small" color="textSecondary" align="center">
            {t('boot.preparing')}
          </Txt>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xxl, padding: space.xl },
  bootMsg: { alignItems: 'center', gap: space.md },
});
