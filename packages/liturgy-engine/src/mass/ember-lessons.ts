// Leçons des Quatre-Temps, d'après missa/propers.pl de Divinum Officium (`LectionesTemporum`,
// l. 943-975 ; `translate_label` l. 145-154 ; `DominusVobiscum` l. 1229-1235 ; `Flectamus`
// l. 1222-1225) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Leçons des Quatre-Temps (lot P13 ; `docs/messe.md`, « Composition des propres ») : la règle du
 * formulaire dit `LectioL<n>` (première occurrence) ; après l'oraison du jour, pour i de 1 à n :
 * titre `!!Lectio` et `LectioL<i>`, titre `!!Graduale` (« Alleluia » du IIe au Ve dimanche après
 * Pâques) et `GradualeL<i>` s'il existe, titre `!!Oratio`, `Dominus vobiscum` avant la dernière,
 * `$Oremus`, `Flectamus` avant les autres (hors du temps pascal), `OratioL<i>`. Puis « (texte) »
 * devient `<<texte>>` (même sur plusieurs lignes) et « # » devient « !! », comme DO.
 */
import { readOfficeSection } from '../text/text-resolution.ts';
import { isPaschalWeek, readPrayer, type MassTexts } from './mass-texts.ts';
import { appendSectionBlankLine } from './proper-items.ts';

/** Nombre de leçons de la règle (`LectioL<n>`), ou 0. */
export function countEmberLessons(rule: string): number {
  const match = /LectioL([0-9])/iu.exec(rule);
  return match === null ? 0 : Number(match[1]);
}

/** Section `<nom><i>` du formulaire, avec sa ligne vide de fin, ou `null`. */
function readNumbered(texts: MassTexts, name: string, index: number): string | null {
  if (texts.winner === null) return null;
  const text = readOfficeSection(texts.reader, texts.winner, `${name}${index}`);
  return text === null ? null : appendSectionBlankLine(text);
}

/** Titre du graduel (`translate_label('Graduale')`) : « Alleluia » du IIe au Ve dimanche après Pâques. */
function describeGradualeLabel(texts: MassTexts): string {
  const isAlleluia = /Pasc[1-5]/i.test(texts.week) && !/Defunct|C9/i.test(texts.winnerFile ?? '');
  return isAlleluia ? 'Alleluia' : 'Graduale';
}

/** Une leçon, son graduel et son oraison (l. 953-966). */
function composeLesson(texts: MassTexts, index: number, count: number): string {
  let text = `\n_\n#Lectio\n${readNumbered(texts, 'LectioL', index) ?? ''}\n_\n`;
  const graduale = readNumbered(texts, 'GradualeL', index);
  if (graduale !== null) text += `\n#${describeGradualeLabel(texts)}\n${graduale}\n_\n`;
  text += '#Oratio\n';
  if (index === count) text += readPrayer(texts, 'Dominus vobiscum');
  text += '$Oremus\n';
  if (index < count && !isPaschalWeek(texts)) text += readPrayer(texts, 'Flectamus');
  return `${text}${readNumbered(texts, 'OratioL', index) ?? ''}\n_\n_\n`;
}

/**
 * Leçons des Quatre-Temps, à placer après l'oraison du jour ; chaîne vide si la règle n'en a pas.
 * @param texts Composition.
 */
export function composeEmberLessons(texts: MassTexts): string {
  const count = countEmberLessons(texts.rule);
  let text = '';
  for (let index = 1; index <= count; index++) text += composeLesson(texts, index, count);
  if (!/^\s*$/u.test(text)) text = text.replace(/\((.*?)\)/gsu, (_match, inner: string) => `<<${inner}>>`);
  return text.replace(/#/gu, '!!');
}
