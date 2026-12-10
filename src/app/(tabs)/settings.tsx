import { useState, type ReactNode } from 'react';
import { FOCUS_AREAS, toggleFocus } from '@/domain/focus';
import { Platform, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  EyeOff,
  FileBraces,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  ScrollText,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  UserX,
  WifiOff,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { setActiveProfile, type EquipmentProfile } from '@/data/repos/equipment';
import { ALL_HOME_SECTIONS, type HomeSection, type MetricKey, type Preferences } from '@/data/repos/preferences';
import type { Difficulty, ProgramGoal } from '@/domain/types';
import { roundDecimals } from '@/domain/units';
import { currentLanguage, initI18n } from '@/i18n';
import { ensureNotificationPermission } from '@/services/feedback';
import { getDb, useApp } from '@/state/app';
import { APP_VERSION, applyBackup, backupToFile, deleteEverything, exportHistoryFile, pickBackupFile } from '@/state/data';
import { useLibrary } from '@/state/library';
import { Button, IconButton } from '@/ui/components/Button';
import { confirmDialog, toast } from '@/ui/components/Feedback';
import { Chip, ListRow, Segmented, Stepper, ToggleRow } from '@/ui/components/Inputs';
import { Screen, Section, Surface } from '@/ui/components/Layout';
import { Txt } from '@/ui/components/Text';
import { useFormat } from '@/ui/format';
import { Mascot } from '@/ui/mascot/Mascot';
import { BodyFields } from '@/ui/settings/BodyFields';
import { EnergyGuide } from '@/ui/settings/EnergyGuide';
import { ProfileSheet } from '@/ui/settings/ProfileSheet';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { space } from '@/ui/theme/tokens';
import { Banner } from '@/ui/illustrations/Illustration';

const GOALS: ProgramGoal[] = ['general', 'fat_loss', 'hypertrophy', 'strength', 'endurance', 'calisthenics', 'mobility'];
const LEVELS: Difficulty[] = ['beginner', 'intermediate', 'advanced'];
const MINUTES = [30, 45, 60, 75, 90];
const LOAD_STEPS = { kg: [0.5, 1, 1.25, 2, 2.5, 5], lb: [1, 2.5, 5, 10] } as const;
const TEXT_SIZES = [
  { key: 's', value: 0.9 },
  { key: 'm', value: 1 },
  { key: 'l', value: 1.15 },
  { key: 'xl', value: 1.3 },
] as const;
const METRICS: MetricKey[] = ['sessions', 'sets', 'reps', 'volume', 'duration'];

/** Closest allowed load step after switching units (2.5 kg ↔ 5 lb …). */
function convertLoadStep(value: number, to: 'kg' | 'lb'): number {
  const raw = to === 'lb' ? value * 2.20462 : value / 2.20462;
  const options: readonly number[] = LOAD_STEPS[to];
  return options.reduce((best, o) => (Math.abs(o - raw) < Math.abs(best - raw) ? o : best), options[0]);
}

export default function SettingsScreen() {
  const { t } = useTranslation();
  const prefs = useApp((s) => s.prefs);
  const set = (patch: Partial<Preferences>) => void useApp.getState().setPrefs(patch);
  return (
    <Screen title={t('settings.title')} large testID="settings">
      <Banner name="settings" height={110} />
      <TrainingProfile prefs={prefs} set={set} />
      <Section title={t('body.title')}>
        <Surface>
          <BodyFields prefs={prefs} set={set} />
          <EnergyGuide prefs={prefs} />
        </Surface>
      </Section>
      <TrainingDefaults prefs={prefs} set={set} />
      <EquipmentProfiles />
      <Personalization prefs={prefs} set={set} />
      <Accessibility prefs={prefs} set={set} />
      <DataSection />
      <Privacy />
      <About />
    </Screen>
  );
}

type SectionProps = { prefs: Preferences; set: (patch: Partial<Preferences>) => void };

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Txt variant="smallStrong">{label}</Txt>
      {hint ? (
        <Txt variant="small" color="textSecondary">
          {hint}
        </Txt>
      ) : null}
      <View style={{ marginTop: space.xs }}>{children}</View>
    </View>
  );
}

