/**
 * Ce qui manque à une heure composée (ADR 0010, lot L17). Une partie que le moteur ne sait pas encore composer
 * (`HourPart.isAssembled`), des mémoires qu'il n'a pas calculées (`HourOffice.commemorations` nul) et un texte que la
 * base n'a pas (`HourAbsence`) rendent l'heure incomplète : `hour` le dit en tête et à sa place, `--json` par
 * `isComplete`. Tout se lit dans l'heure rendue : aucune liste d'heures n'est écrite ici.
 */
import type { ComposedHour, HourAbsence, HourPart } from '@vigilia/liturgy-engine';

/** Ce qui manque à une heure. */
export type HourCompleteness = {
  /**
   * Vrai : au moins une partie, toutes composées, mémoires calculées, et aucun texte absent. Une omission voulue n'est
   * pas un manque.
   */
  readonly isComplete: boolean;
  /** Parties que le moteur ne compose pas encore, ou pas en entier, dans l'ordre de l'heure. */
  readonly unassembledParts: readonly Pick<HourPart, 'key' | 'title'>[];
  /** Faux : le moteur n'a pas encore calculé les mémoires de l'heure ; s'il y en a, aucune n'est dite. */
  readonly areCommemorationsComputed: boolean;
  /** Textes que l'heure attend et que la base n'a pas, dans l'ordre de l'heure. */
  readonly absentTexts: readonly Pick<HourAbsence, 'file' | 'section'>[];
};

/** Textes absents d'une partie. */
const listAbsentTexts = ({ blocks }: HourPart) =>
  blocks.flatMap(({ items }) =>
    items.flatMap((item) => (item.kind === 'absence' ? [{ file: item.file, section: item.section }] : [])),
  );

/**
 * Relève ce qui manque à une heure.
 * @param hour Heure composée (`computeHour`).
 */
export function assessHourCompleteness({
  office,
  parts,
}: Pick<ComposedHour, 'office' | 'parts'>): HourCompleteness {
  const unassembledParts = parts
    .filter(({ isAssembled }) => !isAssembled)
    .map(({ key, title }) => ({ key, title }));
  const absentTexts = parts.flatMap(listAbsentTexts);
  const areCommemorationsComputed = office.kind === 'little-office' || office.commemorations !== null;
  const hasEveryPart = parts.length > 0 && unassembledParts.length === 0;
  const isComplete = hasEveryPart && areCommemorationsComputed && absentTexts.length === 0;
  return { isComplete, unassembledParts, areCommemorationsComputed, absentTexts };
}
