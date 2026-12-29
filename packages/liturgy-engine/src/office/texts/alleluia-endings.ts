// « Allelúia » ajouté à la fin d'une antienne ou d'un verset au temps pascal, d'après Divinum Officium :
// horas/horas.pl (`postprocess_ant` l. 668-684, `postprocess_vr` l. 688-701, `alleluia_required` l. 739-743)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Alléluia du temps pascal (phase 5, lot L4 ; `docs/office.md`, section 6.1). De la semaine `Pasc0` à la semaine
 * `Pasc7`, une antienne et chaque part d'un verset finissent par « allelúja » (CR n. 195 et 206, à vérifier) ; s'il n'y
 * est pas, il est ajouté : la ponctuation finale devient une virgule. Le mot vient de la base (`Psalterium/Common/Prayers
 * [Alleluia]`), jamais du code : absent, rien n'est ajouté. L'office des défunts et le Petit Office n'en ont pas.
 * Un texte qui finit par la marque d'une cible absente la garde entière : une absence ne reçoit pas d'alléluia.
 *
 * Seul ajout d'alléluia à une antienne ou à un verset (réuni au lot L8) : le texte change dans `prayers/alleluia.ts`,
 * la source du mot s'ajoute à celles du texte, et la règle est notée. Un texte inchangé ne note rien.
 */
import type { TextReader } from '../../text/text-resolution.ts';
import { addAlleluiaToVersicle, ensureSingleAlleluia } from '../prayers/alleluia.ts';
import { notePsalmodyRule, type PsalmodyRuleId } from '../prayers/prayer-rules.ts';
import { readAlleluiaWord } from '../prayers/prayer-texts.ts';
import { isLittleOffice } from './office-day.ts';
import type { OfficeText, OfficeTexts } from './office-texts.ts';

/** Fin d'un texte, et la règle qui la demande. */
type AlleluiaEnding = {
  readonly complete: (text: string, word: string) => string;
  readonly ruleId: PsalmodyRuleId;
};

const ENDINGS: Readonly<Record<'antiphon' | 'versicle', AlleluiaEnding>> = {
  antiphon: { complete: ensureSingleAlleluia, ruleId: 'psalmody.paschal-antiphon-alleluia' },
  versicle: { complete: addAlleluiaToVersicle, ruleId: 'psalmody.paschal-verse-alleluia' },
};

/**
 * Vrai si l'heure demande l'alléluia (`alleluia_required`) : temps pascal, hors du Petit Office. DO excepte aussi
 * l'office votif des défunts (`C9`) ; l'office du 2 novembre n'est jamais au temps pascal.
 * @param texts Textes de l'heure.
 */
export function requiresAlleluia(texts: OfficeTexts): boolean {
  return /Pasc/i.test(texts.day.week) && !isLittleOffice(texts.day);
}

/**
 * Texte fini par l'alléluia, s'il en manque un ; la source du mot est ajoutée, la règle notée.
 * @param reader Lecteur de l'heure.
 * @param isRequired Vrai si l'heure le demande.
 * @param found Texte trouvé.
 * @param kind Antienne, ou verset avec sa réponse.
 */
export function addPaschalAlleluia(
  reader: TextReader,
  isRequired: boolean,
  found: OfficeText,
  kind: keyof typeof ENDINGS,
): OfficeText {
  const word = isRequired && found.text !== '' ? readAlleluiaWord(reader) : null;
  if (word === null) return found;
  const { complete, ruleId } = ENDINGS[kind];
  const text = complete(found.text, word.text);
  if (text === found.text) return found;
  notePsalmodyRule(reader.decisions.recorder, ruleId);
  return { text, sources: [...found.sources, ...word.sources] };
}

/**
 * Antienne finie comme l'heure la demande (`postprocess_ant`).
 * @param texts Textes de l'heure.
 * @param antiphon Antienne, sans numéro de psaume.
 */
export function completeAntiphon(texts: OfficeTexts, antiphon: OfficeText): OfficeText {
  return addPaschalAlleluia(texts.reader, requiresAlleluia(texts), antiphon, 'antiphon');
}

/**
 * Verset et réponse finis comme l'heure les demande (`postprocess_vr`). Pas pour un verset que l'ordinaire donne sans
 * « Allelúja » : l'appelant ne le passe pas ici.
 * @param texts Textes de l'heure.
 * @param versicle Verset (« V. … », puis « R. … »).
 */
export function completeVersicle(texts: OfficeTexts, versicle: OfficeText): OfficeText {
  return addPaschalAlleluia(texts.reader, requiresAlleluia(texts), versicle, 'versicle');
}
