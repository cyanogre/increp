import { useTranslation } from 'react-i18next';
import { Screen } from '@/ui/components/Layout';
import { Txt } from '@/ui/components/Text';

export default function Placeholder() {
  const { t } = useTranslation();
  return (
    <Screen title={t('tabs.programs')} large>
      <Txt>{t('common.loading')}</Txt>
    </Screen>
  );
}
