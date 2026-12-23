// Contenu en mémoire pour les tests sans base de la ligne de commande (`createMemoryCalendarData`,
// `createMemoryTextLookup`). Fichiers et titres fictifs, textes de remplissage (« Textus primus »),
// aucun texte liturgique.
import {
  ContentDatabaseError,
  createMemoryCalendarData,
  createMemoryTextLookup,
  type ContentDatabaseErrorCode,
  type FixedCalendarEntry,
  type MemoryText,
} from '@vigilia/content-reader';
import type { CommandEnvironment, OpenedEngineData } from '../../src/index.ts';

/** Fête fictive du 7 octobre : une messe, Gloria et Credo. */
const FEAST_OF_OCTOBER: readonly MemoryText[] = [
  {
    domain: 'horas',
    file: 'Sancti/10-07',
    section: 'Rank',
    text: 'Festum fictum primum;;Duplex 2 classis;;5;;',
  },
  {
    domain: 'missa',
    file: 'Sancti/10-07',
    section: 'Rank',
    text: 'Festum fictum primum;;Duplex 2 classis;;5;;',
  },
  { domain: 'missa', file: 'Sancti/10-07', section: 'Rule', text: 'Gloria\nCredo' },
  { domain: 'missa', file: 'Sancti/10-07', section: 'Introitus', text: 'Textus primus.' },
  { domain: 'missa', file: 'Sancti/10-07', section: 'Oratio', text: 'Textus secundus.' },
];

/** Fête fictive du 17 novembre : deux messes (`multiple2`), donc `massNumbersShown`. */
const FEAST_OF_NOVEMBER: readonly MemoryText[] = [
  {
    domain: 'horas',
    file: 'Sancti/11-17',
    section: 'Rank',
    text: 'Festum fictum alterum;;Duplex 2 classis;;5;;',
  },
  {
    domain: 'missa',
    file: 'Sancti/11-17',
    section: 'Rank',
    text: 'Festum fictum alterum;;Duplex 2 classis;;5;;',
  },
  { domain: 'missa', file: 'Sancti/11-17', section: 'Rule', text: 'multiple2' },
  { domain: 'missa', file: 'Sancti/11-17', section: 'Introitus', text: 'Textus tertius.' },
];

/** Vendredi saint fictif : règle « Full text » ([Prelude] seule). */
const FULL_TEXT_DAY: readonly MemoryText[] = [
  { domain: 'missa', file: 'Tempora/Quad6-5', section: 'Rank', text: 'Feria ficta;;Feria major;;7' },
  { domain: 'missa', file: 'Tempora/Quad6-5', section: 'Rule', text: 'Full text' },
  { domain: 'missa', file: 'Tempora/Quad6-5', section: 'Prelude', text: '!Rubrica ficta\nTextus quartus.' },
];

/** Dimanche des Rameaux fictif : [Prelude] avant l'Ordo, [Post Missam] après, absente du formulaire. */
const ADDED_PARTS_DAY: readonly MemoryText[] = [
  { domain: 'missa', file: 'Tempora/Quad6-0', section: 'Rank', text: 'Dominica ficta;;Semiduplex;;6.9' },
  { domain: 'missa', file: 'Tempora/Quad6-0', section: 'Rule', text: 'Prelude\nPost Missam' },
  { domain: 'missa', file: 'Tempora/Quad6-0', section: 'Prelude', text: 'Textus quintus.\n_\n&Gloria' },
];

/** Textes de remplissage. */
export const MEMORY_TEXTS: readonly MemoryText[] = [
  ...FEAST_OF_OCTOBER,
  ...FEAST_OF_NOVEMBER,
  ...FULL_TEXT_DAY,
  ...ADDED_PARTS_DAY,
];

/** Entrées fixes du calendrier fictif. */
const FIXED_ENTRIES: readonly FixedCalendarEntry[] = [
  {
    monthDay: '10-07',
    position: 0,
    file: 'Sancti/10-07',
    title: 'Festum fictum primum',
    rank: '',
    sourceId: 'test',
  },
  {
    monthDay: '11-17',
    position: 0,
    file: 'Sancti/11-17',
    title: 'Festum fictum alterum',
    rank: '',
    sourceId: 'test',
  },
];

/** Données du moteur en mémoire, avec un compteur de fermetures. */
export type MemoryEngineData = OpenedEngineData & { readonly closeCount: () => number };

/**
 * Données du moteur en mémoire.
 * @param texts Textes (ceux de `MEMORY_TEXTS` par défaut).
 */
export function createMemoryEngineData(texts: readonly MemoryText[] = MEMORY_TEXTS): MemoryEngineData {
  let closed = 0;
  return {
    data: createMemoryCalendarData({ fixedEntries: FIXED_ENTRIES, texts }),
    texts: createMemoryTextLookup(texts),
    close: () => {
      closed += 1;
    },
    closeCount: () => closed,
  };
}

/** Hôte de test : ouvre toujours les mêmes données, et note chaque chemin demandé. */
export type MemoryEnvironment = CommandEnvironment & {
  readonly openedPaths: (string | null)[];
  readonly opened: MemoryEngineData;
};

/**
 * Hôte de test en mémoire.
 * @param opened Données rendues à chaque ouverture.
 */
export function createMemoryEnvironment(
  opened: MemoryEngineData = createMemoryEngineData(),
): MemoryEnvironment {
  const openedPaths: (string | null)[] = [];
  return {
    openedPaths,
    opened,
    openEngineData: (databasePath) => {
      openedPaths.push(databasePath);
      return opened;
    },
  };
}

/**
 * Hôte dont la base manque (ou n'a pas la version attendue).
 * @param code Code de l'erreur de lecture.
 */
export function createUnavailableEnvironment(code: ContentDatabaseErrorCode = 'missing'): CommandEnvironment {
  return {
    openEngineData: (databasePath) => {
      throw new ContentDatabaseError(code, `Base de contenu indisponible : ${databasePath ?? 'défaut'}.`);
    },
  };
}
