/** Document « sources » de la bibliothèque : d'où vient chaque texte. L'app l'affiche, `verifier-droits` le contrôle. */
import type { TextSource } from '@vigilia/content-schema';
import * as z from 'zod';

export const SOURCES_DOCUMENT = 'sources';

const storedSourceSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  authors: z.array(z.string()),
  edition: z.string(),
  url: z.string(),
  license: z.string(),
  rightsStatus: z.string(),
  /** Ce qui reste à prouver ou à faire relire, si la fiche le dit. */
  toProve: z.string().optional(),
  /** Documents qu'elle donne, sous le nom que rend `claimDocument`. */
  documents: z.array(z.string()),
});

export const storedSourcesSchema = z.array(storedSourceSchema);

export type StoredSource = z.infer<typeof storedSourceSchema>;

/** Un livre, un livre d'un commentaire, toute la carte et toutes les introductions se comptent pour un document. */
export const claimDocument = (name: string): string =>
  /^(?:book\/[^/]+|commentary\/[^/]+\/[^/]+|map|introduction)(?=\/|$)/u.exec(name)?.[0] ?? name;

/** Ce que la bibliothèque garde d'une fiche. */
export const describeSource = (
  { id, name, authors, edition, url, license, rightsStatus, toProve }: TextSource,
  documents: Iterable<string> = [],
): StoredSource => ({
  ...{ id, name, authors, edition, url, license, rightsStatus },
  ...(toProve === undefined ? {} : { toProve }),
  documents: [...documents].sort(),
});
