/**
 * Sources de la bibliothèque : l'ordre où elles y entrent, et où sont leurs textes. Leurs droits sont dans leur fiche
 * (content/sources/<id>.json), qui seule décide si elles entrent. Ajouter une source : une ligne ici, sa fiche, son dossier.
 */

/** Une source, qui porte le nom de sa fiche et de son dossier. */
export type LibrarySource = {
  readonly id: string;
  /** « repository » : content/bibliotheque, versionné. « private » : content/private/bibliotheque, jamais dans Git. */
  readonly place: 'repository' | 'private';
  /** Ce qu'elle apporte, pour dire ce qui manque : « la Vulgate ». */
  readonly brings: string;
  /** Texte de remplacement : il n'entre que si cette autre source est retirée. */
  readonly standsInFor?: string;
};

/** Décidé par Nadleycode, le 27 décembre 2026 (ADR 0015). */
export const LIBRARY_SOURCES: readonly LibrarySource[] = [
  {
    id: 'bible-fillion',
    place: 'repository',
    brings: 'la Bible Fillion, ses commentaires et ses introductions',
  },
  { id: 'bible-tours', place: 'repository', brings: 'la Bible de Tours et ses notes' },
  { id: 'bible-crampon-1894', place: 'repository', brings: 'la Bible Crampon et ses notes' },
  { id: 'bible-glaire', place: 'repository', brings: 'la Bible Glaire et les notes de Vigouroux' },
  { id: 'chaine-d-or-marc', place: 'repository', brings: 'les Pères sur saint Marc' },
  {
    id: 'chaine-d-or-peronne',
    place: 'repository',
    brings: 'les Pères sur saint Matthieu, saint Luc et saint Jean',
  },
  { id: 'prieres', place: 'repository', brings: 'les prières en français' },
  { id: 'saints', place: 'repository', brings: 'les saints et l’étagère des livres' },
  { id: 'jours', place: 'repository', brings: 'le nom français des jours' },
  { id: 'chapelets', place: 'repository', brings: 'les chapelets, pas à pas' },
  { id: 'examen', place: 'repository', brings: 'l’examen de conscience' },
  { id: 'lectio', place: 'repository', brings: 'le plan de lectio divina' },
  { id: 'eglises-montreal', place: 'repository', brings: 'quatre églises de Montréal' },
  { id: 'eglises-confessio', place: 'repository', brings: 'les églises de Confessio' },
  { id: 'eglises-localmass', place: 'repository', brings: 'les églises de LocalMass' },
  { id: 'eglises-ember', place: 'repository', brings: 'les églises d’Ember' },
  { id: 'bible-vulgate', place: 'private', brings: 'la Vulgate' },
  { id: 'messe-barroux', place: 'private', brings: 'le français, les gestes et les notes de la messe' },
  { id: 'chapelet-documents', place: 'private', brings: 'les passages et les méditations des mystères' },
  {
    ...{ id: 'peres-duyck', place: 'private', standsInFor: 'chaine-d-or-peronne' },
    brings: 'les Pères, version revue par Charles Duyck',
  },
  { id: 'villes-de-france', place: 'private', brings: 'la liste des villes de France' },
  { id: 'fond-de-carte', place: 'private', brings: 'le fond de la carte des églises' },
];
