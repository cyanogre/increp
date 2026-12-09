import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { saveProfile, setActiveProfile } from '@/data/repos/equipment';
import { FOCUS_AREAS, toggleFocus, type FocusArea } from '@/domain/focus';
import { NO_MACHINE_EQUIPMENT } from '@/domain/taxonomy';
import type { Difficulty, ProgramGoal } from '@/domain/types';
import { playSound } from '@/services/feedback';
import { getDb, useApp } from '@/state/app';
import { Wordmark } from '@/ui/brand/Logo';
import { Button } from '@/ui/components/Button';
import { ProgressBar } from '@/ui/components/Feedback';
import { Chip } from '@/ui/components/Inputs';
import { Txt } from '@/ui/components/Text';
import { Seigaiha } from '@/ui/decor/Decor';
import { Illustration } from '@/ui/illustrations/Illustration';
import type { ArtName } from '@/ui/illustrations/registry';
import { Mascot } from '@/ui/mascot/Mascot';
import { recommendTemplates } from '@/ui/onboarding/recommend';
import { BodyFields } from '@/ui/settings/BodyFields';
import { TemplateCard } from '@/ui/programs/cards';
import { useTemplateInfos } from '@/ui/programs/useTemplates';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { layout, radius, space } from '@/ui/theme/tokens';

const GOALS: ProgramGoal[] = ['fat_loss', 'hypertrophy', 'strength', 'general', 'endurance', 'calisthenics', 'mobility'];
const LEVELS: Difficulty[] = ['beginner', 'intermediate', 'advanced'];
const PLACES = ['gym', 'free', 'home', 'none', 'outdoor'] as const;
const STYLES = ['free_weights', 'machines', 'bodyweight', 'short_sessions'] as const;
const MINUTES = [20, 30, 45, 60, 75, 90];
const STEPS = ['goal', 'focus', 'experience', 'body', 'equipment', 'days', 'time', 'preferences', 'recommended'] as const;
type Step = (typeof STEPS)[number];
type Place = (typeof PLACES)[number];
const GOAL_ART: Record<ProgramGoal, ArtName> = {
  fat_loss: 'goal-fat',
  hypertrophy: 'goal-muscle',
  strength: 'goal-strength',
  general: 'goal-general',
  endurance: 'goal-fat',
  calisthenics: 'goal-calisthenics',
  mobility: 'goal-mobility',
};
const FOCUS_ART: Record<FocusArea, ArtName> = {
  chest: 'focus-chest',
  back: 'focus-back',
  arms: 'focus-arms',
  core: 'focus-abs',
  glutes: 'focus-glutes',
  legs: 'focus-legs',
};
const PLACE_ART: Record<Place, ArtName> = { gym: 'program-gym', free: 'goal-strength', home: 'program-home', none: 'goal-calisthenics', outdoor: 'program-outdoor' };

