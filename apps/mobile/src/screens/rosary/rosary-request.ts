/** Adresse du chapelet : `/chapelet?serie=joyful&mystere=2`, `/chapelet?forme=mercy`. Pur. */
import { MARIAN, MERCY } from '../../devotions/rosary-forms.ts';
import { DECADES, MYSTERY_SERIES, type Decade, type MysterySeries } from '../../devotions/rosary-steps.ts';
import type { Param } from '../../navigation/address-params.ts';

/** Ce que l'adresse demande ; `null` : rien. */
export type RosaryRequest = {
  readonly series: MysterySeries | null;
  readonly decade: Decade | null;
  /** Vrai : le chapelet de la Miséricorde. */
  readonly isMercy: boolean;
  /** Autre chapelet de la bibliothèque : `douleurs`, `michel`… */
  readonly rosaryId?: string;
};

/** Clé du chapelet demandé ; sans rien de demandé, le Rosaire. */
export const findAskedRosary = ({ isMercy, rosaryId }: RosaryRequest): string =>
  isMercy ? MERCY : (rosaryId ?? MARIAN);

/** Lit les paramètres ; une valeur inconnue ne demande rien. */
export const readRosaryRequest = (
  series: Param,
  mystery: Param,
  form: Param,
  rosary?: Param,
): RosaryRequest => ({
  series: MYSTERY_SERIES.find((known) => known === series) ?? null,
  decade: DECADES.find((known) => String(known) === mystery) ?? null,
  isMercy: form === 'mercy',
  ...(typeof rosary === 'string' && { rosaryId: rosary }),
});
