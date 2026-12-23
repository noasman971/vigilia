/**
 * Prochain jour où un texte trouvé est dit : la recherche ouvre la messe de ce jour. Pur : les messes
 * arrivent une par une, dans l'ordre des jours.
 *
 * Les messes sont composées, et pas seulement leur plan : bien des textes sont empruntés (dimanche repris en
 * semaine, commun d'un commun), et seule la composition dit lesquels. Les déduire des en-têtes en manquait
 * un sur vingt.
 */
import type { FileId } from '@vigilia/content-reader';
import type { PlannedMass, TextSource } from '@vigilia/liturgy-engine';
import { addDays } from '../liturgy/day-view.ts';
import type { MassOccurrence, MassRole } from './types.ts';

/** Une année entière : chaque fête y revient, sauf empêchement. */
const SEARCHED_DAYS = 366;

/** Sections qui portent le titre d'un fichier. */
export const TITLE_SECTIONS = ['Officium', 'Rank'] as const;

const PREFATIONES_FILE = 'Ordo/Prefationes';
/** Prières qui reviennent à presque toute messe (« Orémus ») : elles n'ont pas de jour à elles. */
const PRAYERS_FILE = 'Ordo/Prayers';
/** Insertion du canon prise dans le formulaire du jour : « winner:Communicantes ». */
const OWN_INSERT_PREFIX = 'winner:';

/** Titre ou insertion du canon : ils viennent du plan, qui n'en dit ni le domaine ni la variante. */
type PlannedPlace = Pick<TextSource, 'file' | 'section'>;

/** Place d'un texte dans la base, prête à être datée. */
type DatedPlace = { readonly file: FileId; readonly key: string };

/** Ce qui est lu du plan d'une messe. */
export type SaidMass = Pick<
  PlannedMass,
  'massNumber' | 'file' | 'commune' | 'communicantes' | 'hancIgitur'
> & {
  readonly commemorations: readonly { readonly file: FileId }[];
};

type SaidPart = { readonly sources: readonly TextSource[] };

/** Ce qui est lu d'une messe composée : d'où vient chacun de ses textes. */
export type SaidTexts = {
  readonly prelude: SaidPart | null;
  readonly sections: readonly SaidPart[];
  readonly postMissam: SaidPart | null;
};

/** Dates des textes, remplies messe après messe. */
export type FormularyDates = {
  /** Note une messe et ses textes. À appeler dans l'ordre des jours : le premier vu est gardé. */
  addMass(date: string, mass: SaidMass, texts: SaidTexts): void;
  /** Prochaine messe où ce texte est dit, ou `null`. */
  find(text: TextSource): MassOccurrence | null;
};

/** Jours à parcourir, celui-ci d'abord. */
export function listComingDates(today: string): readonly string[] {
  return Array.from({ length: SEARCHED_DAYS }, (_, index) => addDays(today, index));
}

const makePlannedKey = ({ file, section }: PlannedPlace) => `${file}|${section}`;

/**
 * Clé d'un texte composé. Domaine et variante en sont : deux variantes d'une même section ne se disent pas le
 * même jour (« tempore Adventus »).
 */
const makeTextKey = ({ domain, file, section, variantCondition }: TextSource) =>
  [domain, file, section, variantCondition].join('|');

/** Place d'une insertion du canon : dans le formulaire du jour, ou parmi les préfaces. */
function locateInsert(name: string, file: FileId | null): PlannedPlace {
  if (file === null || !name.startsWith(OWN_INSERT_PREFIX)) return { file: PREFATIONES_FILE, section: name };
  return { file, section: name.slice(OWN_INSERT_PREFIX.length) };
}

/** Textes composés, insertions du canon, et titres des fichiers de la messe. */
function listPlaces(mass: SaidMass, { prelude, sections, postMissam }: SaidTexts): readonly DatedPlace[] {
  const titledFiles = [mass.file, mass.commune, ...mass.commemorations.map(({ file }) => file)];
  const composed = [prelude, ...sections, postMissam].flatMap((part) => part?.sources ?? []);
  const planned = [
    ...[mass.communicantes, mass.hancIgitur]
      .filter((name) => name !== null)
      .map((name) => locateInsert(name, mass.file)),
    ...titledFiles
      .filter((file) => file !== null)
      .flatMap((file) => TITLE_SECTIONS.map((section) => ({ file, section }))),
  ];
  return [
    ...composed.map((text) => ({ file: text.file, key: makeTextKey(text) })),
    ...planned.map((place) => ({ file: place.file, key: makePlannedKey(place) })),
  ];
}

function findRole(file: FileId, mass: SaidMass): MassRole {
  if (file === mass.file) return 'formulary';
  if (file === PREFATIONES_FILE) return 'ordinary';
  if (mass.commemorations.some((commemoration) => commemoration.file === file)) return 'commemoration';
  // Un dimanche repris en semaine reste un formulaire.
  return file.startsWith('Commune/') ? 'commune' : 'formulary';
}

/** Dates vides. */
export function createFormularyDates(): FormularyDates {
  // À part : un formulaire garde le jour de sa propre messe, même si une autre lui emprunte plus tôt.
  const own = new Map<string, MassOccurrence>();
  const borrowed = new Map<string, MassOccurrence>();
  return {
    addMass(date, mass, texts) {
      for (const { file, key } of listPlaces(mass, texts)) {
        const target = file === mass.file ? own : borrowed;
        if (file === PRAYERS_FILE || target.has(key)) continue;
        target.set(key, { date, massNumber: mass.massNumber, role: findRole(file, mass) });
      }
    },
    find(text) {
      // Le plan d'abord : il nomme toute messe qui porte ce titre, la composition n'en lit que quelques-uns.
      const keys = [makePlannedKey(text), makeTextKey(text)];
      const occurrences = [own, borrowed].flatMap((dates) => keys.map((key) => dates.get(key)));
      return occurrences.find((occurrence) => occurrence !== undefined) ?? null;
    },
  };
}