/** First-run setup. Every answer is optional and editable later in Settings. */
export default function OnboardingScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const prefs = useApp((s) => s.prefs);
  const profiles = useApp((s) => s.profiles);
  const [step, setStep] = useState(-1);
  const [place, setPlace] = useState<Place | null>(null);
  const [width, setWidth] = useState(0);
  const infos = useTemplateInfos(i18n.language);
  const set = (patch: Parameters<ReturnType<typeof useApp.getState>['setPrefs']>[0]) => void useApp.getState().setPrefs(patch);

  const finish = async (then?: () => void) => {
    await useApp.getState().setPrefs({ onboardingDone: true });
    router.replace('/');
    then?.();
  };

  const choosePlace = async (p: Place) => {
    setPlace(p);
    const db = getDb();
    let id = profiles.find((x) => x.presetKey === p)?.id;
    if (!id && p === 'none') {
      id = profiles.find((x) => x.equipment.length === 0)?.id ?? (await saveProfile(db, { name: t('onboarding.equipmentOptions.none'), equipment: [] }));
    }
    // Installs from before this profile existed get it created on demand.
    if (!id && p === 'free') id = await saveProfile(db, { name: t('settings.presetProfiles.free'), equipment: NO_MACHINE_EQUIPMENT });
    if (id) await setActiveProfile(db, id);
    await useApp.getState().refreshProfiles();
    useApp.getState().touch();
  };

  const current: Step | null = step >= 0 ? STEPS[step] : null;
  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(-1, s - 1));

  if (current == null) {
    return (
      <View testID="onboarding" style={[styles.flex, { backgroundColor: palette.bg, paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, space.lg) }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={styles.welcome}>
          <Mascot pose="cheer" size={190} />
          <Wordmark size={30} />
          <Txt variant="title" align="center">
            {t('onboarding.welcome')}
          </Txt>
          <Txt color="textSecondary" align="center">
            {t('onboarding.welcomeBody')}
          </Txt>
          <Txt variant="label" color="accentText" align="center">
            {t('common.philosophy')} · {t('common.slogan')}
          </Txt>
        </View>
        <View style={styles.actions}>
          <Button label={t('onboarding.setup')} size="lg" full onPress={next} testID="onboarding-setup" />
          <Button label={t('onboarding.skip')} variant="quiet" onPress={() => void finish()} testID="onboarding-skip" />
        </View>
        {width > 0 ? <Seigaiha width={width} height={34} radius={17} rings={4} color={palette.accent} background={palette.bg} opacity={0.28} /> : null}
      </View>
    );
  }

  const answers = { goal: prefs.goal, experience: prefs.experience, daysPerWeek: prefs.daysPerWeek, maxMinutes: prefs.maxSessionMinutes, focus: prefs.focusAreas };
  const recommended = recommendTemplates(
    infos.map((i) => ({ ...i, id: i.template.id, goal: i.template.goal, level: i.template.level, daysPerWeek: i.template.daysPerWeek })),
    answers,
  );

  return (
    <View testID={`onboarding-${current}`} style={[styles.flex, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
      <View style={styles.top}>
        <Txt variant="micro" color="textSecondary">
          {t('onboarding.step', { n: step + 1, total: STEPS.length })}
        </Txt>
        <ProgressBar value={(step + 1) / STEPS.length} height={6} />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.center}>
          {current === 'recommended' ? <Mascot pose="lift" size={120} style={{ alignSelf: 'center' }} /> : null}
          <Txt variant="title" accessibilityRole="header" style={{ marginBottom: space.lg }}>
            {current === 'recommended' ? t('onboarding.recommended') : t(`onboarding.${current}`)}
          </Txt>

          {current === 'goal'
            ? GOALS.map((g) => <Option key={g} art={GOAL_ART[g]} label={t(`programs.goal.${g}`)} selected={prefs.goal === g} onPress={() => set({ goal: g })} testID={`ob-goal-${g}`} />)
            : null}
          {current === 'focus' ? (
            <>
              <Txt color="textSecondary" style={{ marginTop: -space.sm, marginBottom: space.md }}>
                {t('onboarding.focusHint')}
              </Txt>
              <Option art="goal-general" label={t('focus.balanced')} hint={t('focus.balancedHint')} selected={prefs.focusAreas.length === 0} onPress={() => set({ focusAreas: [] })} testID="ob-focus-balanced" />
              {FOCUS_AREAS.map((a) => (
                <Option key={a} art={FOCUS_ART[a]} label={t(`focus.${a}`)} selected={prefs.focusAreas.includes(a)} onPress={() => set({ focusAreas: toggleFocus(prefs.focusAreas, a) })} testID={`ob-focus-${a}`} multi />
              ))}
            </>
          ) : null}
          {current === 'experience'
            ? LEVELS.map((l) => (
                <Option key={l} label={t(`programs.level.${l}`)} hint={t(`onboarding.experienceHints.${l}`)} selected={prefs.experience === l} onPress={() => set({ experience: l })} testID={`ob-level-${l}`} />
              ))
            : null}
          {current === 'body' ? <BodyFields prefs={prefs} set={set} /> : null}
          {current === 'equipment'
            ? PLACES.map((p) => <Option key={p} art={PLACE_ART[p]} label={t(`onboarding.equipmentOptions.${p}`)} hint={t(`onboarding.equipmentHints.${p}`)} selected={place === p} onPress={() => void choosePlace(p)} testID={`ob-place-${p}`} />)
            : null}
          {current === 'days' ? (
            <View style={styles.chips}>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <Chip key={d} label={t('common.daysPerWeek', { count: d })} selected={prefs.daysPerWeek === d} onPress={() => set({ daysPerWeek: d })} testID={`ob-days-${d}`} />
              ))}
            </View>
          ) : null}
          {current === 'time' ? (
            <View style={styles.chips}>
              {MINUTES.map((m) => (
                <Chip key={m} label={t('common.minutes', { count: m })} selected={prefs.maxSessionMinutes === m} onPress={() => set({ maxSessionMinutes: m })} testID={`ob-time-${m}`} />
              ))}
              <Chip label={t('settings.noLimit')} selected={prefs.maxSessionMinutes == null} onPress={() => set({ maxSessionMinutes: null })} />
            </View>
          ) : null}
          {current === 'preferences' ? (
            <View style={styles.chips}>
              {STYLES.map((s) => {
                const on = prefs.trainingStyle.includes(s);
                return <Chip key={s} label={t(`onboarding.styles.${s}`)} selected={on} onPress={() => set({ trainingStyle: on ? prefs.trainingStyle.filter((x) => x !== s) : [...prefs.trainingStyle, s] })} />;
              })}
            </View>
          ) : null}
          {current === 'recommended' ? (
            <View style={{ gap: space.md }}>
              <Txt color="textSecondary">{recommended.length ? t('onboarding.recommendedBody') : t('onboarding.noneFit')}</Txt>
              {recommended.map((info) => (
                <TemplateCard
                  key={info.template.id}
                  info={info}
                  onPress={() => void finish(() => router.push({ pathname: '/template/[id]', params: { id: info.template.id } }))}
                />
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: palette.line, paddingBottom: Math.max(insets.bottom, space.md) }]}>
        <Button label={t('common.back')} variant="ghost" onPress={back} style={styles.flex} />
        {current === 'recommended' ? (
          <Button label={t('onboarding.finish')} onPress={() => void finish()} style={styles.flex} testID="onboarding-finish" />
        ) : (
          <Button label={t('common.next')} onPress={next} style={styles.flex} testID="onboarding-next" />
        )}
      </View>
    </View>
  );
}

