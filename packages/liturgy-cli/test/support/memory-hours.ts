// Heures en mémoire pour les tests sans base de `hour` : fichiers, titres et textes fictifs, aucun texte liturgique. Seules
// les Complies du mercredi 7 octobre 2026 sont entières : leur office les écrit en entier (`[Special Completorium]`).
import type { MemoryText } from '@vigilia/content-reader';
import {
  computeHour,
  parseCivilDate,
  parseEngineSettings,
  type ComposedHour,
  type EngineSettings,
  type HourOffice,
} from '@vigilia/liturgy-engine';
import { createMemoryEngineData, MEMORY_TEXTS } from './memory-content.ts';

const office = (file: string, section: string, text: string): MemoryText => ({
  domain: 'horas',
  file,
  section,
  text,
});

/** Textes de remplissage : gabarit de Complies, prière appelée, féries, et les Complies fictives du 7 octobre. */
export const MEMORY_HOUR_TEXTS: readonly MemoryText[] = [
  ...MEMORY_TEXTS,
  office('Ordinarium/Completorium', '__preamble', '#Incipit\n'),
  office('Psalterium/Common/Prayers', 'Oremus', 'Oratio ficta.'),
  office('Tempora/Pent19-3', 'Rank', 'Feria ficta;;Feria;;1'),
  office('Tempora/Pent19-4', 'Rank', 'Feria altera;;Feria;;1'),
  office('Sancti/10-07', 'Special Completorium', '#Oratio\nTextus sextus.\n$Oremus'),
];

/** Petit Office fictif : son formulaire ordinaire, dont les Complies sont écrites en entier. */
export const MEMORY_LITTLE_OFFICE_TEXTS: readonly MemoryText[] = [
  office('Commune/C12', 'Rank', 'Parvum fictum;;Simplex;;1;;ex C11'),
  office('Commune/C12', 'Special Completorium', '#Oratio\nTextus parvus.\n&Dominus_vobiscum'),
  office(
    'Psalterium/Common/Prayers',
    'Dominus',
    'Sacerdos.\nRespondet.\nLaicus.\nRespondet laico.\nPost preces.',
  ),
];

/** Données du moteur avec ces heures. */
export const createMemoryHourData = () => createMemoryEngineData(MEMORY_HOUR_TEXTS);

/** Complies fictives du 7 octobre 2026, calculées par le moteur : à changer champ par champ dans un test du rendu. */
export function computeMemoryCompline(
  settings: EngineSettings = parseEngineSettings({}),
): ComposedHour & { readonly office: HourOffice } {
  const { data, texts } = createMemoryHourData();
  const hour = computeHour(parseCivilDate('2026-10-07'), 'compline', { data, texts, settings });
  if (hour.office.kind !== 'day') throw new Error('Office du jour attendu.');
  return { ...hour, office: hour.office };
}
