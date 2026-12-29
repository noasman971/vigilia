/** Documents de la bibliothèque, inventés : le dépôt est public, et les vrais textes n'y sont pas. */
const prayer = (id: string, latin = 'Lorem ipsum. ℣. Dolor. ℟. Sit amet.') => ({
  ...{ id, title: `Prière ${id}`, latin, french: `Texte inventé ${id}.`, note: '' },
});
const step = (title: string, bead: number, more: object = {}) => ({
  ...{ title, place: '', prayers: ['pater'], count: null, bead, mystery: null },
  ...more,
});
const chain = {
  beads: 'xgpppgmpp',
  steps: [
    step('Au départ', 0, { prayers: ['croix', 'Phrase inventée.'] }),
    step('Mystère inventé', 5, { mystery: 0, place: '1er mystère', prayers: [] }),
    step('Petit grain', 7, { prayers: ['ave'], count: { rank: 1, of: 2 } }),
    step('Pour finir', 8),
  ],
};
const mysteries = Array.from({ length: 5 }, (_, index) => ({
  ...{ name: `Mystère ${index + 1}`, fruit: 'fruit inventé', passage: ['Passage inventé.'] },
  ...{ reference: 'Lc 1, 1', paragraphs: ['Méditation inventée.'] },
}));
const rosary = (id: string, title: string) => ({
  ...{ id, title, detail: 'Détail inventé', pendant: 5 },
  series: { joyful: chain, sorrowful: chain, glorious: chain },
});

export const COMPANION_DOCUMENTS: Readonly<Record<string, unknown>> = {
  devotions: {
    prayers: ['croix', 'pater', 'ave', 'matin', 'soir', 'angelus', 'contr', 'apresconf'].map((id) =>
      prayer(id),
    ),
    ...{ morning: [['matin'], ['pater']], evening: [['soir'], ['ave']] },
    groups: [{ title: 'Groupe inventé', ids: ['pater', 'angelus'] }],
    saints: [{ day: '12-23', name: 'Saint inventé', detail: 'Évêque', life: 'Il vécut jadis.' }],
    shelf: [{ id: 'missel', title: 'Livre', detail: 'inventé', color: '#5a1f1b', text: 'Un livre.' }],
  },
  rosaries: {
    mysteries: { joyful: mysteries, sorrowful: mysteries, glorious: mysteries },
    rosaries: [rosary('rosaire', 'Le chapelet'), rosary('michel', 'Couronne inventée')],
  },
  examination: {
    parts: [
      {
        ...{ title: 'Partie inventée', text: 'Une phrase.' },
        sections: [
          {
            ...{ id: 'c1', mark: 'I', title: 'Point inventé' },
            questions: [{ matter: 'grave', text: 'Ai-je fait ceci ?' }],
          },
        ],
      },
    ],
    counsels: [{ title: 'Conseil', text: 'Un conseil inventé.' }],
  },
  lectio: {
    days: Array.from({ length: 260 }, () => ({
      passages: [
        { book: 'gn', first: 1, last: 2 },
        { book: 'jn', first: 1, last: 1 },
      ],
      ...{ gravure: 'cahier', minutes: 5 },
    })),
    scenes: {},
  },
  days: {
    first: '2026-12-01',
    names: Array.from({ length: 400 }, (_, index) => `Jour inventé ${index + 1}`),
    verses: { '2026-12-23': { reference: 'Luc 1, 1', french: 'Verset inventé.', latin: 'Lorem.' } },
    gospels: {},
  },
  'mass/words': { french: {}, aids: {} },
  'mass/notes': {
    notes: [
      { kind: 'n', text: 'Note inventée.' },
      { kind: 'g', text: 'Geste inventé.' },
      { kind: 's', text: 'Consigne inventée.' },
    ],
  },
};
