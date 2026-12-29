// Sections des propres, d'après missa/propers.pl de Divinum Officium (`getitem` l. 857-903 ;
// `introitus`, `lectio`, `graduale`, `evangelium`, `offertorium`, `secreta`, `prefatio`, `norubr`,
// `communio`, `postcommunio`, l. 1023-1147 et 1217-1242) (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Sections des propres lues par `getitem` (lot P13 ; `docs/messe.md`, « Composition des propres ») :
 * formulaire, puis commun, puis, pour un formulaire du temporal, dimanche de la semaine
 * (`Tempora/<semaine>-0`, `Epi1-0a`, `Pent01-0a`). `getproprium` et `getfromcommune` ne sont pas portés
 * (ils ne servent pas aux propres de la messe).
 *
 * Transformations de `getitem` : « (Allelúja…) » gardé sans parenthèses au temps pascal, ôté sinon ;
 * « (texte) » simple devient la marque `<<texte>>` (petits caractères, `setfont`), « (( » et « )) »
 * deviennent « ( » et « ) ». Rien d'autre n'est changé.
 */
import {
  hasOfficeSection,
  openOfficeFile,
  readOfficeSection,
  readSection,
  type OfficeFile,
} from '../text/text-resolution.ts';
import { describeMissingTarget } from '../text/kept-references.ts';
import { isPaschalWeek, type MassTexts } from './mass-texts.ts';
import { PREFATIONES_FILE } from './preface.ts';

/**
 * Ligne vide qui suit une section dans son fichier : `setupstring` la garde (forme de DO). La base ne
 * la garde pas : **supposé** présente (toute section suivie d'une autre ; la dernière d'un fichier n'en a
 * pas toujours).
 * @param text Section terminée par « \n ».
 */
export function appendSectionBlankLine(text: string): string {
  return `${text}\n`;
}

/** Section d'un hachage de DO, avec sa ligne vide de fin ; `null` si elle n'existe pas ce jour-là. */
function readItem(texts: MassTexts, office: OfficeFile | null, section: string): string | null {
  if (office === null) return null;
  const text = readOfficeSection(texts.reader, office, section);
  return text === null ? null : appendSectionBlankLine(text);
}

/**
 * Section du formulaire ou du commun ; pour le graduel, celle du temps pascal (`GradualeP`) ou le trait
 * (`Tractus`), s'ils existent dans ce hachage. DO lit d'abord `Graduale`, puis le remplace : ici, la
 * section est choisie avant d'être lue, car toute lecture est notée aux sources.
 */
function readGradualeItem(texts: MassTexts, office: OfficeFile | null, type: string): string | null {
  if (type === 'Graduale' && office !== null) {
    if (isPaschalWeek(texts) && hasOfficeSection(texts.reader, office, 'GradualeP'))
      return readItem(texts, office, 'GradualeP');
    if (/Quad/i.test(texts.week) && hasOfficeSection(texts.reader, office, 'Tractus'))
      return readItem(texts, office, 'Tractus');
  }
  return readItem(texts, office, type);
}

/** Dimanche de la semaine pour un formulaire du temporal (`getitem`, l. 873-881). */
function readSundayItem(texts: MassTexts, type: string): string | null {
  let name = `${texts.week}-0`;
  if (/(Epi1|Nat)/i.test(name)) name = 'Epi1-0a';
  if (/Pent01/i.test(name)) name = 'Pent01-0a';
  const office = openOfficeFile(texts.reader, `Tempora/${name}`);
  if (type === 'Graduale' && texts.dayOfWeek > 0 && hasOfficeSection(texts.reader, office, 'GradualeF'))
    return readItem(texts, office, 'GradualeF');
  return readItem(texts, office, type);
}

/**
 * Transformations de `getitem` (l. 883-901).
 * @param text Section lue.
 * @param isPaschal Temps pascal (`$dayname[0] =~ /Pasc/i`).
 */
export function transformItem(text: string, isPaschal: boolean): string {
  let result = isPaschal
    ? text.replace(/\((Al+[eé].*?)\)/giu, (_match, inner: string) => inner)
    : text.replace(/\(Al+[eé].*?\)/giu, '');
  if (/^\s*$/u.test(result)) return result;
  result = result.replace(/(?<!\()\(([^()]*?)\)(?!\))/gu, (_match, inner: string) => `<<${inner}>>`);
  return result.replace(/\(\(/gu, '(').replace(/\)\)/gu, ')');
}

/**
 * `getitem` : section du formulaire, du commun, ou du dimanche de la semaine (formulaire du temporal).
 * Absente : marque `⟦manquant …⟧` (DO : « … missing! »).
 * @param texts Composition.
 * @param type Section (`Introitus`, `Graduale`…).
 */
