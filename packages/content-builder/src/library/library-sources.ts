/**
 * Sources de la bibliothèque, dans l'ordre où elles y entrent. Leurs textes sont dans content/private/bibliotheque/<id>/,
 * hors du dépôt, sauf ceux des sources marquées `isVersioned`, dans content/bibliotheque/<id>/ (ADR 0016, note du
 * 28 et du 29 décembre 2026) ; leurs droits, dans leur fiche (content/sources/<id>.json), qui dit seule si elles entrent dans la
 * bibliothèque publique. Ajouter une source : une ligne ici, sa fiche, son dossier.
 */

/** Une source, qui porte le nom de sa fiche et de son dossier. */
export type LibrarySource = {
  readonly id: string;
  /** Ce qu'elle apporte, pour dire ce qui manque : « la Vulgate ». */
  readonly brings: string;
  /** Mention à joindre à un verset partagé, quand le fichier de la Bible n'en porte pas. */
  readonly credit?: string;
  /** Texte de remplacement : il n'entre que si cette autre source n'est pas entrée. */
  readonly standsInFor?: string;
  /** Livre à lire (`contenu:livres`) : ses textes vont dans la base des livres, à part des Bibles. */
  readonly isBook?: true;
  /**
   * Le propriétaire a admis ses textes dans le dépôt public. Liste blanche : `verifier-droits` refuse tout autre dossier de
   * content/bibliotheque, et .gitignore nomme les mêmes (un test compare les deux).
   */
  readonly isVersioned?: true;
};

export const LIBRARY_SOURCES: readonly LibrarySource[] = [
  {
    id: 'bible-fillion',
    brings: 'la Bible Fillion, ses commentaires et ses introductions',
    // Scriptura demande d'être cité, avec l'édition (fiche bible-fillion) ; de même pour Tours et la Crampon de 1894.
    credit: 'Letouzey et Ané, 1922-1925, édition numérique Scriptura (scriptura.fsspx.org)',
    isVersioned: true,
  },
  {
    id: 'bible-tours',
    brings: 'la Bible de Tours et ses notes',
    credit: 'Mame, 1866, édition numérique de La Porte Latine et de Scriptura (scriptura.fsspx.org)',
  },
  {
    id: 'bible-crampon-1894',
    brings: 'la Bible Crampon et ses notes',
    credit: 'Desclée, 1894-1904, édition numérique Scriptura (scriptura.fsspx.org)',
    isVersioned: true,
  },
  { id: 'bible-glaire', brings: 'la Bible Glaire et les notes de Vigouroux', isVersioned: true },
  { id: 'bible-vulgate', brings: 'la Vulgate' },
  { id: 'chaine-d-or-marc', brings: 'les Pères sur saint Marc', isVersioned: true },
  {
    id: 'chaine-d-or-peronne',
    brings: 'les Pères sur saint Matthieu, saint Luc et saint Jean',
    isVersioned: true,
  },
  {
    id: 'peres-duyck',
    brings: 'les Pères, version revue par Charles Duyck',
    standsInFor: 'chaine-d-or-peronne',
  },
  { id: 'prieres', brings: 'les prières en français' },
  { id: 'saints', brings: 'les saints et l’étagère des livres' },
  { id: 'livre-imitation', brings: 'L’Imitation de Jésus-Christ', isBook: true },
  { id: 'livre-clement-de-rome', brings: 'la lettre de saint Clément de Rome', isBook: true },
  { id: 'livre-ignace-d-antioche', brings: 'les sept lettres de saint Ignace d’Antioche', isBook: true },
  { id: 'livre-cyprien', brings: 'le livre de saint Cyprien', isBook: true },
  { id: 'livre-justin-apologies', brings: 'les deux Apologies de saint Justin', isBook: true },
  { id: 'livre-justin-tryphon', brings: 'le Dialogue avec Tryphon de saint Justin', isBook: true },
  { id: 'livre-vie-de-saint-antoine', brings: 'la Vie de saint Antoine de saint Athanase', isBook: true },
  { id: 'livre-hexaemeron', brings: 'les Homélies sur l’Hexaéméron de saint Basile', isBook: true },
  { id: 'livre-confessions', brings: 'les Confessions de saint Augustin', isBook: true },
  { id: 'livre-contre-les-heresies', brings: 'Contre les hérésies de saint Irénée', isBook: true },
  { id: 'livre-cite-de-dieu', brings: 'la Cité de Dieu de saint Augustin', isBook: true },
  { id: 'livre-du-sacerdoce', brings: 'Du sacerdoce de saint Jean Chrysostome', isBook: true },
  { id: 'livre-didache', brings: 'la Didachè', isBook: true },
  { id: 'livre-catecheses', brings: 'les Catéchèses de saint Cyrille de Jérusalem', isBook: true },
  { id: 'livre-dialogues', brings: 'les Dialogues de saint Grégoire le Grand', isBook: true },
  { id: 'livre-de-la-trinite', brings: 'De la Trinité de saint Augustin', isBook: true },
  {
    id: 'livre-homelies-sur-matthieu',
    brings: 'les Homélies sur saint Matthieu de saint Jean Chrysostome',
    isBook: true,
  },
  { id: 'jours', brings: 'le nom français des jours' },
  { id: 'chapelets', brings: 'les chapelets, pas à pas' },
  { id: 'chapelet-documents', brings: 'les prières du chapelet et les passages des mystères' },
  { id: 'meditations-chapelet', brings: 'les méditations des mystères', isVersioned: true },
  { id: 'examen', brings: 'l’examen de conscience' },
  { id: 'lectio', brings: 'le plan de lectio divina' },
  { id: 'messe-barroux', brings: 'le français, les gestes et les notes de la messe' },
  {
    id: 'messe-gueranger',
    brings: 'les explications de la messe',
    standsInFor: 'messe-barroux',
    isVersioned: true,
  },
  // Leur français remplit les places que « mass/words » laisse vides (`mass-words.ts` de l'app).
  { id: 'messe-paroissien-1905', brings: 'le français de l’ordinaire de la messe', isVersioned: true },
  { id: 'messe-paroissien-1913', brings: 'le français du canon de la messe', isVersioned: true },
  { id: 'messe-caloen-1882', brings: 'le français du propre de la messe', isVersioned: true },
  { id: 'eglises-openstreetmap', brings: 'les églises de la messe traditionnelle' },
  { id: 'eglises-montreal', brings: 'quatre églises de Montréal' },
  { id: 'eglises-confessio', brings: 'les églises de Confessio' },
  { id: 'eglises-localmass', brings: 'les églises de LocalMass' },
  { id: 'eglises-ember', brings: 'les églises d’Ember' },
  { id: 'dioceses-openstreetmap', brings: 'les limites des diocèses' },
  { id: 'eveques', brings: 'les évêques des diocèses' },
  { id: 'villes-de-france', brings: 'la liste des villes de France' },
  { id: 'fond-de-carte', brings: 'le fond de la carte des églises' },
];
