/** Bibles et livres de la bibliothèque : ordre, noms et parties, tels que l'app les montre. */

/** Clé d'une Bible dans les fichiers sources : v Vulgate, f Fillion, r Tours, c Crampon. */
export type BibleSourceKey = 'v' | 'f' | 'r' | 'c';

/** Une Bible, telle que dans la table `bibles` ; ses droits viennent de sa fiche. */
export type CatalogueBible = {
  readonly id: string;
  readonly sourceKey: BibleSourceKey;
  readonly name: string;
  readonly detail: string;
  readonly language: 'la' | 'fr';
  readonly psalmNumbering: 'vulgate' | 'hebrew';
  readonly credit: string;
  /** Fiche de content/sources. */
  readonly sourceId: string;
};

/** Bibles, dans l'ordre du choix. */
export const CATALOGUE_BIBLES: readonly CatalogueBible[] = [
  {
    id: 'fillion',
    sourceKey: 'f',
    name: 'Bible Fillion',
    detail: 'Français, 1922-1925. Traduite de la Vulgate.',
    language: 'fr',
    psalmNumbering: 'vulgate',
    credit: '',
    sourceId: 'bible-fillion',
  },
  {
    id: 'vulgate',
    sourceKey: 'v',
    name: 'Vulgate',
    detail: 'Latin. Vulgate clémentine.',
    language: 'la',
    psalmNumbering: 'vulgate',
    credit: '',
    sourceId: 'bible-vulgate',
  },
  {
    id: 'tours',
    sourceKey: 'r',
    name: 'Bible de Tours',
    detail: 'Français, 1866. Traduite de la Vulgate.',
    language: 'fr',
    psalmNumbering: 'vulgate',
    credit: '',
    sourceId: 'bible-tours',
  },
  {
    id: 'crampon',
    sourceKey: 'c',
    name: 'Bible Crampon',
    detail: 'Français. Traduite de l’hébreu et du grec.',
    language: 'fr',
    psalmNumbering: 'hebrew',
    // La licence demande de nommer l'œuvre et son auteur (fiche bible-crampon).
    credit: 'Néo-Crampon Libre, © 2022 Fraternité de Tibériade, CC BY-SA 4.0',
    sourceId: 'bible-crampon',
  },
];

/** Fiche des documents du chapelet. */
export const ROSARY_SOURCE_ID = 'chapelet-documents';

/** Fiche de chaque document de la table `documents`. */
export const DOCUMENT_SOURCE_IDS: Readonly<Record<string, string>> = { rosary: ROSARY_SOURCE_ID };

/** Partie de la Bible qui commence à chaque livre, dans l'ordre de la Vulgate. */
const SECTION_STARTS: Readonly<Record<string, string>> = {
  gn: 'law',
  jos: 'history',
  jb: 'wisdom',
  is: 'prophets',
  '1m': 'history',
  mt: 'gospels',
  ac: 'acts-and-letters',
  ap: 'revelation',
};

const MACCABEES: readonly string[] = ['1m', '2m'];

/** Premier livre du Nouveau Testament : les Maccabées se rangent juste avant. */
const FIRST_GOSPEL = 'mt';

/**
 * Range les livres comme la Vulgate : les Maccabées ferment l'Ancien Testament.
 * @param books Livres dans l'ordre de livres.json.
 */
export function orderLikeVulgate<Book extends { readonly id: string }>(books: readonly Book[]): Book[] {
  const maccabees = books.filter(({ id }) => MACCABEES.includes(id));
  const others = books.filter(({ id }) => !MACCABEES.includes(id));
  const firstGospel = others.findIndex(({ id }) => id === FIRST_GOSPEL);
  if (firstGospel < 0 || maccabees.length !== MACCABEES.length) {
    throw new Error('Liste des livres incomplète : saint Matthieu ou les Maccabées manquent.');
  }
  return [...others.slice(0, firstGospel), ...maccabees, ...others.slice(firstGospel)];
}

/**
 * Donne à chaque livre sa partie de la Bible.
 * @param books Livres dans l'ordre de la Vulgate.
 */
export function assignSections<Book extends { readonly id: string }>(
  books: readonly Book[],
): (Book & { section: string })[] {
  let section: string | undefined;
  return books.map((book) => {
    section = SECTION_STARTS[book.id] ?? section;
    if (section === undefined) throw new Error(`Livre « ${book.id} » sans partie de la Bible.`);
    return { ...book, section };
  });
}
