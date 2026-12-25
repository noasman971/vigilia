// Fournisseurs de remplissage pour les tests de l'assemblage d'une heure (lot L8) : chaque titre rend une ligne qui le
// nomme, et la demande reçue est gardée. Aucun texte liturgique.
import {
  createPart,
  HOUR_SECTION_TITLES,
  type HourProgress,
  type HourProviders,
  type HourSectionProvider,
  type HourSectionRequest,
  type ProvidedSectionTitle,
} from '../../src/office/hour-provider.ts';
import { listSectionPartKeys } from '../../src/office/hour-script-section.ts';
import { OFFICE_HOURS } from '../../src/office/office-types.ts';

/** Fournisseurs, et les demandes qu'ils ont reçues, dans l'ordre. */
export type TestProviders = {
  readonly providers: HourProviders;
  readonly requests: readonly HourSectionRequest[];
};

/**
 * Un fournisseur pour chaque titre de chaque heure : « Fictum : <titre>. », sous la partie principale du titre.
 * @param progress Ce qu'un titre annonce à la suite (« Preces Feriales » : prières dites).
 */
export function createTestProviders(
  progress: Readonly<Partial<Record<ProvidedSectionTitle, Partial<HourProgress>>>> = {},
): TestProviders {
  const requests: HourSectionRequest[] = [];
  const provide: HourSectionProvider = (_context, request) => {
    requests.push(request);
    const { title } = request;
    const text = `Fictum : ${title}.`;
    const parts = [createPart(listSectionPartKeys(title)[0], [{ kind: 'script', text, sources: [] }])];
    return { parts, progress: progress[title] ?? {} };
  };
  const titles: readonly ProvidedSectionTitle[] = [...HOUR_SECTION_TITLES, 'Litaniæ'];
  const sections = Object.fromEntries(titles.map((title) => [title, provide]));
  return { providers: Object.fromEntries(OFFICE_HOURS.map((hour) => [hour, sections])), requests };
}
