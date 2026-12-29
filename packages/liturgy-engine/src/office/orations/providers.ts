/**
 * Fournisseurs du lot L11 : `Oratio` de toute heure, mémoires comprises à Laudes et à Vêpres ; `Litaniæ` à Laudes.
 *
 * À Prime et à Complies, l'assemblage n'appelle ce fournisseur que si la [Rule] limite l'oraison (« Limit … Oratio » :
 * triduum, défunts) ; sinon l'oraison est celle du gabarit (CR n. 248). Règles : les fichiers voisins.
 */
import {
  createPart,
  type HourProviders,
  type HourScriptItem,
  type HourSectionProvider,
} from '../hour-provider.ts';
import { createScriptText } from '../minor-hours/script-parts.ts';
import { buildCommemorations } from './commemorations.ts';
import { buildCollectOpening, readDayCollect } from './day-collect.ts';
import { buildLitany } from './litany.ts';

/** Salut, « Orémus », oraison, puis les mémoires. */
const provideOration: HourSectionProvider = (context, { progress }) => {
  const collect: HourScriptItem = createScriptText(readDayCollect(context));
  const oration = createPart('oration', [...buildCollectOpening(context, progress.hasPreces), collect]);
  const commemorations = buildCommemorations(context);
  return { parts: commemorations === null ? [oration] : [oration, commemorations] };
};

const provideLitany: HourSectionProvider = (context) => ({ parts: [buildLitany(context)] });

/** Table du lot, par heure et par titre du gabarit. */
export const ORATION_PROVIDERS = {
  matins: { Oratio: provideOration },
  lauds: { Oratio: provideOration, Litaniæ: provideLitany },
  prime: { Oratio: provideOration },
  terce: { Oratio: provideOration },
  sext: { Oratio: provideOration },
  none: { Oratio: provideOration },
  vespers: { Oratio: provideOration },
  compline: { Oratio: provideOration },
} satisfies HourProviders;
