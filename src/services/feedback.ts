/**
 * Physical feedback during workouts: haptics, the rest-end sound and the
 * local "rest finished" notification. Everything respects the user's
 * preferences and stays on the device (local notifications only, no push
 * service, no network).
 */
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useApp } from '@/state/app';

const REST_SOUND = require('../../assets/sounds/rest-end.wav') as number;

export type HapticKind = 'tap' | 'success' | 'warning' | 'select';

export function haptic(kind: HapticKind = 'tap') {
  if (Platform.OS === 'web' || !useApp.getState().prefs.haptics) return;
  const run = async () => {
    switch (kind) {
      case 'success':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case 'warning':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      case 'select':
        return Haptics.selectionAsync();
      default:
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };
  run().catch(() => undefined);
}

let player: AudioPlayer | null = null;
let audioReady = false;

async function ensurePlayer(): Promise<AudioPlayer | null> {
  try {
    if (!audioReady) {
      audioReady = true;
      // Never interrupt the user's own music: mix with it.
      await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
    }
    if (!player) player = createAudioPlayer(REST_SOUND);
    return player;
  } catch {
    return null;
  }
}

export async function playRestEnd() {
  if (!useApp.getState().prefs.sounds) return;
  const p = await ensurePlayer();
  if (!p) return;
  try {
    await p.seekTo(0);
    p.play();
  } catch {
    // Sound is a nicety; never break the workout for it.
  }
}

// ---------------------------------------------------------------------------
// Rest notification (only useful when the app is in the background)
// ---------------------------------------------------------------------------

let handlerSet = false;
let scheduledId: string | null = null;
let scheduledFor: number | null = null;

// Loaded lazily and never on web: local notifications only exist on devices,
// and the module registers listeners as soon as it is evaluated.
type NotificationsModule = typeof import('expo-notifications');
let notificationsModule: Promise<NotificationsModule> | null = null;
const notifications = () => (notificationsModule ??= import('expo-notifications'));

async function setHandler() {
  if (handlerSet || Platform.OS === 'web') return;
  handlerSet = true;
  const Notifications = await notifications();
  // In the foreground the workout screen already shows the end of the rest.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

async function canNotify(ask: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const Notifications = await notifications();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!ask || !current.canAskAgain) return false;
    const res = await Notifications.requestPermissionsAsync();
    return res.granted;
  } catch {
    return false;
  }
}

/** Ask once, when the user turns rest notifications on or starts resting. */
export async function ensureNotificationPermission(): Promise<boolean> {
  return canNotify(true);
}

export async function cancelRestNotification() {
  const id = scheduledId;
  scheduledId = null;
  scheduledFor = null;
  if (!id || Platform.OS === 'web') return;
  try {
    await (await notifications()).cancelScheduledNotificationAsync(id);
  } catch {
    // Already fired or dismissed.
  }
}

/** Schedule (or reschedule) the local notification for the end of a rest. */
export async function scheduleRestNotification(endsAt: number, title: string, body: string) {
  if (Platform.OS === 'web' || !useApp.getState().prefs.restNotifications) return;
  if (scheduledFor === endsAt && scheduledId) return;
  await cancelRestNotification();
  const seconds = Math.round((endsAt - Date.now()) / 1000);
  if (seconds < 3) return;
  await setHandler();
  if (!(await canNotify(true))) return;
  try {
    const Notifications = await notifications();
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('rest', {
        name: title,
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 120, 250],
      });
    }
    scheduledFor = endsAt;
    scheduledId = await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: useApp.getState().prefs.sounds ? 'default' : undefined },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: 'rest' },
    });
  } catch {
    scheduledId = null;
    scheduledFor = null;
  }
}
