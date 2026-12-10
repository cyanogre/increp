import { Linking, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { PRIVACY_INTRO, PRIVACY_SECTIONS, PRIVACY_UPDATED, PUBLISHER } from '@/content/legal/privacy';
import { tr } from '@/content/programs';
import { Screen, Section, Surface } from '@/ui/components/Layout';
import { Txt } from '@/ui/components/Text';
import { useFormat } from '@/ui/format';
import { space } from '@/ui/theme/tokens';

/** Full privacy policy (Google Play wants it inside the app as well). */
export default function PrivacyScreen() {
  const { t, i18n } = useTranslation();
  const f = useFormat();
  const lang = i18n.language;
  return (
    <Screen title={t('privacy.title')} back testID="privacy">
      <Txt variant="small" color="textSecondary">
        {t('privacy.updated', { date: f.date(new Date(`${PRIVACY_UPDATED}T12:00:00`).getTime(), 'long') })}
      </Txt>
      <Txt style={{ marginTop: space.md }}>{tr(PRIVACY_INTRO, lang)}</Txt>
      {PRIVACY_SECTIONS.map((s) => (
        <Section key={s.title.en} title={tr(s.title, lang)}>
          <Surface style={{ gap: space.sm }}>
            {s.body.map((p) => (
              <Txt key={p.en} variant="small">
                {tr(p, lang)}
              </Txt>
            ))}
          </Surface>
        </Section>
      ))}
      {PUBLISHER.name || PUBLISHER.email ? (
        <Section title={t('privacy.contact')}>
          <Surface>
            {PUBLISHER.name ? <Txt variant="bodyStrong">{PUBLISHER.name}</Txt> : null}
            {PUBLISHER.email ? (
              <Txt variant="small" color="accentText" onPress={() => void Linking.openURL(`mailto:${PUBLISHER.email}`)} accessibilityRole="link">
                {PUBLISHER.email}
              </Txt>
            ) : null}
          </Surface>
        </Section>
      ) : null}
      <View style={{ height: space.xl }} />
    </Screen>
  );
}
