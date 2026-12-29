/**
 * Heure du moteur sous la forme que Divinum Officium (DO) affiche, et ce que cette mise en page ajoute, ôté des deux
 * côtés : pour comparer un texte entier, clé `text` (phase 5, lots L5 et L8). `displayVerse` suit horasscripts.pl
 * (`handleverses` l. 398-424), `displayLesson` specmatins.pl (`format_lectio` l. 1405-1465) de Divinum Officium (licence
 * MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
 */
import type { ComposedHour, HourItem, PsalmPiece, PsalmReading } from '@vigilia/liturgy-engine';
import type { OracleHour } from './hours-line.ts';

/** Verset tel que DO le montre : lettre et flexe ôtées, numéro et parenthèse en rubrique. */
export function displayVerse(line: string): string {
  return line
    .replace(/(?<=\d)[a-z]/u, '')
    .replace(/\(\d+[a-z]?\)/u, '')
    .replace(/^(?:\d+:)?\d+[a-z]?/u, (number) => `/:${number}:/`)
    .replace(/\(\d+[a-z]?\)/u, (number) => `/:${number}:/`)
    .replace(/\(.*?\)/u, (rubric) => `/:${rubric}:/`)
    .replace(/‡\s+(.*?)\*\s*/gu, (_match, half: string) => `* ${half}`)
    .replace(/†\s*/gu, '');
}

const joinVerse = ({ verse, letter }: { verse: number; letter: string | null }) => `${verse}${letter ?? ''}`;

/** Titre de DO : « Psalmus 144(13b-21) », ou celui du cantique et son lieu. */
function describeHeading({ psalm: { number, from, to }, heading }: PsalmPiece): string[] {
  const bounds = from === null || to === null ? '' : `(${joinVerse(from)}-${joinVerse(to)})`;
  if (heading === null) return [`!Psalmus ${number}${bounds}`];
  return [`!${heading.title}`, ...(heading.place === '' ? [] : [`!${heading.place}`])];
}

/** Sortie de `psalm` de DO, sans le rang du psaume dans l'heure (« [3] »). */
export function describePsalm({ psalm, doxology }: PsalmReading): string {
  const verses = psalm.text.split('\n').map(displayVerse);
  // `$psnum == 234` : le symbole n'a pas de numéros, DO met une initiale au premier.
  if (psalm.psalm.number === 234) verses[0] = `v. ${verses[0]}`;
  return [...describeHeading(psalm), ...verses, ...(doxology === null ? [] : ['&Gloria'])].join('\n');
}

/** Morceau rendu, sous la forme que DO affiche. */
export function displayItem(item: HourItem): string {
  if (item.kind === 'psalm') return describePsalm({ psalm: item as PsalmPiece, doxology: null });
  if (item.kind === 'text') return addFinalDots(item.text);
  if (item.kind === 'omission') return (item as { notice?: string | null }).notice ?? '';
  return `<absence ${item.file}>`;
}

/** Point final que DO ajoute, à l'affichage, à une antienne qui n'en a pas (`ho` l. 139), avant ou sans la marque. */
const addFinalDots = (text: string): string =>
  text.replace(
    /^(\s*Ant\..*[\p{L}\p{N}_])( \/:‡:\/)?$/gmu,
    (_line, ant: string, mark = '') => `${ant}.${mark}`,
  );

/** Leçon de Matines : DO met une majuscule au premier mot de chaque verset numéroté (« 2 Per quem… »). */
export const displayLesson = (text: string): string =>
  text.replace(/^(\d+\s+)(.)/gmu, (_match, number: string, first: string) => number + first.toUpperCase());

/** Marques de mise en page, blancs, rang des psaumes : ce que l'affichage de DO change sans toucher au texte. */
export const removeLayout = (text: string): string =>
  text
    .replace(/\{:.*?:\}/gu, '')
    .replace(/<br\/>|<\/?span[^>]*>|<<|>>|[«»]|\/:|:\//gu, ' ')
    .replace(/\[\d+\]/gu, '')
    // Voyelles muettes des hymnes : « Ill[e] amor » ; DO les met en italique.
    .replace(/\[([æaeiou]m?)\]/gu, '$1')
    .replace(/^\s*(?:!+x?!*|#)/gmu, '')
    .replace(/^\s*[vr]\.\s/gmu, '')
    .replace(/[\s_~{}]+/gu, '');

/** Renseignement de DO au bout d'une étiquette (« {anticipatur} »), que le moteur ne rend pas. */
const LABEL_COMMENT = /<<\{[^{}]*\}>>/gu;

/**
 * Heure de l'oracle, telle que DO l'affiche, sans mise en page. Les étiquettes du gabarit sont ôtées : elles se comparent
 * à part (clé `script`). Dans une heure que l'office écrit en entier, elles sont ses propres titres (Petit Office) : elles
 * restent, comme dans `displayHour`.
 * @param hour Heure de l'oracle.
 */
export function displayOracleHour({
  sections,
  isSpecial,
}: Pick<OracleHour, 'sections' | 'isSpecial'>): string {
  const displays = sections.map(({ label, display }) =>
    isSpecial || label === '' ? (display ?? '') : (display ?? '').replace(/^.*\n?/u, ''),
  );
  return removeLayout(displays.join('\n').replace(LABEL_COMMENT, ''));
}

/**
 * Heure composée, telle que DO l'affiche, sans mise en page ni étiquette du gabarit. Une heure que l'office écrit en
 * entier (partie `special`) a ses propres titres : ils restent.
 * @param hour Heure composée.
 */
export function displayHour({ parts }: Pick<ComposedHour, 'parts'>): string {
  const hasOwnTitles = parts.some(({ key }) => key === 'special');
  const lines = parts.flatMap(({ key, title, blocks }) => [
    ...(hasOwnTitles && title !== null ? [title] : []),
    ...blocks.flatMap((block) => [
      ...(block.title === null ? [] : [block.title]),
      // Seules les leçons ont des versets numérotés hors d'un psaume.
      ...block.items.map(displayItem).map(key === 'nocturns' ? displayLesson : String),
    ]),
  ]);
  return removeLayout(lines.join('\n'));
}