function Chips({ children }: { children: ReactNode }) {
  return <View style={styles.chips}>{children}</View>;
}

// ---------------------------------------------------------------------------

function TrainingProfile({ prefs, set }: SectionProps) {
  const { t } = useTranslation();
  return (
    <Section title={t('settings.profileTitle')} first>
      <Surface>
        <Field label={t('settings.goal')}>
          <Chips>
            {GOALS.map((g) => (
              <Chip key={g} small label={t(`programs.goal.${g}`)} selected={prefs.goal === g} onPress={() => set({ goal: prefs.goal === g ? null : g })} />
            ))}
          </Chips>
        </Field>
        <Field label={t('focus.title')} hint={t('focus.hint')}>
          <Chips>
            {FOCUS_AREAS.map((a) => (
              <Chip key={a} small label={t(`focus.${a}`)} selected={prefs.focusAreas.includes(a)} onPress={() => set({ focusAreas: toggleFocus(prefs.focusAreas, a) })} testID={`settings-focus-${a}`} />
            ))}
          </Chips>
        </Field>
        <Field label={t('settings.experience')}>
          <Chips>
            {LEVELS.map((l) => (
              <Chip key={l} small label={t(`programs.level.${l}`)} selected={prefs.experience === l} onPress={() => set({ experience: prefs.experience === l ? null : l })} />
            ))}
          </Chips>
        </Field>
        <Field label={t('settings.daysPerWeek')}>
          <Chips>
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <Chip key={d} small label={String(d)} selected={prefs.daysPerWeek === d} onPress={() => set({ daysPerWeek: prefs.daysPerWeek === d ? null : d })} />
            ))}
          </Chips>
        </Field>
        <Field label={t('settings.maxMinutes')}>
          <Chips>
            <Chip small label={t('settings.noLimit')} selected={prefs.maxSessionMinutes == null} onPress={() => set({ maxSessionMinutes: null })} />
            {MINUTES.map((m) => (
              <Chip key={m} small label={t('common.minutes', { count: m })} selected={prefs.maxSessionMinutes === m} onPress={() => set({ maxSessionMinutes: m })} />
            ))}
          </Chips>
        </Field>
      </Surface>
    </Section>
  );
}

