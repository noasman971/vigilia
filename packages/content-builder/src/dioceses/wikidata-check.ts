/**
 * Ce que Wikidata (CC0) dit de chaque siège, comparé à bishops.json. Rien n'est repris d'office : un évêque nommé ne gouverne pas
 * encore, et la base peut être en retard ou en avance. La commande dit les différences ; une personne tranche.
 */
import * as z from 'zod';
import type { PoliteClient } from '../churches/polite-client.ts';
import type { BishopTable } from './bishop-table.ts';
import type { DioceseEntry } from './french-dioceses.ts';

const ENDPOINT = 'https://query.wikidata.org/sparql';

const answerSchema = z.object({
  results: z.object({
    bindings: z.array(
      z.object({
        see: z.object({ value: z.string() }),
        person: z.object({ value: z.string() }),
        personLabel: z.object({ value: z.string() }).optional(),
      }),
    ),
  }),
});

/** « Q734875 », au bout de l'adresse d'une fiche. */
const readId = (address: string): string => address.slice(address.lastIndexOf('/') + 1);

const writeQuery = (entries: readonly DioceseEntry[]): string =>
  `SELECT ?see ?person ?personLabel WHERE { VALUES ?see { ${entries.map(({ wikidata }) => `wd:${wikidata}`).join(' ')} } ` +
  '?see p:P488 ?office . ?office ps:P488 ?person . FILTER NOT EXISTS { ?office pq:P582 ?end } ' +
  'FILTER NOT EXISTS { ?office wikibase:rank wikibase:DeprecatedRank } ' +
  'SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,mul,en". } }';

/** Une phrase par siège où Wikidata ne nomme pas la même personne que la table. */
export function listDifferences(
  answer: unknown,
  table: BishopTable,
  entries: readonly DioceseEntry[],
): string[] {
  const named = new Map<string, Map<string, string>>();
  for (const { see, person, personLabel } of answerSchema.parse(answer).results.bindings) {
    const people = named.get(readId(see.value)) ?? new Map<string, string>();
    named.set(
      readId(see.value),
      people.set(readId(person.value), personLabel?.value ?? readId(person.value)),
    );
  }
  return entries.flatMap(({ id, name, wikidata }) => {
    const people = named.get(wikidata) ?? new Map<string, string>();
    const bishop = table.bishops[id];
    const known = bishop === undefined || 'nobody' in bishop ? null : bishop;
    if (known !== null && known.wikidata !== null && people.has(known.wikidata)) return [];
    const theirs = [...people.values()].join(', ') || 'personne';
    return [`${name} : ${known?.name ?? 'personne'} ici, ${theirs} dans Wikidata.`];
  });
}

export async function compareWithWikidata(
  client: PoliteClient,
  table: BishopTable,
  entries: readonly DioceseEntry[],
): Promise<string[]> {
  const body = new URLSearchParams({ query: writeQuery(entries), format: 'json' }).toString();
  return listDifferences(await client.readJson({ url: ENDPOINT, body }), table, entries);
}
