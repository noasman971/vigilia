/**
 * Contenu de l'écran Prières : les dévotions qui ont leur écran, puis les prières, par groupe. Pur.
 *
 * Noms français des groupes : mots de l'app, à valider par le propriétaire (docs/devotions.md, règle 7).
 */
import type { TextSource } from '@vigilia/liturgy-engine';
import type { Href } from 'expo-router';
import { ANGELUS_ID } from '../../devotions/angelus.ts';
import { PRAYER_GROUPS, PRAYERS, type Prayer, type PrayerGroup } from '../../devotions/prayer-catalogue.ts';

/** Dévotion qui a son écran. */
export type DevotionLink = {
  readonly title: string;
  readonly address: '/chapelet' | '/angelus' | '/neuvaine/nouvelle';
};

export const ANGELUS_TITLE = 'Angélus et Regina cæli';

/** Leurs lignes, dans l'ordre. */
export const DEVOTION_LINKS: readonly DevotionLink[] = [
  { title: 'Chapelet', address: '/chapelet' },
  { title: ANGELUS_TITLE, address: '/angelus' },
  { title: 'Nouvelle neuvaine', address: '/neuvaine/nouvelle' },
];

/** Écran d'une prière de la bibliothèque : l'Angélus a le sien, avec le *Regina cæli*. */
export const addressCompanionPrayer = (id: string): Href =>
  id === ANGELUS_ID ? '/angelus' : { pathname: '/oraison/[id]', params: { id } };

const GROUP_NAMES: Readonly<Record<PrayerGroup, string>> = {
  daily: 'Chaque jour',
  morning: 'Le matin',
  evening: 'Le soir',
  virgin: 'À la Vierge',
  holySpirit: 'Au Saint-Esprit',
  blessedSacrament: 'Au Saint-Sacrement',
  saints: 'Aux anges et aux saints',
  dead: 'Pour les défunts',
  mass: 'Autour de la messe',
  office: 'Autour de l’office',
};

/** Un groupe de la liste. */
export type PrayerSection = {
  readonly group: PrayerGroup;
  readonly title: string;
  readonly prayers: readonly Prayer[];
};

/** Prières du catalogue, par groupe et dans son ordre. Un groupe vide ne paraît pas. */
export function listPrayerSections(prayers: readonly Prayer[] = PRAYERS): readonly PrayerSection[] {
  return PRAYER_GROUPS.map((group) => ({
    group,
    title: GROUP_NAMES[group],
    prayers: prayers.filter((prayer) => prayer.group === group),
  })).filter((section) => section.prayers.length > 0);
}

/** Passages lus dans la base pour ces prières, dans l'ordre : ce que montre « Source ». */
export const listTextSources = (prayers: readonly Prayer[]): readonly TextSource[] =>
  prayers.flatMap(({ parts }) =>
    parts.map(({ domain, file, section }) => ({ domain, file, section, variantCondition: '' })),
  );
