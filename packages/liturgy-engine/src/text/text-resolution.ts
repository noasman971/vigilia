// Lecture d'une section, d'après SetupString.pl de Divinum Officium (`setupstring_parse_file` l. 318-371 ;
// `get_loadtime_inclusion`, commun pascal, l. 519-527 ; `setupstring_layers` l. 551-576 ; `setupstring`,
// sections laissées à `getrefs`, l. 812-820 ; `officestring` l. 860-917) (licence MIT, Copyright (c) 2026
// Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Résolution d'un texte de la base (lot P13 ; ADR 0008, section 6.4 ; `docs/modele-de-donnees.md`,
 * « Algorithme de la phase 2 » ; `docs/messe.md`, « Composition des propres », règle 1) :
 *
 * 1. domaine de lecture : `setupstring_layers` (la messe lit dans l'office un nom `Comment$` ou
 *    `C<chiffre>`, ou un fichier absent de `missa`) ;
 * 2. variante : la dernière dont la condition est vraie, avec le contexte complet du jour
 *    (`selectTextVariant`) ;
 * 3. si le texte dépend du jour : conditions (`processConditionalLines`, qui ôte aussi le « ~ » de
 *    tête), puis renvois gardés (`expandKeptReferences`), lus depuis le domaine du lecteur ;
 * 4. `officestring` : pour un fichier `Pent…` ou `Epi…` du temporal (sauf `Pent01` à `Pent05`), une
 *    section de `Tempora/<semaine du mois>` remplace celle du fichier. Le soir, l'office du lendemain lit la
 *    semaine du lendemain (`openOfficeFile`, paramètre `monthWeek`).
 *
 * Dans l'office (`TextReader.office`, phase 5, lot L4 ; `docs/office.md`, section 6.1), deux règles de plus,
 * que DO n'applique pas à la messe (`!$missa`) :
 *
 * 5. commun pascal (`get_loadtime_inclusion`) : au temps pascal, un renvoi vers `C1`, `C2` ou `C3` lit
 *    `C1p`, `C2p` ou `C3p`, sauf pour les sections `PASCHAL_COMMON_EXCEPTIONS`. C'est le fichier
 *    **demandé** (le plus externe) qui en décide, pas celui où le renvoi est écrit : s'il est lui-même un
 *    commun `C1`, `C2`, `C3` (`C10` et `C12` comptent, même motif), rien ne change ;
 * 6. une section `[Commemoratio…]` garde ses renvois : `getrefs` les lit selon l'heure
 *    (`src/office/texts/inserted-references.ts`). `[LectioE…]` et `[Evangelium…]` aussi, sauf si leur texte cite un
 *    commun. DO n'en juge qu'une fois, sur le texte de la section demandée : tous les renvois qui suivent sont lus.
 *
 * Jetons `$…` et `&…`, marques `⟦manquant …⟧` : gardés. Un `__preamble` n'est jamais lu ici.
 * Forme rendue : celle de `setupstring`, lignes jointes par « \n » et terminées par « \n ».
 */
import type { CalendarData, FileId, TextDomain, TextLookup } from '@vigilia/content-schema';
import { computeOfficeMonthWeek, usesMonthWeek } from '../calendar/office-string.ts';
import { processConditionalLines, type ConditionContext } from '../conditions.ts';
import type { CivilDate } from '../dates/civil-date.ts';
import type { MonthWeekReading } from '../dates/month-week.ts';
import { normalizeFileId } from '../data/domain-fallback.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import { expandKeptReferences, type ReferenceTarget } from './kept-references.ts';
import { selectTextVariant } from './text-conditions.ts';

/** Langue des textes composés : le latin (la base privée ajoute le français, phase 7). */
const TEXT_LANGUAGE = 'la';

/** Profondeur des renvois imbriqués (DO s'arrête après 7 tours, `SS` l. 833-838). */
const MAX_REFERENCE_DEPTH = 7;

/** Nom qu'un lecteur de la messe lit toujours dans l'office (`setupstring_layers`, `SS` l. 570-573). */
const OFFICE_LAYER_FILE_PATTERN = /Comment$|C\d/;

/** Source d'un texte lu : domaine, fichier, section et condition de la variante. */
export type TextSource = {
  readonly domain: TextDomain;
  readonly file: FileId;
  readonly section: string;
  readonly variantCondition: string;
};

/** Ce que l'office change à la lecture d'un texte (`!$missa` dans DO). */
export type OfficeReading = {
  /** Temps pascal, pour le commun des renvois (`$dayname[0]` contient « Pasc »). */
  readonly isPaschaltide: boolean;
};

/** Ce que lit une résolution : base, domaine du lecteur, jour, réglages ; sources notées dans l'ordre. */
export type TextReader = {
  readonly data: CalendarData;
  readonly texts: TextLookup;
  /** Domaine du lecteur (`$datafolder`). */
  readonly domain: TextDomain;
  readonly date: CivilDate;
  readonly conditions: ConditionContext;
  readonly decisions: DecisionContext;
  /** Sources lues, dans l'ordre (rempli par la lecture). */
  readonly sources: TextSource[];
  /** Lecture de l'office ; absente à la messe. */
  readonly office?: OfficeReading;
  /** Semaines omises en octobre et en novembre (heures de l'office) ; absent : lecture de DO. */
  readonly monthWeekReading?: MonthWeekReading | undefined;
};

/**
 * Domaine où se lit un fichier pour ce lecteur (`setupstring_layers`), ou `null` s'il n'existe pas.
 * @param reader Lecteur.
 * @param file Fichier, normalisé.
 */
