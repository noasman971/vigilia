/** Complies dans Aujourd'hui : l'office qu'on ouvre d'une touche. Le soir, elles se disent « maintenant ». */
import { usePhoneHour } from '../../liturgy/use-today';
import { formatHourAddress, isHourNow, nameHour } from '../office/hours';

const HOUR = 'compline';

export const COMPLINE_NAME = nameHour(HOUR);

/** Sans date : passé minuit, l'écran de l'office reprend celles de la veille si on les avait commencées. */
export const COMPLINE_ADDRESS = { pathname: '/office', params: { heure: formatHourAddress(HOUR) } } as const;

export const useIsComplineNow = (): boolean => isHourNow(HOUR, usePhoneHour());
