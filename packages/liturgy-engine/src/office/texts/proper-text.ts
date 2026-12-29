// Texte du propre, puis du commun, d'après horas/specials.pl de Divinum Officium (`getproprium` l. 444-519)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Où une heure cherche un texte (phase 5, lot L4 ; `docs/office.md`, section 6.1 ; CR n. 177, à vérifier) :
 *
 * 1. le propre : la section de l'office ;
 * 2. le commun, si la ligne de [Rank] dit « ex », ou « vide » et que la partie l'admet (`followsVide`). Un autre
 *    office pris pour commun (`Sancti/…`, `Tempora/…`) renvoie au sien, cinq fois au plus ;
 * 3. dans un vrai commun, une section de repli : le verset d'une petite heure est celui d'un nocturne.
 *
 * Une section, du propre ou du commun, arrête la recherche dès qu'elle existe ce jour-là, même si ses conditions ôtent
 * tout son texte : le texte rendu est alors vide, et la partie ne dit rien (DO rend une ligne blanche, vraie en Perl).
 * « N. » n'est remplacé que dans un texte du commun.
 *
 * Limite : la base ne garde pas une section que les rubriques de 1960 vident toujours (`Sancti/10-24 [Lectio3]`). DO
 * s'y arrête, ce module passe au commun. Aucune section que `getproprium` cherche n'est dans ce cas ; une leçon de
 * Matines, que DO ne cherche pas ainsi, ne doit pas se lire par `findProperText`.
 */
import type { FileId } from '@vigilia/content-schema';
import { insertOfficeName } from './office-name.ts';
import {
  isCommonOfSaints,
  readCommuneText,
  readOfficeText,
  type OfficeText,
  type OfficeTexts,
} from './office-texts.ts';

/** Où un texte a été trouvé. */
export type ProperPlace = {
  readonly origin: 'proper' | 'common';
  /** Office où la section a été trouvée : celui de l'heure, son commun, ou celui que ce commun cite. */
  readonly file: FileId;
};

/** Texte trouvé dans le propre ou dans le commun. */
export type ProperText = OfficeText &
  ProperPlace & {
    /** Section lue, celle de repli comprise (`Nocturn 2 Versum` pour `Versum Tertia`). */
    readonly section: string;
  };

/**
 * D'où vient un texte, en mots, pour la phrase d'une règle (« Hymne : celle {source}. »). DO nomme « commun » tout office
 * cité par le rang ou la [Rule] ; une fête reprise est nommée, jamais dite « commun » (`isCommonOfSaints`).
 * @param place Où le texte a été trouvé.
 */
export function describeProperPlace({ origin, file }: ProperPlace): string {
  if (origin === 'proper') return 'de l’office';
  return isCommonOfSaints(file) ? `du commun (${file})` : `de ${file}, que l’office de ce jour reprend`;
}

/** Ce que cherche une partie. */
export type ProperTextOptions = {
  /** Vrai : le commun « vide » sert aussi (`$flag`). */
  readonly followsVide: boolean;
};

/** Sections de repli d'un vrai commun (l. 468-474), sans celles des répons brefs monastiques. */
const COMMON_SUBSTITUTES: Readonly<Record<string, string>> = {
  'Nocturn 1 Versum': 'Versum 1',
  'Versum Tertia': 'Nocturn 2 Versum',
  'Versum Sexta': 'Nocturn 3 Versum',
  'Versum Nona': 'Versum 2',
};

/** Nombre de communs lus de suite (l. 477). */
const MAX_COMMON_STEPS = 5;

/** Commun que cite la ligne de [Rank] d'un office pris pour commun (l. 494-505), ou `null`. */
function findNextCommon(texts: OfficeTexts, file: FileId, options: ProperTextOptions): FileId | null {
  const rank = readOfficeText(texts, { file, overlay: null }, 'Rank')?.text ?? '';
  const match = /;;(ex|vide)\s*(C[0-9a-z]+)/i.exec(rank) ?? /;;(ex|vide)\s*(SanctiM?\/.*?)\s/i.exec(rank);
  if (match === null || (match[1] === 'vide' && !options.followsVide)) return null;
  const name = match[2]!;
  return /^Sancti/i.test(name) ? name : `Commune/${name}`;
}

/** Texte d'un commun, le nom du saint mis. */
function describeCommonText(
  texts: OfficeTexts,
  found: OfficeText,
  place: Pick<ProperText, 'section' | 'file'>,
): ProperText {
  return { ...insertOfficeName(texts, found), origin: 'common', ...place };
}

function findCommonText(texts: OfficeTexts, section: string, options: ProperTextOptions): ProperText | null {
  const substitute = COMMON_SUBSTITUTES[section];
  let office = texts.commune;
  for (let step = 0; step < MAX_COMMON_STEPS && office !== null; step++) {
    const { file } = office;
    const found = step === 0 ? readCommuneText(texts, section) : readOfficeText(texts, office, section);
    if (found !== null) return describeCommonText(texts, found, { section, file });
    const isCommon = /^C/i.test(file);
    const replaced = isCommon && substitute !== undefined ? readOfficeText(texts, office, substitute) : null;
    if (replaced !== null) return describeCommonText(texts, replaced, { section: substitute!, file });
    const next: FileId | null = isCommon ? null : findNextCommon(texts, file, options);
    office = next === null ? null : { file: next, overlay: null };
  }
  return null;
}

/**
 * Texte d'une partie : propre, sinon commun (`getproprium`). `null` : ni l'un ni l'autre n'a la section ; la partie
 * prend alors son défaut (psautier), ou rend une absence. Texte vide : ses conditions l'ôtent ce jour-là, sans défaut.
 * @param texts Textes de l'heure.
 * @param section Section (`Capitulum Sexta`, `Versum Tertia`).
 * @param options Portée du commun « vide ».
 */
export function findProperText(
  texts: OfficeTexts,
  section: string,
  options: ProperTextOptions,
): ProperText | null {
  const proper = readOfficeText(texts, texts.winner, section);
  if (proper !== null) return { ...proper, origin: 'proper', section, file: texts.winner.file };
  const type = texts.day.commune?.type ?? '';
  if (type === '' || !(/^ex/i.test(type) || options.followsVide)) return null;
  return findCommonText(texts, section, options);
}
