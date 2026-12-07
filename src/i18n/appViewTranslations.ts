import { Language } from '../types';
import { AppViewTranslation, fmt } from './appViewTypes';
import { APP_VIEWS_JA_EN } from './appViewsJaEn';
import { APP_VIEWS_ZH_TW_KO } from './appViewsZhTwKo';
import { APP_VIEWS_TH_VI } from './appViewsThVi';
import { APP_VIEWS_ID_MS_TL } from './appViewsIdMsTl';
import { APP_VIEWS_FR_ES_DE } from './appViewsFrEsDe';
import { APP_VIEWS_IT_PT_RU } from './appViewsItPtRu';
import { APP_VIEWS_NL_AR } from './appViewsNlAr';
import { APP_VIEWS_HI_TR } from './appViewsHiTr';

export { fmt };
export type { AppViewTranslation, CuratedCourseTranslation } from './appViewTypes';

export const APP_VIEW_TRANSLATIONS: Record<string, AppViewTranslation> = {
  ...APP_VIEWS_JA_EN,
  ...APP_VIEWS_ZH_TW_KO,
  ...APP_VIEWS_TH_VI,
  ...APP_VIEWS_ID_MS_TL,
  ...APP_VIEWS_FR_ES_DE,
  ...APP_VIEWS_IT_PT_RU,
  ...APP_VIEWS_NL_AR,
  ...APP_VIEWS_HI_TR,
};

export function getAppViewT(lang: Language | string): AppViewTranslation {
  return APP_VIEW_TRANSLATIONS[lang] || APP_VIEW_TRANSLATIONS.ja;
}
