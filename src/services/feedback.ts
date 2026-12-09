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

/**
 * Interface and workout sounds, synthesised for the project
 * (`npm run brand:sounds`). Event sounds follow `prefs.sounds`; the soft
 * taps on buttons and chips also need `prefs.uiSounds`.
 */
const SOUNDS = {
  tap: require('../../assets/sounds/tap.wav') as number,
  select: require('../../assets/sounds/select.wav') as number,
  'toggle-on': require('../../assets/sounds/toggle-on.wav') as number,
  'toggle-off': require('../../assets/sounds/toggle-off.wav') as number,
  'set-done': require('../../assets/sounds/set-done.wav') as number,
  tick: require('../../assets/sounds/tick.wav') as number,
  'rest-end': require('../../assets/sounds/rest-end.wav') as number,
  undo: require('../../assets/sounds/undo.wav') as number,
  complete: require('../../assets/sounds/complete.wav') as number,
  record: require('../../assets/sounds/record.wav') as number,
};
export type SoundName = keyof typeof SOUNDS;
const UI_SOUNDS: ReadonlySet<SoundName> = new Set(['tap', 'select', 'toggle-on', 'toggle-off']);
const VOLUME: Partial<Record<SoundName, number>> = { tap: 0.7, select: 0.6, 'toggle-on': 0.7, 'toggle-off': 0.7 };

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

const players = new Map<SoundName, AudioPlayer>();
const lastPlayed = new Map<SoundName, number>();
let audioReady = false;

async function playerFor(name: SoundName): Promise<AudioPlayer | null> {
  try {
    if (!audioReady) {
      audioReady = true;
      // Never interrupt the user's own music, and stay quiet in silent mode.
      await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
    }
    let p = players.get(name);
    if (!p) {
      p = createAudioPlayer(SOUNDS[name]);
      p.volume = VOLUME[name] ?? 1;
      players.set(name, p);
    }
    return p;
  } catch {
    return null;
  }
}

/** Play one of the app's sounds if the user's preferences allow it. */
export function playSound(name: SoundName) {
  const prefs = useApp.getState().prefs;
  if (!prefs.sounds || (UI_SOUNDS.has(name) && !prefs.uiSounds)) return;
  // Rapid double triggers (a press that also changes a value) play once.
  const now = Date.now();
  if (now - (lastPlayed.get(name) ?? 0) < 60) return;
  lastPlayed.set(name, now);
  void playerFor(name).then(async (p) => {
    if (!p) return;
    try {
      await p.seekTo(0);
      p.play();
    } catch {
      // Sound is a nicety; never break anything for it.
    }
  });
}

export async function playRestEnd() {
  playSound('rest-end');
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
