/** Adresse du chapelet : `/chapelet?serie=joyful&mystere=2`. Pur. */
import { DECADES, MYSTERY_SERIES, type Decade, type MysterySeries } from '../../devotions/rosary-steps.ts';
import type { Param } from '../../navigation/address-params.ts';

/** Ce que l'adresse demande ; `null` : rien. */
export type RosaryRequest = { readonly series: MysterySeries | null; readonly decade: Decade | null };

/** Lit les paramètres ; une valeur inconnue ne demande rien. */
export const readRosaryRequest = (series: Param, mystery: Param): RosaryRequest => ({
  series: MYSTERY_SERIES.find((known) => known === series) ?? null,
  decade: DECADES.find((known) => String(known) === mystery) ?? null,
});
