/** Nom de ce qu'on célèbre, sur le bouton principal. */
import type { DayOfWeek } from '@vigilia/liturgy-engine';
import type { MassSummary } from './day-view.ts';

/** Noms de la célébration du jour. « Messe » : tout jour hors du Vendredi et du Samedi saints. */
export type CelebrationName = 'Messe' | 'Action liturgique' | 'Vigile pascale';

const FRIDAY: DayOfWeek = 5;

/**
 * Nom de la célébration. Seuls deux jours ont un texte continu à la place de la messe (règle « Full text ») :
 * le Vendredi saint et le Samedi saint, que leur jour de la semaine distingue.
 */
export function nameCelebration(
  mass: Pick<MassSummary, 'isFullText'> | null,
  dayOfWeek: DayOfWeek,
): CelebrationName {
  if (mass === null || !mass.isFullText) return 'Messe';
  return dayOfWeek === FRIDAY ? 'Action liturgique' : 'Vigile pascale';
}

/** Nom de la célébration d'un jour ; « Messe » s'il ne se calcule pas. */
export function nameCelebrationOf(
  day: {
    readonly dayOfWeek: DayOfWeek;
    readonly masses: readonly Pick<MassSummary, 'isFullText'>[];
  } | null,
): CelebrationName {
  if (day === null) return 'Messe';
  return nameCelebration(day.masses.find((mass) => mass.isFullText) ?? null, day.dayOfWeek);
}

/** Bouton qui ouvre la messe d'aujourd'hui : « Messe du jour », « Vigile pascale ». */
export function formatCelebrationLink(name: CelebrationName): string {
  return name === 'Messe' ? 'Messe du jour' : name;
}
