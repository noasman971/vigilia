/**
 * Fournisseurs du lot L11, oraisons : `Oratio` de Matines, Laudes, Tierce, Sexte, None et Vêpres, mémoires
 * comprises ; celle de Prime et de Complies n'est demandée que si la [Rule] la limite (triduum) ; `Litaniæ` à Laudes.
 *
 * `Psalterium/Special/Preces [Litania]` commence par « #Litaniæ » : une ligne à ôter, l'assembleur écrit l'étiquette.
 * DO coupe la section aux lignes vides et en change l'ordre (`sp` l. 371-373).
 *
 * Modèle et règles : `hour-provider.ts`. `hour-parts.ts` lit déjà cette table : ajouter une ligne suffit.
 */
import type { HourProviders } from '../hour-provider.ts';

export const ORATION_PROVIDERS: HourProviders = {};
