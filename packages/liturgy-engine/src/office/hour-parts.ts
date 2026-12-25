/**
 * Registre des fournisseurs d'une heure (phase 5, lot L8) : la réunion des tables de chaque lot, une fonction par heure
 * et par titre du gabarit. Chaque lot remplit la sienne, dans son dossier ; ce fichier ne change pas.
 *
 * | Heure | Titres, et le lot qui les fournit |
 * |---|---|
 * | Matines | `Invitatorium`, `Hymnus`, `Psalmi cum lectionibus` : L12, L13 ; `Oratio` : L11 |
 * | Laudes | `Psalmi`, `Capitulum Hymnus Versus`, `Canticum: Benedictus`, `Preces Feriales` : L10 ; `Oratio`, `Litaniæ` : L11 |
 * | Prime | `Hymnus`, `Psalmi` : L9 ; `Capitulum Responsorium Versus`, `Martyrologium`, `Lectio brevis` : L14 |
 * | Tierce, Sexte, None | `Hymnus`, `Psalmi`, `Capitulum Responsorium Versus` : L9 ; `Oratio` : L11 |
 * | Vêpres | `Psalmi`, `Capitulum Hymnus Versus`, `Canticum: Magnificat`, `Preces Feriales` : L10 ; `Oratio` : L11 |
 * | Complies | `Psalmi`, `Hymnus`, `Capitulum Responsorium Versus`, `Canticum: Nunc dimittis`, `Antiphona finalis` : L9 |
 *
 * `Oratio` de Prime et de Complies : lignes fixes du gabarit ; demandée à L11 seulement si la [Rule] la limite.
 * Tout autre titre est fait par `composeHour` (`hour-sections.ts`). Un titre sans fournisseur rend une partie « pas
 * assemblée » (`HourPart.isAssembled`), jamais un texte inventé.
 */
import { COMPLINE_PROVIDERS } from './compline/providers.ts';
import type { HourProviders, HourSectionProvider, ProvidedSectionTitle } from './hour-provider.ts';
import { LAUDS_VESPERS_PROVIDERS } from './lauds-vespers/providers.ts';
import { MATINS_PROVIDERS } from './matins/providers.ts';
import { MINOR_HOURS_PROVIDERS } from './minor-hours/providers.ts';
import type { OfficeHour } from './office-types.ts';
import { ORATION_PROVIDERS } from './orations/providers.ts';
import { PRIME_PROVIDERS } from './prime/providers.ts';

/**
 * Réunit des tables de fournisseurs.
 * @param tables Une table par lot.
 * @throws Si deux tables fournissent le même titre de la même heure.
 */
export function mergeHourProviders(tables: readonly HourProviders[]): HourProviders {
  const merged: Partial<Record<OfficeHour, Partial<Record<ProvidedSectionTitle, HourSectionProvider>>>> = {};
  for (const table of tables) {
    for (const [hour, sections] of Object.entries(table) as [OfficeHour, HourProviders[OfficeHour]][]) {
      const known = merged[hour] ?? {};
      const repeated = Object.keys(sections ?? {}).find((title) => title in known);
      if (repeated !== undefined) throw new Error(`Deux fournisseurs pour « ${repeated} » (${hour}).`);
      merged[hour] = { ...known, ...sections };
    }
  }
  return merged;
}

/** Fournisseurs écrits à ce jour. */
export const HOUR_PROVIDERS: HourProviders = mergeHourProviders([
  MATINS_PROVIDERS,
  LAUDS_VESPERS_PROVIDERS,
  PRIME_PROVIDERS,
  MINOR_HOURS_PROVIDERS,
  COMPLINE_PROVIDERS,
  ORATION_PROVIDERS,
]);