function TrainingDefaults({ prefs, set }: SectionProps) {
  const { t } = useTranslation();
  const f = useFormat();
  const toggleNotifications = async (on: boolean) => {
    if (on && !(await ensureNotificationPermission())) {
      toast(t('settings.notificationsDenied'));
      return;
    }
    set({ restNotifications: on });
  };
  return (
    <Section title={t('settings.sections.training')}>
      <Surface>
        <Field label={t('settings.units')} hint={t('settings.unitsHint')}>
          <Segmented
            testID="settings-units"
            options={[
              { value: 'kg', label: `${t('settings.unitKg')} (kg)` },
              { value: 'lb', label: `${t('settings.unitLb')} (lb)` },
            ]}
            value={prefs.units}
            onChange={(u) => u !== prefs.units && set({ units: u, loadStep: convertLoadStep(prefs.loadStep, u) })}
          />
        </Field>
        <Field label={t('settings.loadStep')} hint={t('settings.loadStepHint')}>
          <Chips>
            {LOAD_STEPS[prefs.units].map((v) => (
              <Chip key={v} small label={`${f.num(v, 2)} ${prefs.units}`} selected={roundDecimals(prefs.loadStep, 2) === v} onPress={() => set({ loadStep: v })} />
            ))}
          </Chips>
        </Field>
        <Field label={t('settings.defaultRest')}>
          <Stepper value={prefs.defaultRestSeconds} onChange={(v) => v != null && set({ defaultRestSeconds: v })} step={15} min={0} max={600} format={(v) => f.rest(v)} testID="settings-rest" />
        </Field>
        <Field label={t('settings.defaultLadder')} hint={t('sets.formula', { start: prefs.defaultStartReps, inc: prefs.defaultRepIncrement })}>
          <View style={styles.grid}>
            <Stepper label={t('sets.startReps')} value={prefs.defaultStartReps} onChange={(v) => v != null && set({ defaultStartReps: v })} min={1} max={100} style={styles.cell} />
            <Stepper label={t('sets.increment')} value={prefs.defaultRepIncrement} onChange={(v) => v != null && set({ defaultRepIncrement: v })} min={-10} max={20} style={styles.cell} />
            <Stepper label={t('sets.setCount')} value={prefs.defaultSetCount} onChange={(v) => v != null && set({ defaultSetCount: v })} min={1} max={12} style={styles.cell} />
            <Stepper label={t('sets.targetRir')} value={prefs.defaultTargetRir} onChange={(v) => v != null && set({ defaultTargetRir: v })} min={0} max={6} style={styles.cell} />
          </View>
        </Field>
      </Surface>
      <Surface padded={false} style={styles.list}>
        <ToggleRow title={t('settings.progressionEngine')} subtitle={t('settings.progressionEngineHint')} value={prefs.progressionEnabled} onChange={(v) => set({ progressionEnabled: v })} testID="settings-progression" />
        <View style={styles.inline}>
          <Txt variant="small" style={styles.flex}>
            {t('settings.maxLastSetReps')}
          </Txt>
          <Stepper value={prefs.maxLastSetReps} onChange={(v) => v != null && set({ maxLastSetReps: v })} min={8} max={100} style={{ width: 150 }} />
        </View>
        <ToggleRow title={t('settings.sounds')} subtitle={t('settings.soundsHint')} value={prefs.sounds} onChange={(v) => set({ sounds: v })} testID="settings-sounds" />
        {prefs.sounds ? <ToggleRow title={t('settings.uiSounds')} subtitle={t('settings.uiSoundsHint')} value={prefs.uiSounds} onChange={(v) => set({ uiSounds: v })} testID="settings-ui-sounds" /> : null}
        <ToggleRow title={t('settings.haptics')} value={prefs.haptics} onChange={(v) => set({ haptics: v })} />
        {Platform.OS !== 'web' ? (
          <ToggleRow title={t('settings.restNotifications')} subtitle={t('settings.restNotificationsHint')} value={prefs.restNotifications} onChange={(v) => void toggleNotifications(v)} />
        ) : null}
        <ToggleRow title={t('settings.keepAwake')} value={prefs.keepAwake} onChange={(v) => set({ keepAwake: v })} />
      </Surface>
    </Section>
  );
}

function EquipmentProfiles() {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const profiles = useApp((s) => s.profiles);
  const [editing, setEditing] = useState<EquipmentProfile | null>(null);
  const [open, setOpen] = useState(false);
  const activate = async (id: string) => {
    await setActiveProfile(getDb(), id);
    await useApp.getState().refreshProfiles();
    useApp.getState().touch();
  };
  const active = profiles.find((p) => p.isActive) ?? profiles[0];
  return (
    <Section title={t('settings.profiles')}>
      <Txt variant="small" color="textSecondary" style={{ marginBottom: space.sm }}>
        {t('settings.profilesHint')}
      </Txt>
      <Surface padded={false} style={styles.list}>
        {profiles.map((p, i) => {
          const isActive = p.id === active?.id;
          // The "use" button sits beside the row, not inside it: nested buttons are invalid on web.
          return (
            <View key={p.id} style={[styles.inline, styles.profileRow, i < profiles.length - 1 && { borderBottomColor: palette.line, borderBottomWidth: StyleSheet.hairlineWidth }]}>
              <IconButton
                icon={Check}
                label={t('settings.profileUse')}
                active={isActive}
                bordered={!isActive}
                size={36}
                color={palette.textTertiary}
                onPress={() => void activate(p.id)}
              />
              <View style={styles.flex}>
                <ListRow
                  testID={`profile-${i}`}
                  title={p.name}
                  subtitle={`${t('settings.equipmentCount', { count: p.equipment.length })}${isActive ? ` · ${t('settings.profileActive')}` : ''}`}
                  selected={isActive}
                  chevron
                  divider={false}
                  onPress={() => {
                    setEditing(p);
                    setOpen(true);
                  }}
                />
              </View>
            </View>
          );
        })}
      </Surface>
      <Button
        label={t('settings.newProfile')}
        icon={Plus}
        variant="ghost"
        style={{ marginTop: space.sm }}
        onPress={() => {
          setEditing(null);
          setOpen(true);
        }}
        testID="profile-new"
      />
      {open ? <ProfileSheet key={editing?.id ?? 'new'} profile={editing} visible onClose={() => setOpen(false)} /> : null}
    </Section>
  );
}

