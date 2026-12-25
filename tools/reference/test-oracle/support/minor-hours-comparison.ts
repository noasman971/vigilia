// Petites heures et Complies du moteur face à l'oracle des heures (lot L9).
//
// L'office de l'heure n'est pas calculé ici (lots L6 et L7) : il est pris dans l'état de l'oracle
// (`hours-oracle-office.ts`).
import type { EngineSettings, PsalterHour } from '@vigilia/liturgy-engine';
import { normalizeHourText } from '../../src/liturgy/hours-keys.ts';
import { removeBlankLines } from '../../src/liturgy/normalize-liturgy.ts';
import type { OracleHour, OracleHourName } from '../../src/liturgy/hours-line.ts';
import { createOracleHourContext, type OfficeBase } from '../../src/liturgy/hours-oracle-office.ts';
import {
  MINOR_HOUR_PARTS,
  readMinorHourContent,
  type MinorHourPart,
} from '../../src/liturgy/minor-hours-reading.ts';

/** Heures de ce lot, sous leur nom dans DO. */
const HOURS: Readonly<Partial<Record<OracleHourName, PsalterHour>>> = {
  Prima: 'prime',
  Tertia: 'terce',
  Sexta: 'sext',
  Nona: 'none',
  Completorium: 'compline',
};

/**
 * Résultat d'une clé, comme `liturgie:comparer` les compte. `empty` : aucun des deux côtés n'a de texte ; ce n'est pas
 * une égalité prouvée. `blank-lines` : au temps pascal, DO a une ligne vide après « R. Allelúja, allelúja. ».
 */
export type MinorHourStatus = 'empty' | 'identical' | 'blank-lines' | 'different';

/** Une clé d'une heure. */
export type MinorHourComparison = {
  readonly date: string;
  readonly hour: PsalterHour;
  readonly part: MinorHourPart;
  readonly status: MinorHourStatus;
  readonly reference: string | null;
  readonly engine: string | null;
};

/** Statut d'une clé, d'après ses deux textes normalisés. */
export function findStatus(reference: string | null, engine: string | null): MinorHourStatus {
  if (reference === null || engine === null) return reference === engine ? 'empty' : 'different';
  if (reference === engine) return 'identical';
  return removeBlankLines(reference) === removeBlankLines(engine) ? 'blank-lines' : 'different';
}

/** Clés que l'oracle peut rendre à cette heure. */
const listParts = (hour: PsalterHour): readonly MinorHourPart[] => {
  if (hour === 'prime') return ['hymn', 'psalmody'];
  return hour === 'compline' ? MINOR_HOUR_PARTS : ['hymn', 'psalmody', 'chapter', 'shortResponsory'];
};

/**
 * Compare chaque partie d'une heure. Vide pour une heure d'un autre lot.
 * @param oracle Heure de l'oracle.
 * @param base Base publique.
 * @param settings Réglages.
 */
export function compareMinorHour(
  oracle: OracleHour,
  base: OfficeBase,
  settings?: EngineSettings,
): readonly MinorHourComparison[] {
  const hour = HOURS[oracle.hour];
  if (hour === undefined) return [];
  const content = readMinorHourContent(createOracleHourContext(oracle, base, settings), hour);
  return listParts(hour).map((part) => {
    const [reference, engine] = [normalizeHourText(oracle.content[part]), normalizeHourText(content[part])];
    return { date: oracle.date, hour, part, status: findStatus(reference, engine), reference, engine };
  });
}
