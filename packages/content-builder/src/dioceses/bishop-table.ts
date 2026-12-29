/**
 * Évêques de chaque diocèse, tenus à la main dans bishops.json : une nomination n'est pas une prise de possession, et aucune base
 * ouverte ne dit sûrement laquelle des deux elle note. Prénoms latins : l'accusatif vient des Acta Apostolicae Sedis, numéro et page ;
 * l'ablatif, que le canon demande, attend une relecture. Pur.
 */
import type { DioceseBishops, StoredBishop } from '@vigilia/content-schema';
import * as z from 'zod';
import type { DioceseEntry } from './french-dioceses.ts';

const nameSchema = z.string().regex(/^\S.*\S$/u);
const dateSchema = z.iso.date();

const latinNameSchema = z.strictObject({
  ablative: nameSchema,
  /** Où cet ablatif, ou un autre du même mot, se lit dans un livre ; vide : tiré de la déclinaison seule. */
  attested: z.string(),
  /** Qui l'a relu, et quel jour ; `null` : personne, et l'app garde « N. ». */
  review: z.strictObject({ by: nameSchema, on: dateSchema }).nullable(),
});

const bishopSchema = z.strictObject({
  name: nameSchema,
  french: nameSchema,
  /** Fiche de Wikidata, pour la comparaison ; `null` : pas de fiche trouvée. */
  wikidata: z
    .string()
    .regex(/^Q\d+$/u)
    .nullable(),
  /** Prénom tel que les Acta l'impriment ; `null` : ce numéro n'a pas encore paru. */
  latin: z
    .strictObject({ accusative: nameSchema, source: z.string().regex(/^AAS \d+ \(\d{4}\), p\. \d+$/u) })
    .nullable(),
  /** Prise de possession à venir au jour du relevé. */
  from: dateSchema.optional(),
});

/** Personne à nommer : siège vacant, ou cas que le propriétaire doit trancher. La raison reste ici. */
const nobodySchema = z.strictObject({ nobody: nameSchema });

const tableSchema = z.strictObject({
  /** Jour où chaque siège a été contrôlé. */
  checkedOn: dateSchema,
  latinNames: z.record(z.string(), latinNameSchema),
  bishops: z.record(z.string(), z.union([bishopSchema, nobodySchema])),
});

export type BishopTable = z.infer<typeof tableSchema>;
export type LatinName = z.infer<typeof latinNameSchema>;

/** @throws Si un champ manque, si un diocèse n'a pas sa ligne, ou si un prénom latin n'a pas la sienne. */
export function readBishopTable(value: unknown, entries: readonly DioceseEntry[]): BishopTable {
  const table = tableSchema.parse(value);
  const known = new Set(entries.map(({ id }) => id));
  for (const id of known) {
    if (!Object.hasOwn(table.bishops, id)) throw new Error(`Évêques : il manque le diocèse « ${id} ».`);
  }
  for (const [id, bishop] of Object.entries(table.bishops)) {
    if (!known.has(id)) throw new Error(`Évêques : « ${id} » n'est pas un diocèse connu.`);
    if ('nobody' in bishop || bishop.latin === null) continue;
    for (const word of bishop.latin.accusative.split(' ')) {
      if (!Object.hasOwn(table.latinNames, word))
        throw new Error(`Évêques : « ${word} » (${id}) sans ablatif.`);
    }
  }
  return table;
}

/** Les deux formes d'un prénom, simple ou composé, si chaque mot a été relu. */
function readReviewedName({ latinNames }: BishopTable, accusative: string): StoredBishop['latin'] {
  const words = accusative.split(' ').map((word) => latinNames[word]);
  if (words.some((word) => word === undefined || word.review === null)) return null;
  return { accusative, ablative: words.map((word) => word?.ablative).join(' ') };
}

function writeBishop(table: BishopTable, id: string): StoredBishop | null {
  const bishop = table.bishops[id];
  if (bishop === undefined || 'nobody' in bishop) return null;
  const { name, french, latin, from } = bishop;
  return {
    ...{ name, french },
    latin: latin === null ? null : readReviewedName(table, latin.accusative),
    ...(from === undefined ? {} : { from }),
  };
}

/** Le document de l'app : rien d'un prénom latin que personne n'a relu. */
export const writeBishops = (table: BishopTable, entries: readonly DioceseEntry[]): DioceseBishops => ({
  date: table.checkedOn,
  dioceses: entries.map(({ id, name }) => ({ id, name, bishop: writeBishop(table, id) })),
});