function Option({ label, hint, art, selected, onPress, testID, multi }: { label: string; hint?: string; art?: ArtName; selected: boolean; onPress: () => void; testID?: string; multi?: boolean }) {
  const { palette } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        playSound('select');
        onPress();
      }}
      style={({ pressed }) => [
        styles.option,
        {
          borderColor: selected ? palette.accent : palette.line,
          backgroundColor: selected ? palette.accentMuted : pressed ? palette.surfacePressed : palette.surface,
          borderWidth: selected ? 2 : 1,
        },
      ]}
    >
      {art ? <Illustration name={art} size={64} /> : null}
      <View style={styles.flex}>
        <Txt variant="bodyStrong">{label}</Txt>
        {hint ? (
          <Txt variant="small" color="textSecondary">
            {hint}
          </Txt>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.xl, maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  actions: { paddingHorizontal: space.xl, gap: space.xs, marginBottom: space.lg, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  top: { paddingHorizontal: layout.screenPadding, paddingTop: space.md, gap: space.sm },
  body: { padding: layout.screenPadding, paddingTop: space.xl },
  center: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  option: { borderRadius: radius.lg, padding: space.md, paddingHorizontal: space.lg, marginBottom: space.sm, gap: space.md, flexDirection: 'row', alignItems: 'center', minHeight: 64 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  footer: { flexDirection: 'row', gap: space.sm, paddingHorizontal: layout.screenPadding, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
