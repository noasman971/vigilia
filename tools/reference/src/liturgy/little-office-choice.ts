/**
 * Petit Office que choisit le moteur, face à l'état de l'oracle (phase 5, lot L16) : formulaire, rang, côté, commun, semaine,
 * férie, schéma de Laudes et [Rule]. Les textes se comparent à part (`whole-hours.ts`).
 *
 * L'office en concurrence et la mémoire que l'oracle nomme ne sont que l'Écriture courante, que Divinum Officium (DO) y range
 * (`horascommon.pl` l. 1896-1897) : le Petit Office n'en a pas, rien ne s'en compare.
 */
import type { LittleOffice, OfficeHour } from '@vigilia/liturgy-engine';
import type { OracleHour } from './hours-line.ts';
import { normalizeFileName } from './normalize-liturgy.ts';

/** Une valeur de l'office, des deux côtés. */
export type OfficeValueComparison = {
  readonly name: string;
  readonly reference: string;
  readonly engine: string;
};

/**
 * Lignes d'une [Rule]. DO rend le *Te Deum* à toute heure (`hc` l. 1922), le moteur à Matines, où il se dit : ailleurs, sa
 * ligne ne dit donc rien du choix.
 */
function describeRule(lines: readonly string[], hour: OfficeHour): string {
  const written = lines.map((line) => line.trim()).filter((line) => line !== '');
  const settled =
    hour === 'matins' ? written : written.map((line) => line.replace(/\b(?:no|Feria) (?=Te Deum)/u, ''));
  return settled.join('\n');
}

/**
 * Compare le Petit Office d'une heure.
 * @param state État de l'oracle.
 * @param office Petit Office du moteur.
 * @returns Chaque valeur comparée, égale ou non.
 */
export function compareLittleOffice(
  state: OracleHour['state'],
  office: LittleOffice,
): readonly OfficeValueComparison[] {
  const { hour, commune, ruleLines } = office;
  const engineCommune = commune === null ? '' : `${commune.type} Commune/${commune.name}`;
  const referenceCommune = `${state.communeType ?? ''} ${normalizeFileName(state.commune ?? '')}`.trim();
  const values: readonly (readonly [name: string, reference: unknown, engine: unknown])[] = [
    ['formulaire', normalizeFileName(state.winner), office.file],
    ['rang', Number(state.rank), office.rank],
    ['côté', state.side, office.side],
    ['commun', referenceCommune, engineCommune],
    ['semaine', state.week, office.week],
    ['férie', state.dayOfWeek, office.dayOfWeek],
    ['schéma de Laudes', state.laudesScheme, office.laudsScheme],
    ['règle', describeRule(state.rule, hour), describeRule(ruleLines.office.text.split('\n'), hour)],
  ];
  return values.map(([name, reference, engine]) => ({
    name,
    reference: String(reference),
    engine: String(engine),
  }));
}
