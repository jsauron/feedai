import { BrandedLoader } from './BrandedLoader';

/** Splash avant chargement des polices — loader premium, polices système. */
export function BrandedSplash() {
  return (
    <BrandedLoader
      useSystemFonts
      message="Chargement…"
      subMessage="Préparation de ton studio photo"
    />
  );
}
