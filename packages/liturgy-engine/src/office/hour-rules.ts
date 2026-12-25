/**
 * Les cinq [Rule] d'une heure, chacune lue par `readOfficeRule` (lot L3 ; ADR 0010, sections 3.2 et 5.2).
 *
 * DO garde cinq variables, et chaque mot se cherche dans la sienne (`docs/office.md`, section 11, premier tableau) :
 *
 * | Champ | DO | Mots qui s'y lisent, en plus de ceux de l'office |
 * |---|---|---|
 * | `office` | `$rule` | tous, sauf « Special Lectio » |
 * | `commune` | `$commune{Rule}` | « Psalmi Dominica » à Laudes et à Vêpres, « Psalm5 … », « Special Lectio » |
 * | `exCommune` | `$communerule` | « Psalmi (minores) Dominica » aux petites heures, « Antiphonas horas » |
 * | `commemoration` | `$commemoratio{Rule}` | « Doxology= », « Laudes Litania » |
 * | `scripture` | `$scriptura{Rule}` | « Laudes Litania » |
 *
 * Ici, aucune des cinq n'est fondue dans une autre : fondre ferait dire à l'office ce que seul son commun dit. Le
 * 16 août, « Psalm5 Vespera=116 » n'est que dans la règle de `Commune/C5`, et DO n'y lit pas « 9 lectiones ».
 */
import type { RuleLines } from '../data/rule-lines.ts';
import { readOfficeRule } from './office-rule.ts';
import type { HourRules, HourRuleSet, OfficeRule } from './office-types.ts';

/** Une règle absente reste absente : `null` ne devient pas une règle vide. */
function readOptionalRule(rule: RuleLines | null): OfficeRule | null {
  return rule === null ? null : readOfficeRule(rule);
}

/**
 * Lit les cinq [Rule] d'une heure.
 * @param lines Lignes que donne l'office de l'heure (`HourOffice.ruleLines`).
 */
export function readHourRules(lines: HourRuleSet<RuleLines>): HourRules {
  return {
    office: readOfficeRule(lines.office),
    commune: readOptionalRule(lines.commune),
    exCommune: readOptionalRule(lines.exCommune),
    commemoration: readOptionalRule(lines.commemoration),
    scripture: readOptionalRule(lines.scripture),
  };
}
