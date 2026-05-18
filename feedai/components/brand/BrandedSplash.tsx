import { BrandedLoader } from './BrandedLoader';
import { useTranslation } from '@/lib/language';

/** Splash avant chargement des polices — loader premium, polices système. */
export function BrandedSplash() {
  const { t } = useTranslation();

  return (
    <BrandedLoader
      useSystemFonts
      message={t('common_loading')}
      subMessage={t('splash_preparing')}
    />
  );
}
