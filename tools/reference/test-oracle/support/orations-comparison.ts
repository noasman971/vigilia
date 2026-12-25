// Oraison, mémoires, conclusion et litanies du moteur face à l'oracle des heures (lot L11). L'office de l'heure et la liste
// de ses mémoires sont ceux que le moteur choisit (lots L6 et L7) : de l'oracle, seules la date et l'heure sont lues.
import { normalizeHourText } from '../../src/liturgy/hours-keys.ts';
import type { OracleHour, OracleHourName } from '../../src/liturgy/hours-line.ts';
import { removeBlankLines } from '../../src/liturgy/normalize-liturgy.ts';
import { readOrationContent } from '../../src/liturgy/orations-reading.ts';
import type { HourOpener } from '../../src/liturgy/whole-hours.ts';

/** `empty` : aucun des deux côtés n'a de texte ; ce n'est pas une égalité prouvée. */
export type OrationStatus = 'empty' | 'identical' | 'blank-lines' | 'different';

/** Un texte d'une heure ; une mémoire par unité. */
export type OrationComparison = {
  readonly date: string;
  readonly hour: OracleHourName;
  readonly part: 'collect' | 'memory' | 'conclusion' | 'litany';
  readonly status: OrationStatus;
  readonly reference: string | null;
  readonly engine: string | null;
};

function findStatus(reference: string | null, engine: string | null): OrationStatus {
  if (reference === null || engine === null) return reference === engine ? 'empty' : 'different';
  if (reference === engine) return 'identical';
  return removeBlankLines(reference) === removeBlankLines(engine) ? 'blank-lines' : 'different';
}

/**
 * Compare chaque texte d'une heure. Une mémoire que l'un des deux côtés n'a pas est une différence.
 * @param oracle Heure de l'oracle.
 * @param open Contexte de l'heure (`createHourOpener`).
 */
export function compareOrations(oracle: OracleHour, open: HourOpener): readonly OrationComparison[] {
  const { date, hour, isSpecial, content } = oracle;
  const engine = readOrationContent(open(oracle), { isSpecial, hasPreces: content.preces.length > 0 });
  const compare = (part: OrationComparison['part'], one: string | null, other: string | null) => {
    const [reference, written] = [normalizeHourText(one), normalizeHourText(other)];
    return { date, hour, part, status: findStatus(reference, written), reference, engine: written };
  };
  const said = (oracle.commemorations ?? []).map(({ text }) => text);
  const written = engine.commemorationTexts ?? [];
  const count = Math.max(said.length, written.length);
  const memories = Array.from({ length: count }, (_, index) =>
    compare('memory', said[index] ?? null, written[index] ?? null),
  );
  return [
    compare('collect', content.collect, engine.collect),
    ...memories,
    compare('conclusion', content.commonConclusion, engine.commonConclusion),
    compare('litany', content.litany, engine.litany),
  ];
}
