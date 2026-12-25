/**
 * Fournisseurs du lot L11, oraisons : `Oratio` de Matines, Laudes, Tierce, Sexte, None et Vêpres, mémoires
 * comprises ; celle de Prime et de Complies n'est demandée que si la [Rule] la limite (triduum) ; `Litaniæ` à Laudes.
 * Modèle et règles : `hour-provider.ts`. `hour-parts.ts` lit déjà cette table : ajouter une ligne suffit.
 */
import type { HourProviders } from '../hour-provider.ts';

export const ORATION_PROVIDERS: HourProviders = {};