function Personalization({ prefs, set }: SectionProps) {
  const { t } = useTranslation();
  const changeLanguage = async (locale: Preferences['locale']) => {
    await useApp.getState().setPrefs({ locale });
    initI18n(locale);
    await useLibrary.getState().load(getDb(), currentLanguage());
    useApp.getState().touch();
  };
  const enabled = prefs.homeSections;
  const disabled = ALL_HOME_SECTIONS.filter((s) => !enabled.includes(s));
  const move = (s: HomeSection, dir: -1 | 1) => {
    const i = enabled.indexOf(s);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= enabled.length) return;
    const next = [...enabled];
    [next[i], next[j]] = [next[j], next[i]];
    set({ homeSections: next });
  };
  const toggleSection = (s: HomeSection, on: boolean) => set({ homeSections: on ? [...enabled, s] : enabled.filter((x) => x !== s) });
  const toggleMetric = (m: MetricKey) => {
    const has = prefs.visibleMetrics.includes(m);
    if (has && prefs.visibleMetrics.length === 1) return;
    set({ visibleMetrics: has ? prefs.visibleMetrics.filter((x) => x !== m) : METRICS.filter((x) => x === m || prefs.visibleMetrics.includes(x)) });
  };
  return (
    <Section title={t('settings.sections.personalization')}>
      <Surface>
        <Field label={t('settings.theme')}>
          <Segmented
            testID="settings-theme"
            options={[
              { value: 'system', label: t('settings.themeSystem') },
              { value: 'light', label: t('settings.themeLight') },
              { value: 'dark', label: t('settings.themeDark') },
            ]}
            value={prefs.theme}
            onChange={(v) => set({ theme: v })}
          />
        </Field>
        <Field label={t('settings.language')}>
          <Segmented
            testID="settings-language"
            options={[
              { value: 'system', label: t('settings.languageSystem') },
              { value: 'es', label: 'Español' },
              { value: 'en', label: 'English' },
            ]}
            value={prefs.locale}
            onChange={(v) => void changeLanguage(v)}
          />
        </Field>
        <Field label={t('settings.weekStart')}>
          <Segmented
            options={[
              { value: 1, label: t('settings.monday') },
              { value: 0, label: t('settings.sunday') },
            ]}
            value={prefs.weekStartsOn}
            onChange={(v) => set({ weekStartsOn: v as 0 | 1 })}
          />
        </Field>
        <Field label={t('settings.metrics')}>
          <Chips>
            {METRICS.map((m) => (
              <Chip key={m} small label={t(`settings.metricNames.${m}`)} selected={prefs.visibleMetrics.includes(m)} onPress={() => toggleMetric(m)} />
            ))}
          </Chips>
        </Field>
      </Surface>
      <Txt variant="smallStrong" style={{ marginTop: space.lg }}>
        {t('settings.homeLayout')}
      </Txt>
      <Txt variant="small" color="textSecondary" style={{ marginBottom: space.sm }}>
        {t('settings.homeLayoutHint')}
      </Txt>
      <Surface padded={false} style={styles.list}>
        {enabled.map((s, i) => (
          <ListRow
            key={s}
            title={t(`settings.homeSectionNames.${s}`)}
            right={
              <View style={styles.order}>
                <IconButton icon={ArrowUp} label={t('common.moveUp')} size={36} disabled={i === 0} onPress={() => move(s, -1)} />
                <IconButton icon={ArrowDown} label={t('common.moveDown')} size={36} disabled={i === enabled.length - 1} onPress={() => move(s, 1)} />
              </View>
            }
            left={<IconButton icon={Check} label={`${t('common.remove')}: ${t(`settings.homeSectionNames.${s}`)}`} active size={36} onPress={() => toggleSection(s, false)} />}
          />
        ))}
        {disabled.map((s, i) => (
          <ListRow key={s} title={t(`settings.homeSectionNames.${s}`)} subtitle={t('common.add')} icon={Plus} onPress={() => toggleSection(s, true)} divider={i < disabled.length - 1} />
        ))}
      </Surface>
    </Section>
  );
}