export function readProperItem(texts: MassTexts, type: string): string {
  let text = readGradualeItem(texts, texts.winner, type);
  text ??= readGradualeItem(texts, texts.commune, type);
  if (text === null && /Tempora/i.test(texts.winnerFile ?? '')) text = readSundayItem(texts, type);
  text ??= `${describeMissingTarget({ file: texts.winnerFile ?? '', section: type })}\n`;
  return transformItem(text, isPaschalWeek(texts));
}

/**
 * Graduel, et séquence (`graduale`, l. 1038-1056) : celle du formulaire (par `getitem`), sinon celle du
 * commun si la règle du commun dit `Sequentia`.
 * @param texts Composition.
 */
export function composeGraduale(texts: MassTexts): string {
  const graduale = readProperItem(texts, 'Graduale');
  if (texts.winner !== null && hasOfficeSection(texts.reader, texts.winner, 'Sequentia'))
    return `${graduale}_\n!!Sequentia\n${readProperItem(texts, 'Sequentia')}`;
  if (!/Sequentia/i.test(texts.communeRule) || texts.commune === null) return graduale;
  const sequence = readItem(texts, texts.commune, 'Sequentia');
  return sequence === null ? graduale : `${graduale}_\n!!Sequentia\n${sequence}`;
}

/**
 * Leçon (`lectio`, l. 1033-1036) : `getitem`, puis `$Deo gratias`.
 * @param texts Composition.
 */
export function composeLectio(texts: MassTexts): string {
  return `${readProperItem(texts, 'Lectio')}$Deo gratias\n`;
}

/**
 * Évangile (`evangelium`, l. 1058-1075) : « ¶ » ôté, « v. » en tête, `$Gloria tibi` après la
 * première ligne et `$Laus tibi` à la fin, sauf la Passion (règle `Passio`) ; Mandatum le Jeudi saint
 * (`appendMandatum`, `holy-week.ts`).
 * @param texts Composition.
 * @param appendMandatum Ajout du Mandatum (règle `Maundi`).
 */
export function composeEvangelium(texts: MassTexts, appendMandatum: (text: string) => string): string {
  let text = readProperItem(texts, 'Evangelium').replace(/\s*¶/u, '');
  const isPassion = /^\s*Passio\s*$/mu.test(texts.rule);
  if (!/^\s*$/u.test(text)) {
    text = `v. ${text}`;
    if (!isPassion) text = text.replace('\n', () => '\n$Gloria tibi\n');
    if (!isPassion) text += '$Laus tibi\n';
  }
  return appendMandatum(text);
}

/** `norubr` sans rubriques affichées (`$rubrics` = 0) : lignes « ! » ôtées, « !! » gardées. */
function removePrefaceRubrics(text: string): string {
  let result = text.replace(/!!/gu, '``');
  result = result.replace(/\n!.*?\n/gu, '\n').replace(/\n!.*?\n/gu, '\n');
  return result.replace(/``/gu, '!!');
}

/**
 * Texte de la préface (`prefatio`, l. 1088-1135) : section du nom choisi par le plan (lot P12), dont
 * le passage `*…*` est remplacé par le texte de `Prefatio=nom=texte;` de la règle (ou de la mémoire
 * qui donne la préface), sinon gardé sans astérisques ; rubriques simples ôtées (`norubr`), sauf si la
 * composition les garde (`showsRubrics`).
 * @param texts Composition.
 * @param name Nom de la préface (plan de la messe), ou `null` : texte vide, comme DO.
 * @param addedRule Ligne `Prefatio=` prise d'une mémoire et ajoutée à la règle, ou `null`.
 */
export function composePrefatio(texts: MassTexts, name: string | null, addedRule: string | null): string {
  if (name === null) return '';
  const text = readSection(texts.reader, PREFATIONES_FILE, name);
  if (text === null) return '';
  const rule = addedRule === null ? texts.rule : `${texts.rule}\n${addedRule}`;
  const proper = /prefatio=(.*?)=(.*?);/iu.exec(rule);
  const filled = proper === null ? text.replace(/\*/gu, '') : text.replace(/\*.*?\*/u, () => proper[2]!);
  const complete = appendSectionBlankLine(filled);
  return texts.showsRubrics ? complete : removePrefaceRubrics(complete);
}

/**
 * Introït, offertoire, communion (`getitem`).
 * @param texts Composition.
 * @param type `Introitus`, `Offertorium` ou `Communio`.
 */
export function composeSimpleItem(texts: MassTexts, type: 'Introitus' | 'Offertorium' | 'Communio'): string {
  return readProperItem(texts, type);
}
