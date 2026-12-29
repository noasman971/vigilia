/** Bibles que le propriétaire a données, telles que l'app les montre, et la fiche de ses documents du chapelet. */
import type { FileBible } from './library-files.ts';

/** Clé d'une Bible dans les fichiers de content/private/bibles : v Vulgate, f Fillion, r Tours, c Néo-Crampon. */
export type BibleSourceKey = 'v' | 'f' | 'r' | 'c';

/** Une Bible, telle que dans la table `bibles` ; ses droits viennent de sa fiche. */
export type CatalogueBible = FileBible & {
  readonly sourceKey: BibleSourceKey;
  /** Fiche de content/sources. */
  readonly sourceId: string;
};

/** Les rangs laissent leur place à la Crampon de 1894 et à Glaire : 4 et 5 (leurs fichiers `bible.json`). */
export const CATALOGUE_BIBLES: readonly CatalogueBible[] = [
  {
    id: 'fillion',
    position: 1,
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
    position: 2,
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
    position: 3,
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
    position: 6,
    sourceKey: 'c',
    // « Bible Crampon » est celle de 1894.
    name: 'Néo-Crampon',
    detail: 'Français, 2022. Traduite de l’hébreu et du grec.',
    language: 'fr',
    psalmNumbering: 'hebrew',
    // La licence demande de nommer l'œuvre et son auteur (fiche bible-crampon).
    credit: 'Néo-Crampon Libre, © 2022 Fraternité de Tibériade, CC BY-SA 4.0',
    sourceId: 'bible-crampon',
  },
];

/** Fiche des documents du chapelet. */
export const ROSARY_SOURCE_ID = 'chapelet-documents';