function Accessibility({ prefs, set }: SectionProps) {
  const { t } = useTranslation();
  return (
    <Section title={t('settings.sections.accessibility')}>
      <Surface>
        <Field label={t('settings.textSize')}>
          <Segmented
            testID="settings-text-size"
            options={TEXT_SIZES.map((s) => ({ value: s.value, label: t(`settings.textSizes.${s.key}`) }))}
            value={TEXT_SIZES.reduce((best, s) => (Math.abs(s.value - prefs.textScale) < Math.abs(best - prefs.textScale) ? s.value : best), 1 as number)}
            onChange={(v) => set({ textScale: v })}
          />
        </Field>
      </Surface>
      <Surface padded={false} style={styles.list}>
        <ToggleRow title={t('settings.reduceMotion')} value={prefs.reduceMotion} onChange={(v) => set({ reduceMotion: v })} testID="settings-reduce-motion" />
      </Surface>
    </Section>
  );
}

function DataSection() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      toast(msg === 'backup_too_new' ? t('settings.backupTooNew') : msg.startsWith('invalid_backup') || msg === 'backup_integrity_error' ? t('settings.restoreInvalid') : t('common.error'));
    } finally {
      setBusy(false);
    }
  };
  const backup = () =>
    run(async () => {
      await backupToFile();
      toast(t('settings.backupDone'));
    });
  const restore = () =>
    run(async () => {
      const raw = await pickBackupFile();
      if (raw == null) return;
      const ok = await confirmDialog({ title: t('settings.restoreTitle'), body: t('settings.restoreBody'), confirmLabel: t('settings.restore'), destructive: true });
      if (!ok) return;
      const res = await applyBackup(raw);
      toast(`${t('settings.restored')} · ${t('settings.restoreRows', { count: res.rows })}`);
    });
  const exportAs = (kind: 'csv' | 'json') =>
    run(async () => {
      const count = await exportHistoryFile(kind);
      toast(count === 0 ? t('settings.nothingToExport') : t('settings.exported', { count }));
    });
  const wipe = () =>
    run(async () => {
      const ok = await confirmDialog({ title: t('settings.deleteAllTitle'), body: t('settings.deleteAllBody'), confirmLabel: t('settings.deleteAllConfirm'), destructive: true });
      if (!ok) return;
      await deleteEverything();
      toast(t('settings.deleted'));
    });
  return (
    <Section title={t('settings.sections.data')}>
      <Surface padded={false} style={styles.list}>
        <ListRow icon={Download} title={t('settings.backup')} subtitle={t('settings.backupHint')} onPress={() => void backup()} disabled={busy} testID="settings-backup" />
        <ListRow icon={Upload} title={t('settings.restore')} onPress={() => void restore()} disabled={busy} testID="settings-restore" />
        <ListRow icon={FileSpreadsheet} title={t('settings.exportCsv')} onPress={() => void exportAs('csv')} disabled={busy} testID="settings-export-csv" />
        <ListRow icon={FileBraces} title={t('settings.exportJson')} subtitle={t('settings.exportProgramsHint')} onPress={() => void exportAs('json')} disabled={busy} testID="settings-export-json" />
        <ListRow icon={Trash2} title={t('settings.deleteAll')} destructive onPress={() => void wipe()} disabled={busy} divider={false} testID="settings-delete-all" />
      </Surface>
    </Section>
  );
}

