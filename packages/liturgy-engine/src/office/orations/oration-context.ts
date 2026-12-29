/** Ce que partagent l'oraison et les mémoires (phase 5, lot L11 ; `docs/office.md`, section 8). */
import type { FileId } from '@vigilia/content-schema';
import type { ExplanationParameters } from '../../explanation/explanation-step.ts';
import { noteRuleOnce } from '../../explanation/note-rule-once.ts';
import type { OFFICE_ORATION_RULES } from '../../explanation/rule-catalogue-office-orations.ts';
import type { OfficeFile } from '../../text/text-resolution.ts';
import type { HourContext, OfficeSide } from '../office-types.ts';
import { insertOfficeName } from '../texts/office-name.ts';
import { readFileText, readOfficeText, type OfficeText, type OfficeTexts } from '../texts/office-texts.ts';

/** Mots courts de l'office : « Orémus », « Commemorátio ». */
const OFFICE_WORDS_FILE: FileId = 'Psalterium/Common/Translate';

/** Règle de l'oraison et des mémoires. */
export type OrationRuleId = keyof typeof OFFICE_ORATION_RULES;

/**
 * Note une règle, une fois par heure pour les mêmes paramètres.
 * @param texts Textes de l'heure : ils portent son carnet.
 * @param ruleId Règle.
 * @param parameters Paramètres de sa phrase.
 */
export function noteOrationRule(
  { reader }: OfficeTexts,
  ruleId: OrationRuleId,
  parameters: ExplanationParameters = {},
): void {
  noteRuleOnce(reader.decisions.recorder, ruleId, parameters);
}

/**
 * Côté dont se lit l'oraison (`$ind`, `or` l. 32) : celui de l'office à Vêpres, 2 à toute autre heure, Complies comprise.
 * @param context Contexte de l'heure.
 */
export function getCollectSide({ office }: HourContext): OfficeSide {
  return office.hour === 'vespers' ? office.side : 2;
}

/**
 * Vrai à Laudes et à Vêpres (`$horamajor`) : seules heures des mémoires et de l'apôtre joint.
 * @param context Contexte de l'heure.
 */
export function isMajorHour({ office }: HourContext): boolean {
  return office.hour === 'lauds' || office.hour === 'vespers';
}

/**
 * Mot de `Translate`, sans saut de ligne final, ou `null` si la base ne l'a pas.
 * @param texts Textes de l'heure.
 * @param word Mot latin de DO, nom de la section (« Oremus »).
 */
export function readOfficeWord(
  texts: OfficeTexts,
  word: string,
): { readonly found: OfficeText | null; readonly file: FileId } {
  const found = readFileText(texts, OFFICE_WORDS_FILE, word);
  return {
    found: found === null ? null : { ...found, text: found.text.trimEnd() },
    file: OFFICE_WORDS_FILE,
  };
}

/**
 * Oraison où « N. » devient le nom du saint, si le fichier de l'office a une section [Name] ; sinon « N. » reste, comme
 * chez DO (`or` l. 126-140, 728 et 747) : le nom d'un autre office n'y entre pas.
 * @param texts Textes de l'heure.
 * @param collect Oraison lue.
 * @param office Fichier de l'office dont c'est l'oraison.
 */
export function insertOwnName(texts: OfficeTexts, collect: OfficeText, office: OfficeFile): OfficeText {
  const name = readOwnName(texts, office);
  return name === null ? collect : insertOfficeName(texts, collect, name);
}

/**
 * Section [Name] d'un office, ou `null` si elle est absente ou vide.
 * @param texts Textes de l'heure.
 * @param office Fichier de l'office.
 */
export function readOwnName(texts: OfficeTexts, office: OfficeFile): OfficeText | null {
  const name = readOfficeText(texts, office, 'Name');
  return name === null || name.text === '' ? null : name;
}

/**
 * « v. » en tête, qui fait la grande initiale (`or` l. 244 et 760) ; pas devant un appel, un titre ou une rubrique.
 * @param text Oraison.
 */
export function markInitial(text: string): string {
  return /^[$&#/!{]/.test(text) ? text : text.replace(/^(?:v. )?/, 'v. ');
}
