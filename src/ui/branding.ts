import { BUNDLED_BRANDING_DATA_URIS } from './brandingBundle';

export const CREATOR_LOGO_DARK_PATH = 'assets/branding/pmoon_logo_dark.png';
export const CREATOR_LOGO_LIGHT_PATH = 'assets/branding/pmoon_logo_light.png';
export const CREATOR_LOGO_DARK_URI = BUNDLED_BRANDING_DATA_URIS.dark;
export const CREATOR_LOGO_LIGHT_URI = BUNDLED_BRANDING_DATA_URIS.light;
export const CREATOR_LOGO_ALT = 'P. Moon logo';
export const CREATOR_CREDIT_TEXT = 'Created by P. Moon';

/**
 * Hydrates any static creator logo <img> elements in the DOM with the bundled
 * transparent PNG data URI matching their dark/light background variant.
 * Guarantees zero broken images across page refreshes, iframe previews, and
 * standalone/exported builds.
 */
export function hydrateCreatorLogos(): void {
  const imgs = document.querySelectorAll<HTMLImageElement>('img[data-pm-logo]');
  for (const img of Array.from(imgs)) {
    const variant = img.dataset.pmLogo;
    if (variant === 'light') {
      img.src = CREATOR_LOGO_LIGHT_URI;
    } else if (variant === 'dark') {
      img.src = CREATOR_LOGO_DARK_URI;
    }
  }
}

export function preloadCreatorLogoDataUri(): Promise<string | null> {
  return Promise.resolve(CREATOR_LOGO_DARK_URI);
}

export function getCachedCreatorLogoDataUri(): string | null {
  return CREATOR_LOGO_DARK_URI;
}

/**
 * Ensures any relative creator logo paths in standalone exported HTML or
 * blob-URL print tabs are replaced with embedded transparent PNG data URIs.
 */
export function inlineCreatorLogoForStandalone(html: string): string {
  return html
    .split(CREATOR_LOGO_DARK_PATH)
    .join(CREATOR_LOGO_DARK_URI)
    .split(CREATOR_LOGO_LIGHT_PATH)
    .join(CREATOR_LOGO_LIGHT_URI);
}