function Privacy() {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const points = [
    { icon: UserX, key: 'noAccount' },
    { icon: WifiOff, key: 'offline' },
    { icon: Smartphone, key: 'local' },
    { icon: EyeOff, key: 'noTracking' },
  ] as const;
  return (
    <Section title={t('settings.sections.privacy')}>
      <Surface>
        <View style={styles.privacyHead}>
          <Mascot pose="head" size={72} />
          <Txt variant="small" color="textSecondary" style={styles.flex}>
            {t('settings.privacyBody')}
          </Txt>
        </View>
        <View style={{ gap: space.sm, marginTop: space.md }}>
          {points.map(({ icon: Icon, key }) => (
            <View key={key} style={styles.point}>
              <Icon size={18} color={palette.success} />
              <Txt variant="smallStrong">{t(`settings.privacyPoints.${key}`)}</Txt>
            </View>
          ))}
        </View>
      </Surface>
    </Section>
  );
}

function About() {
  const { t } = useTranslation();
  const router = useRouter();
  const catalogVersion = useApp((s) => s.catalogVersion);
  const catalogCount = useApp((s) => s.catalogCount);
  // The tabs layout redirects to the welcome flow as soon as this flag is off.
  const again = () => void useApp.getState().setPrefs({ onboardingDone: false });
  return (
    <Section title={t('settings.sections.about')}>
      <Surface>
        <Txt variant="label" color="textSecondary">
          {t('settings.credits.data')}
        </Txt>
        <Txt variant="bodyStrong" testID="repdb-attribution">
          {t('settings.attribution')}
        </Txt>
        <Txt variant="small" color="textSecondary">
          {t('settings.attributionBody')}
        </Txt>
        <Txt variant="small" color="textSecondary" style={{ marginTop: space.xs }}>
          {catalogVersion ? t('settings.catalogVersion', { version: catalogVersion, count: catalogCount }) : t('settings.catalogNone')}
        </Txt>
        <Credit title={t('settings.credits.fonts')} body={t('settings.credits.fontsBody')} />
        <Credit title={t('settings.credits.icons')} body={t('settings.credits.iconsBody')} />
        <Credit title={t('settings.credits.art')} body={t('settings.credits.artBody')} />
      </Surface>
      <Surface padded={false} style={styles.list}>
        <ListRow icon={ShieldCheck} title={t('privacy.title')} chevron onPress={() => router.push('/privacy')} testID="settings-privacy" />
        <ListRow icon={ScrollText} title={t('settings.credits.viewAll')} chevron onPress={() => router.push('/licenses')} testID="settings-licenses" />
        <ListRow icon={RotateCcw} title={t('settings.onboardingAgain')} chevron onPress={again} divider={false} />
      </Surface>
      <Txt variant="small" color="textSecondary" style={{ marginTop: space.md }}>
        {t('settings.disclaimer')}
      </Txt>
      <Txt variant="micro" color="textTertiary" align="center" style={{ marginTop: space.lg }}>
        INCREP · {t('settings.version', { version: APP_VERSION })} · {t('common.slogan')}
      </Txt>
    </Section>
  );
}

function Credit({ title, body }: { title: string; body: string }) {
  return (
    <View style={{ marginTop: space.md }}>
      <Txt variant="label" color="textSecondary">
        {title}
      </Txt>
      <Txt variant="small">{body}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  field: { gap: 2, marginBottom: space.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  cell: { flexGrow: 1, flexBasis: '45%' },
  list: { marginTop: space.sm, paddingHorizontal: space.md },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, paddingHorizontal: space.xs },
  order: { flexDirection: 'row', gap: 2 },
  profileRow: { paddingVertical: 0, gap: space.sm },
  privacyHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  point: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
