/** Diocèses de la bibliothèque : leurs limites, et qui les gouverne. Une bibliothèque peut ne pas les avoir. Pur. */
import type {
  DioceseBishops,
  DioceseDocumentName,
  DioceseLimits,
  StoredBishop,
  StoredDiocese,
} from '@vigilia/content-schema';
import { foldWords } from '../churches/church-geometry.ts';
import { isRecord } from '../preferences/stored-json.ts';

type DocumentReader = { readDocument(name: string): unknown };

function readList(library: DocumentReader | null, name: DioceseDocumentName): unknown {
  const document = library?.readDocument(name) ?? null;
  return isRecord(document) && Array.isArray(document.dioceses) ? document : null;
}

/** Lourd à lire : à ne demander que pour chercher un diocèse. */
export const readDioceseLimits = (library: DocumentReader | null): DioceseLimits | null =>
  readList(library, 'dioceses/limits') as DioceseLimits | null;

const NONE: readonly StoredDiocese[] = [];

/** Diocèses et leurs évêques ; vide : cette bibliothèque ne les a pas. */
export const readDioceses = (library: DocumentReader | null): readonly StoredDiocese[] =>
  (readList(library, 'dioceses/bishops') as DioceseBishops | null)?.dioceses ?? NONE;

/** L'évêque en place ce jour-là ; `null` : siège vacant. Un évêque nommé ne gouverne qu'une fois en possession de son siège. */
export function findBishop({ bishop }: StoredDiocese, today: string): StoredBishop | null {
  if (bishop === null) return null;
  return bishop.from !== undefined && today < bishop.from ? null : bishop;
}

const ARTICLES: Readonly<Record<string, string>> = { 'du ': 'Le ', 'des ': 'Les ' };

/** « Diocèse du Havre » → « Le Havre » : le nom qu'on cherche dans une liste. */
export const shortenDioceseName = (name: string): string =>
  name.replace(/^(?:Archid|D)iocèse (d’|de |du |des )/u, (_, article: string) => ARTICLES[article] ?? '');

/** Tout ce que la liste montre d'un diocèse, et son nom entier : « Le Havre », « du Havre » et « Mgr Brunin » le trouvent. */
function gatherWords(diocese: StoredDiocese, today: string): string {
  const bishop = findBishop(diocese, today);
  const names = [diocese.name, shortenDioceseName(diocese.name), bishop === null ? '' : `Mgr ${bishop.name}`];
  return foldWords(names.join(' '));
}

/** Diocèses dont le nom ou l'évêque a les mots tapés, dans l'ordre de l'alphabet. */
export function searchDioceses(
  dioceses: readonly StoredDiocese[],
  typed: string,
  today: string,
): StoredDiocese[] {
  const words = foldWords(typed).split(' ');
  return dioceses
    .filter((diocese) => {
      const text = gatherWords(diocese, today);
      return words.every((word) => text.includes(word));
    })
    .sort((one, other) =>
      foldWords(shortenDioceseName(one.name)).localeCompare(foldWords(shortenDioceseName(other.name)), 'fr'),
    );
}
