// Statut de droits de chaque source. Seuls ces deux statuts entrent dans la base publique.
export const PUBLIABLES = ['libre', 'licence_ouverte'] as const;
export type Statut = (typeof PUBLIABLES)[number] | 'a_clarifier' | 'autorisation_requise';
export type Source = { id: string; nom: string; statut: Statut; note: string };

export const SOURCES: Source[] = [
  { id: 'do-latin', nom: 'Divinum Officium, textes latins', statut: 'licence_ouverte',
    note: 'Licence MIT, Copyright (c) 2026 Divinum Officium. Éditions latines à contrôler avant publication.' },
  { id: 'do-francais', nom: 'Divinum Officium, textes français (origines mêlées)', statut: 'a_clarifier',
    note: 'Crédits : Barroux, Sancta Missa, introibo.fr, Labergerie 1934 et 1956, Crampon, Fillion. Non attribués texte par texte.' },
];
