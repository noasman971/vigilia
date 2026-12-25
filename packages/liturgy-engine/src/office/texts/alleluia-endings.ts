// « Allelúia » ajouté à la fin d'une antienne ou d'un verset au temps pascal, d'après Divinum Officium :
// horas/horas.pl (`postprocess_ant` l. 668-684, `postprocess_vr` l. 688-701, `alleluia_required` l. 739-743) et
// DivinumOfficium/LanguageTextTools.pm (`alleluia` l. 27-32, `ensure_single_alleluia` l. 77-95) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Alléluia du temps pascal (phase 5, lot L4 ; `docs/office.md`, section 6.1). De la semaine `Pasc0` à la semaine
 * `Pasc7`, une antienne et chaque part d'un verset finissent par « allelúja » ; s'il n'y est pas, il est
 * ajouté : la ponctuation finale devient une virgule. Le mot vient de la base (`Psalterium/Common/Prayers
 * [Alleluia]`), jamais du code : absent, rien n'est ajouté. L'office des défunts et le Petit Office n'en ont pas.
 * Un texte qui finit par la marque d'une cible absente la garde entière : une absence ne reçoit pas d'alléluia.
 */
import { endsWithMissingMark } from '../../text/kept-references.ts';
import type { OfficeText, OfficeTexts } from './office-texts.ts';
import { readFileText } from './office-texts.ts';

/** Prière qui donne le mot. */
const ALLELUIA_FILE = 'Psalterium/Common/Prayers';
const ALLELUIA_SECTION = 'Alleluia';

/** Fin « allelúja », avec ou sans ponctuation, dans les orthographes de la base (`$alleluia_regexp`). */
const ALLELUIA_ENDING = /allel[uú][ij]a\p{P}?\)?\s*$/iu;

/**
 * Vrai si l'heure demande l'alléluia (`alleluia_required`) : temps pascal, hors du Petit Office. DO excepte aussi
 * l'office votif des défunts (`C9`) ; l'office du 2 novembre n'est jamais au temps pascal.
 * @param texts Textes de l'heure.
 */
export function requiresAlleluia(texts: OfficeTexts): boolean {
  return /Pasc/i.test(texts.day.week) && texts.day.votive !== 'C12';
}

/** Mot de la base, en minuscules (« allelúja »), et sa source, ou `null`. */
function readAlleluia(texts: OfficeTexts): OfficeText | null {
  const prayer = readFileText(texts, ALLELUIA_FILE, ALLELUIA_SECTION);
  const word = /^v\. (.*?)\./.exec(prayer?.text ?? '')?.[1];
  return prayer === null || word === undefined ? null : { text: word.toLowerCase(), sources: prayer.sources };
}

/** Ajoute le mot à la fin d'un texte non vide, ni absent, qui ne l'a pas (`ensure_single_alleluia`). */
function appendAlleluia(text: string, word: string): string {
  if (text === '' || ALLELUIA_ENDING.test(text) || endsWithMissingMark(text)) return text;
  return text.replace(/\p{P}?\s*$/u, () => `, ${word}.`);
}

/** Applique une fin à un texte, et ajoute la source du mot s'il a servi. */
function completeText(
  texts: OfficeTexts,
  found: OfficeText,
  complete: (text: string, word: string) => string,
): OfficeText {
  const word = requiresAlleluia(texts) && found.text !== '' ? readAlleluia(texts) : null;
  if (word === null) return found;
  const text = complete(found.text, word.text);
  return text === found.text ? found : { text, sources: [...found.sources, ...word.sources] };
}

/**
 * Antienne finie comme l'heure la demande (`postprocess_ant`).
 * @param texts Textes de l'heure.
 * @param antiphon Antienne, sans numéro de psaume.
 */
export function completeAntiphon(texts: OfficeTexts, antiphon: OfficeText): OfficeText {
  return completeText(texts, antiphon, appendAlleluia);
}

/**
 * Verset et réponse, chacun fini par l'alléluia ; DO ne garde que les deux premières parts. Une ligne chacun :
 * DO laisse une ligne vide entre eux quand le verset avait déjà son alléluia.
 */
function completeVersicleLines(text: string, word: string): string {
  const [versicle = '', response = ''] = text.split(/(?=^\s*R\/?\.)/mu);
  return `${appendAlleluia(versicle, word).replace(/\s+$/u, '')}\n${appendAlleluia(response, word)}`;
}

/**
 * Verset et réponse finis comme l'heure les demande (`postprocess_vr`).
 * @param texts Textes de l'heure.
 * @param versicle Verset (« V. … », puis « R. … »).
 */
export function completeVersicle(texts: OfficeTexts, versicle: OfficeText): OfficeText {
  return completeText(texts, versicle, completeVersicleLines);
}
