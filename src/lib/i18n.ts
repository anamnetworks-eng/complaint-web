export type LanguageCode = 'en';

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export const translations = {
  en: {
    brandName: 'Anam Networks',
    navInternet: 'Internet',
    navCctv: 'CCTV',
    navShop: 'Shop',
    navAbout: 'About',
    navContact: 'Contact',
    ctaPortal: 'Portal Login',
    ctaRequestInternet: 'Request Internet Connection',
    ctaRequestCctv: 'Request CCTV Survey',
    ctaReportProblem: 'Report a Problem',
    currencyNote: 'All prices in INR (₹) · GST compliant invoicing',
  },
} as const;

export type TranslationKey = keyof typeof translations.en;

export function t(key: TranslationKey, lang: LanguageCode = DEFAULT_LANGUAGE): string {
  return translations[lang]?.[key] ?? translations.en[key];
}
