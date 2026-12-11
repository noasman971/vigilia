// En-têtes d'un fichier, d'après SetupString.pl de Divinum Officium (`setupstring` : choix de la
// variante, titre pris dans [Officium]) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis
// complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Lecture des en-têtes d'un fichier dans l'instantané `CalendarData` (ADR 0008, sections 4.2 et 5.3 ;
 * `docs/calendrier.md`, « En-têtes »). Lignes relues le 10 décembre 2026 dans la copie (commit
 * `12159e71…`) : `SS` l. 334-347 (variante gardée), l. 845-849 (titre de [Rank] remplacé par
 * [Officium]).
 *
 * Existence d'une section un jour donné : sur ses variantes et leurs conditions, jamais sur
 * `sectionNames` seul (57 clés latines n'ont que des variantes sous condition ; ADR 0008, section 4.2).
 */
import type { CalendarData, FileHeaders, FileId, StoredVariant, TextDomain } from '@vigilia/content-schema';
import { evaluateCondition, processConditionalLines, type ConditionContext } from '../conditions.ts';
import { computeDayOfWeek, isLeapYear, type CivilDate } from '../dates/civil-date.ts';

/** Nom qu'un lecteur de la messe lit toujours dans l'office (`setupstring_layers`, `SS` l. 570-573). */
const OFFICE_LAYER_FILE_PATTERN = /Comment$|C\d/;

/** Profondeur maximale des renvois `@Fichier:Section` suivis dans un en-tête. */
const MAX_REFERENCE_DEPTH = 4;

/** Renvoi gardé d'une ligne seule : `@Sancti/10-07:Rank` (sans substitution). */
const KEPT_REFERENCE_LINE = /^@([^:\s]+):([^:\s]+)$/;

/**
 * Contexte des conditions des en-têtes, pour un jour et un domaine : sujets connus sans l'occurrence
 * (`SS` l. 17-37, `%subjects`). Office : Laudes (`ad Laudes`, comme l'oracle) ; messe : `ad missam`,
 * messe 1 (le numéro de la messe vient du lot P12). Inconnus ici, donc faux dans une condition :
 * `tempore` (temps, `get_tempus_id`), `die` (nom du jour), `officio`, `commune`, `votiva`,
 * `dioecesis`. Dans le calendrier général, seules quatre [Rule] en dépendent, aucun [Rank] ni
 * [Officium] (relevé le 10 décembre 2026 : office `Sancti/01-11`, `Commune/C12`, `C12N` ; messe
 * `Sancti/07-04oct`) : les lots qui lisent [Rule] (P10 à P13) complètent ce contexte.
 * @param date Jour.
 * @param domain Domaine.
 */
export function createHeaderConditionContext(date: CivilDate, domain: TextDomain): ConditionContext {
  return {
    subjects: {
      feria: String(computeDayOfWeek(date) + 1),
      ad: domain === 'missa' ? 'missam' : 'Laudes',
      missa: domain === 'missa' ? '1' : '',
      mense: String(date.month),
      anno: isLeapYear(date.year) ? 'bissextili' : 'communi',
    },
  };
}

/**
 * Clé de `CalendarData.headers` : `${domain}:${file}` (TSDoc d'`engine-data.ts`). Écrite dans le
 * moteur, qui ne dépend pas de `content-reader` ; les tests en mémoire l'importent.
 * @param domain Domaine du fichier.
 * @param file Fichier sans « .txt » (`Sancti/10-07`).
 */
export function makeCalendarHeadersKey(domain: TextDomain, file: FileId): string {
  return `${domain}:${file}`;
}

/**
 * En-têtes d'un fichier latin de ce domaine, ou `undefined` s'il n'a aucun texte latin dans ce domaine.
 * @param data Instantané du calendrier.
 * @param domain Domaine.
 * @param file Fichier.
 */
export function findFileHeaders(
  data: CalendarData,
  domain: TextDomain,
  file: FileId,
): FileHeaders | undefined {
  return data.headers.get(makeCalendarHeadersKey(domain, file));
}

/**
 * Domaine où `setupstring` lit les sections d'un fichier pour un lecteur de ce domaine : la messe lit
 * dans l'office un commun `C<chiffre>`, `Psalterium/Comment`, ou un fichier absent de `missa`
 * (`setupstring_layers`, `SS` l. 551-576, relu le 10 décembre 2026). Chaque appel repart du domaine
 * du lecteur (`$datafolder`) : un renvoi aussi. `null` : le fichier n'existe dans aucun des deux.
 * @param data Instantané du calendrier.
 * @param domain Domaine du lecteur.
 * @param file Fichier, normalisé.
 */
export function findHeaderReadingDomain(
  data: CalendarData,
  domain: TextDomain,
  file: FileId,
): TextDomain | null {
  const isInOffice = findFileHeaders(data, 'horas', file) !== undefined;
  if (domain === 'horas' || OFFICE_LAYER_FILE_PATTERN.test(file)) return isInOffice ? 'horas' : null;
  if (findFileHeaders(data, 'missa', file) !== undefined) return 'missa';
  return isInOffice ? 'horas' : null;
}

/**
 * Variante gardée par `setupstring` : la dernière, dans l'ordre de la base, dont la condition est vraie
 * (`''` l'est toujours). Une condition inconnue (valeur du jour absente du contexte) n'est pas vraie.
 * @param variants Variantes d'une section, dans l'ordre de la base.
 * @param context Contexte des conditions.
 */
export function selectVariant(
  variants: readonly StoredVariant[],
  context: ConditionContext,
): StoredVariant | null {
  let selected: StoredVariant | null = null;
  for (const variant of variants) {
    if (evaluateCondition(variant.variantCondition, context) === true) selected = variant;
  }
  return selected;
}

/**
 * Choix de la variante d'une section lue : par défaut `selectVariant` avec le contexte de la lecture.
 * La liste des mémoires de la messe passe le sien (point de décision `nonRubrica1960Condition`, lot P13).
 */
export type VariantSelector = (variants: readonly StoredVariant[]) => StoredVariant | null;

function resolveVariantText(variant: StoredVariant, context: ConditionContext): string {
  if (!variant.isDayDependent) return variant.text;
  return processConditionalLines(variant.text.split('\n'), context).lines.join('\n');
}

function readSectionAtDepth(
  data: CalendarData,
  where: { readonly domain: TextDomain; readonly file: FileId; readonly section: string },
  context: ConditionContext,
  depth: number,
  select: VariantSelector,
): string | null {
  const readingDomain = findHeaderReadingDomain(data, where.domain, where.file);
  const headers = readingDomain === null ? undefined : findFileHeaders(data, readingDomain, where.file);
  const variant = select(headers?.sections.get(where.section) ?? []);
  if (variant === null) return null;
  const lines = resolveVariantText(variant, context).split('\n');
  const resolved = lines.map((line) => {
    const reference = KEPT_REFERENCE_LINE.exec(line.trim());
    if (reference === null || depth >= MAX_REFERENCE_DEPTH) return line;
    const target = { domain: where.domain, file: reference[1]!, section: reference[2]! };
    return readSectionAtDepth(data, target, context, depth + 1, select) ?? line;
  });
  return resolved.join('\n');
}

/**
 * Texte d'une section d'en-tête un jour donné, pour un lecteur d'un domaine : fichier lu dans le domaine
 * de `findHeaderReadingDomain`, variante gardée, conditions appliquées si le texte dépend du jour,
 * renvois `@Fichier:Section` d'une ligne suivis depuis le domaine du lecteur (héritages de domaine
 * gardés par la construction, `docs/modele-de-donnees.md` ; plan, revue de P04 : 109 en-têtes). `null` :
 * pas de section ce jour-là.
 * @param data Instantané du calendrier.
 * @param where Domaine du lecteur, fichier et section (une section du motif `CALENDAR_SECTION_PATTERN`).
 * @param context Contexte des conditions.
 * @param select Choix de la variante (par défaut : `selectVariant` avec `context`).
 */
export function readHeaderSection(
  data: CalendarData,
  where: { readonly domain: TextDomain; readonly file: FileId; readonly section: string },
  context: ConditionContext,
  select: VariantSelector = (variants) => selectVariant(variants, context),
): string | null {
  return readSectionAtDepth(data, where, context, 0, select);
}

/**
 * Ligne de [Rank] telle que `setupstring` la rend : première ligne non vide de la section, premier
 * champ remplacé par [Officium] (espaces de fin ôtés) quand le fichier en a un (`SS` l. 845-849).
 * `null` : pas de [Rank] ce jour-là.
 * @param data Instantané du calendrier.
 * @param domain Domaine du lecteur.
 * @param file Fichier.
 * @param context Contexte des conditions.
 */
export function readRankLine(
  data: CalendarData,
  domain: TextDomain,
  file: FileId,
  context: ConditionContext,
): string | null {
  const rank = readHeaderSection(data, { domain, file, section: 'Rank' }, context);
  if (rank === null) return null;
  const officium = readHeaderSection(data, { domain, file, section: 'Officium' }, context);
  const line = rank.split('\n').find((candidate) => candidate.trim() !== '') ?? '';
  if (officium === null) return line;
  // Perl `s/^.*?;;/…;;/` : seul le premier champ change, et seulement s'il y a un « ;; ».
  const separator = line.indexOf(';;');
  return separator < 0 ? line : `${officium.replace(/\s+$/, '')}${line.slice(separator)}`;
}