export function findTextReadingDomain(reader: TextReader, file: FileId): TextDomain | null {
  const isInOffice = reader.texts.hasFile('horas', file);
  if (reader.domain === 'horas' || OFFICE_LAYER_FILE_PATTERN.test(file)) return isInOffice ? 'horas' : null;
  if (reader.texts.hasFile('missa', file)) return 'missa';
  return isInOffice ? 'horas' : null;
}

/** Sections qui gardent le commun écrit au temps pascal (`SS` l. 519-524 : reprises d'un commun à l'autre). */
const PASCHAL_COMMON_EXCEPTIONS = /Hymnus|Oratio|Lectio|Secreta|Postcommunio|Versum/i;

/** Cible d'un renvoi, commun pascal mis (`get_loadtime_inclusion`, `SS` l. 519-527). */
function applyPaschalCommon(
  reader: TextReader,
  requested: ReferenceTarget,
  target: ReferenceTarget,
): ReferenceTarget {
  const isPaschaltide = reader.office?.isPaschaltide ?? false;
  if (!isPaschaltide || /C[123]/.test(requested.file)) return target;
  if (PASCHAL_COMMON_EXCEPTIONS.test(target.section)) return target;
  return { ...target, file: target.file.replace(/(C[123][abcd]*)(?![p\d])/g, '$1p') };
}

/** Vrai si `setupstring` laisse à `getrefs` les renvois de la section demandée, d'après son texte (`SS` l. 813-820). */
function keepsReferences(reader: TextReader, section: string, text: string): boolean {
  if (reader.office === undefined) return false;
  if (section.includes('Commemoratio')) return true;
  return /LectioE|Evangelium/.test(section) && !text.includes('Commune');
}

/** Lit une cible ; `requested` : fichier et section demandés (`$fname`, `$key`), d'où part la lecture. */
function readSectionAtDepth(
  reader: TextReader,
  target: ReferenceTarget,
  requested: ReferenceTarget,
  depth: number,
): string | null {
  const file = normalizeFileId(target.file);
  const domain = findTextReadingDomain(reader, file);
  if (domain === null) return null;
  const variants = reader.texts.findVariants(domain, file, target.section, TEXT_LANGUAGE);
  const variant = selectTextVariant(variants, reader.conditions, reader.decisions);
  if (variant === null) return null;
  reader.sources.push({ domain, file, section: target.section, variantCondition: variant.variantCondition });
  if (!variant.isDayDependent) return `${variant.text}\n`;
  const lines = processConditionalLines(variant.text.split('\n'), reader.conditions).lines;
  const text = lines.length === 0 ? '' : `${lines.join('\n')}\n`;
  if (depth === 0 && keepsReferences(reader, requested.section, text)) return text;
  if (depth >= MAX_REFERENCE_DEPTH) return text;
  return expandKeptReferences(text, { file, section: target.section }, (next) =>
    readSectionAtDepth(reader, applyPaschalCommon(reader, requested, next), requested, depth + 1),
  );
}

/**
 * Texte d'une section, comme `setupstring` le rend au lecteur : terminé par « \n », ou `null` si la
 * section n'existe pas ce jour-là (ni le fichier, ni une variante vraie).
 * @param reader Lecteur.
 * @param file Fichier (`Sancti/01-01`, éventuellement avec « dossier/../ »).
 * @param section Section (`Introitus`).
 */
export function readSection(reader: TextReader, file: FileId, section: string): string | null {
  const requested = { file, section };
  return readSectionAtDepth(reader, requested, requested, 0);
}

/** Fichier lu comme `officestring` le lit : fichier, et semaine du mois versée par-dessus. */
export type OfficeFile = {
  readonly file: FileId;
  /** `Tempora/<semaine du mois>` dont les sections remplacent celles du fichier, ou `null`. */
  readonly overlay: FileId | null;
};

/**
 * Fichier lu par `officestring` (`SS` l. 860-917) : un fichier `Pent…` ou `Epi…` du temporal (sauf
 * `Pent01` à `Pent05`) reçoit les sections de `Tempora/<semaine du mois>`.
 * @param reader Lecteur (jour).
 * @param file Fichier.
 * @param monthWeek Semaine du mois (par défaut : celle du jour). Pour l'office du lendemain, dit aux premières
 *   Vêpres (`$flag`), celle du lendemain : `computeNextDayMonthWeek`.
 */
export function openOfficeFile(
  reader: TextReader,
  file: FileId,
  monthWeek: string | null = computeOfficeMonthWeek(reader.date, reader.monthWeekReading),
): OfficeFile {
  const normalized = normalizeFileId(file);
  if (!usesMonthWeek(normalized)) return { file: normalized, overlay: null };
  return { file: normalized, overlay: monthWeek === null ? null : `Tempora/${monthWeek}` };
}

/**
 * Section d'un fichier lu par `officestring` : celle de la semaine du mois si elle existe ce jour-là,
 * sinon celle du fichier.
 * @param reader Lecteur.
 * @param office Fichier ouvert par `openOfficeFile`.
 * @param section Section.
 */
export function readOfficeSection(reader: TextReader, office: OfficeFile, section: string): string | null {
  const overlaid = office.overlay === null ? null : readSection(reader, office.overlay, section);
  return overlaid ?? readSection(reader, office.file, section);
}

/**
 * Vrai si la section existe ce jour-là dans un fichier lu par `officestring` (`exists` de Perl). Rien
 * n'est noté aux sources.
 * @param reader Lecteur.
 * @param office Fichier ouvert par `openOfficeFile`.
 * @param section Section.
 */
export function hasOfficeSection(reader: TextReader, office: OfficeFile, section: string): boolean {
  return readOfficeSection({ ...reader, sources: [] }, office, section) !== null;
}
