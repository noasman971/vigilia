// Laudes et Vêpres du moteur face à l'oracle des heures (lot L10).
//
// L'office de l'heure n'est pas calculé ici (lots L6 et L7) : il est pris dans l'état de l'oracle
// (`hours-oracle-office.ts`). Oraison et mémoires : lot L11.
import type { EngineSettings } from '@vigilia/liturgy-engine';
import { normalizeHourText } from '../../src/liturgy/hours-keys.ts';
import type { OracleHour } from '../../src/liturgy/hours-line.ts';
import { createOracleHourContext, type OfficeBase } from '../../src/liturgy/hours-oracle-office.ts';
import {
  LAUDS_VESPERS_TEXT_PARTS,
  readLaudsVespersContent,
  type LaudsVespersTextPart,
} from '../../src/liturgy/lauds-vespers-reading.ts';
import { findStatus, type MinorHourStatus } from './minor-hours-comparison.ts';

/** Heures de ce lot, sous leur nom dans DO. */
export type LaudsVespersHour = 'Laudes' | 'Vespera';

/** Clé comparée : une clé de texte, ou les preces. */
export type LaudsVespersPart = LaudsVespersTextPart | 'preces';

/** Une clé d'une heure ; statuts : `MinorHourStatus`. */
export type LaudsVespersComparison = {
  readonly date: string;
  readonly hour: LaudsVespersHour;
  readonly part: LaudsVespersPart;
  readonly status: MinorHourStatus;
  readonly reference: string | null;
  readonly engine: string | null;
};

/**
 * Compare chaque partie de Laudes ou de Vêpres. Vide pour une autre heure.
 * @param oracle Heure de l'oracle.
 * @param base Base publique.
 * @param settings Réglages.
 */
export function compareLaudsVespers(
  oracle: OracleHour,
  base: OfficeBase,
  settings?: EngineSettings,
): readonly LaudsVespersComparison[] {
  const { hour, date } = oracle;
  if (hour !== 'Laudes' && hour !== 'Vespera') return [];
  const content = readLaudsVespersContent(createOracleHourContext(oracle, base, settings));
  const compare = (part: LaudsVespersPart, first: string | null, second: string | null) => {
    const [reference, engine] = [normalizeHourText(first), normalizeHourText(second)];
    return { date, hour, part, status: findStatus(reference, engine), reference, engine };
  };
  return [
    ...LAUDS_VESPERS_TEXT_PARTS.map((part) => compare(part, oracle.content[part], content[part])),
    compare('preces', oracle.content.preces.join('\n'), content.preces.join('\n')),
  ];
}
