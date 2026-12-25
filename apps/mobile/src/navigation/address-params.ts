/** Paramètres d'une adresse de l'app (`/messe?date=…`, `/office?date=…`). Pur. */
import { formatCivilDate, parseCivilDate } from '@vigilia/liturgy-engine';

/** Paramètre d'une adresse : absent, ou répété, il ne dit rien. */
export type Param = string | readonly string[] | undefined;

/** Jour demandé, « 2026-12-25 » ; `null` si le paramètre manque, est répété, ou n'est pas un jour qui existe. */
export function readDateParam(param: Param): string | null {
  if (typeof param !== 'string') return null;
  try {
    return formatCivilDate(parseCivilDate(param));
  } catch {
    return null;
  }
}
