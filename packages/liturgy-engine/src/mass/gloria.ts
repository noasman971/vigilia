// Gloria de la messe, d'après missa/propers.pl de Divinum Officium (`gloriflag`, l. 922-940) (licence
// MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Gloria in excelsis (lot P12 ; `docs/messe.md`, « Gloria »). Port de `gloriflag` : règle du formulaire
 * (« no Gloria », « Gloria »), règle du commun, messe des défunts, sanctoral, temps. Aucune décision du
 * registre. Règles : CR n. 431, 432 (à vérifier).
 */
import { matchesRule } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { MassFormulary } from './mass-formularies.ts';

/**
 * `gloriflag` : vrai si le Gloria est omis. Drapeau levé, sauf le dimanche ; puis le premier cas vrai
 * (l. 926-938). « Gloria » de la règle du formulaire : casse comprise ; celle du commun : ignorée.
 */
function isGloriaOmitted(formulary: MassFormulary): boolean {
  const { rule, communeRule, input } = formulary;
  if (
    matchesRule(rule, /no Gloria/i) ||
    (matchesRule(communeRule, /no Gloria/i) && !matchesRule(rule, /Gloria/i))
  )
    return true;
  if (matchesRule(rule, /Gloria/) || matchesRule(communeRule, /Gloria/i)) return false;
  if (formulary.isRequiem) return true;
  if (/Sancti/.test(formulary.file ?? '')) return false;
  if (/Adv|Quad/i.test(input.week)) return true;
  if (/Pasc/.test(input.week)) return false;
  return input.dayOfWeek !== 0;
}

/**
 * Vrai si le Gloria est dit à cette messe. Sans objet pour une messe « Full text », où `planMass` ne
 * l'appelle pas : la réponse n'y vaudrait rien (« omis » le Samedi saint).
 * @param formulary Formulaire de la messe.
 */
export function isGloriaSaid(formulary: MassFormulary): boolean {
  const said = !isGloriaOmitted(formulary);
  const outcome = said ? 'dit' : 'omis';
  recordStep(formulary.input.decisions.recorder, 'mass.gloria', { mass: formulary.massNumber, outcome });
  return said;
}
