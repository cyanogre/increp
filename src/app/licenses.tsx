import { Linking, View } from 'react-native';
import { ExternalLink } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ListRow } from '@/ui/components/Inputs';
import { Screen, Surface } from '@/ui/components/Layout';
import { Txt } from '@/ui/components/Text';
import { LICENSES } from '@/ui/settings/licenses';
import { useTheme } from '@/ui/theme/ThemeProvider';
import { space } from '@/ui/theme/tokens';

export default function LicensesScreen() {
  const { t } = useTranslation();
  const { palette } = useTheme();
  return (
    <Screen title={t('settings.licensesTitle')} back testID="licenses">
      <Txt variant="small" color="textSecondary" style={{ marginBottom: space.md }}>
        {t('settings.licensesIntro')}
      </Txt>
      <Surface padded={false} style={{ paddingHorizontal: space.md }}>
        {LICENSES.map((l, i) => (
          <ListRow
            key={l.name}
            title={l.name}
            subtitle={l.note ? `${l.license} · ${l.note}` : l.license}
            right={<ExternalLink size={16} color={palette.textSecondary} />}
            onPress={() => void Linking.openURL(l.url)}
            divider={i < LICENSES.length - 1}
          />
        ))}
      </Surface>
      <View style={{ height: space.xl }} />
    </Screen>
  );
}
