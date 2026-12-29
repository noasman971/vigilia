// Mémoires de Laudes et d'une messe sur un instantané de test (lot P11), avec les traces et les étapes.
// Sections de remplissage (« Oratio », « Antiphona ») : aucun texte liturgique.
import type { TextDomain } from '@vigilia/content-schema';
import type { Commemoration } from '../../src/commemorations/commemoration.ts';
import { computeLaudesCommemorations } from '../../src/commemorations/laudes-commemorations.ts';
import { computeMassCommemorations } from '../../src/commemorations/mass-commemorations.ts';
import { computeDayInDomain } from '../../src/compute-day.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import {
  createDecisionContext,
  createTestCalendarData,
  type TestCalendarInput,
  type TestHeader,
} from './calendar-data.ts';
import type { CalendarDaySettings } from './calendar-day.ts';
import { CLASS_COMMENT, type TestDay } from './liturgical-day.ts';

/** Mémoires dites, décisions et étapes du calcul. */
export type TestCommemorations = TestDay & { readonly said: readonly string[] };

/**
 * En-têtes d'un office qui peut être commémoré, dans les deux domaines : [Rank], [Oratio], [Ant 2] (ou une
 * autre antienne), et [Rule] si donnée.
 * @param file Fichier.
 * @param rank Ligne de [Rank].
 * @param rule Texte de [Rule].
 * @param antiphon Section de l'antienne : « Ant 1 » ou « Ant 3 » aux Vêpres.
 */
export function commemoratedHeaders(
  file: string,
  rank: string,
  rule?: string,
  antiphon = 'Ant 2',
): TestHeader[] {
  return (['horas', 'missa'] as const).flatMap((domain) => [
    { domain, file, section: 'Rank', text: rank },
    { domain, file, section: 'Oratio', text: 'Oratio' },
    { domain, file, section: antiphon, text: 'Antiphona' },
    ...(rule === undefined ? [] : [{ domain, file, section: 'Rule', text: rule }]),
  ]);
}

/**
 * Mémoires de Laudes (domaine `horas`) ou de la messe n (domaine `missa`).
 * @param date Date « AAAA-MM-JJ ».
 * @param input Instantané de test (les sections de classe sont ajoutées).
 * @param settings Domaine (office par défaut), politique, options imposées.
 * @param massNumber Numéro de la messe (1 par défaut).
 */
export function computeTestCommemorations(
  date: string,
  input: TestCalendarInput,
  settings: CalendarDaySettings = {},
  massNumber = 1,
): TestCommemorations {
  const context = createDecisionContext(settings.policy ?? 'divinum-officium', settings.overrides ?? {});
  const data = createTestCalendarData({ ...input, comment: { ...CLASS_COMMENT, ...input.comment } });
  const domain: TextDomain = settings.domain ?? 'horas';
  const day = computeDayInDomain(parseCivilDate(date), domain, data, context);
  const said: readonly Commemoration[] =
    domain === 'horas'
      ? computeLaudesCommemorations(day, data, context)
      : computeMassCommemorations(day, massNumber, data, context);
  return {
    day,
    said: said.map((item) => item.id),
    decisions: listAppliedDecisions(context.recorder),
    steps: listRecordedSteps(context.recorder),
  };
}
