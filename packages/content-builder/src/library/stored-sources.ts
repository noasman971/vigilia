/** Document « sources » de la bibliothèque : d'où vient chaque texte. L'app l'affiche, `verifier-droits` le contrôle. */
import * as z from 'zod';

export const SOURCES_DOCUMENT = 'sources';

export const storedSourcesSchema = z.array(
  z.strictObject({
    id: z.string(),
    name: z.string(),
    authors: z.array(z.string()),
    edition: z.string(),
    url: z.string(),
    license: z.string(),
    rightsStatus: z.string(),
    /** Vrai : ses textes sont dans le dépôt public, où l'on peut les prendre. */
    inRepository: z.boolean(),
    /** Documents qu'elle donne, sous le nom que rend `claimDocument`. */
    documents: z.array(z.string()),
  }),
);

export type StoredSource = z.infer<typeof storedSourcesSchema>[number];

/** Un livre d'un commentaire, toute la carte et toutes les introductions se comptent pour un document. */
export const claimDocument = (name: string): string =>
  /^(?:commentary\/[^/]+\/[^/]+|map|introduction)(?=\/|$)/u.exec(name)?.[0] ?? name;
