// Chapelet avec les textes de la bibliothèque : ses deux documents (« rosary » et « rosaries »), l'un des deux, ou aucun.
// Tous les textes sont inventés, sauf les méditations publiées : le dépôt est public.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';
import type { Library } from '../src/library/library-types';
import type { AppSettings } from '../src/preferences/settings';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { SAMPLE_ROSARY, sampleText } from '../test/devotions/rosary-sample';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

type RosaryStep = { readonly title: string; readonly place: string; readonly prayers: readonly string[] };
const writeStep = (title: string, prayers: readonly string[], more: object = {}): RosaryStep => ({
  ...{ title, place: '', prayers, count: null, bead: 0, mystery: null },
  ...more,
});
/** Rosaire inventé, à deux prières sur le même pas ; le fruit est écrit à côté du rang, comme dans le vrai document. */
const writeChain = (series: string) => ({
  beads: 'xgp',
  steps: [
    writeStep('Au nom du Père', ['croix', 'credo']),
    ...[1, 2, 3, 4, 5].flatMap((rank) => [
      writeStep(`Nom ${series} ${rank}`, [], {
        ...{ place: `${rank}ᵉ mystère. Fruit : fruit ${series} ${rank}`, mystery: rank - 1 },
      }),
      writeStep('Notre Père', ['pater'], { bead: 1, place: `${rank}ᵉ mystère : Nom ${series} ${rank}` }),
    ]),
    writeStep('Pour finir', ['salve', 'croix'], { bead: 2 }),
  ],
});
const writeRosary = (id: string, title: string) => ({
  ...{ id, title, detail: `Détail de ${title}`, pendant: 1 },
  series: {
    ...{ joyful: writeChain('joyful'), sorrowful: writeChain('sorrowful'), glorious: writeChain('glorious') },
  },
});
const ROSARIES = {
  rosaries: [
    writeRosary('rosaire', 'Rosaire inventé'),
    writeRosary('michel', 'Couronne inventée'),
    writeRosary('misericorde', 'Miséricorde inventée'),
  ],
};

/** Les deux documents du chapelet : `null`, il n'est pas dans la bibliothèque. */
type Documents = { readonly rosary: Library['rosary']; readonly rosaries: unknown };
const library: Library = {
  ...{ bibles: [], books: [], readChapter: () => [], rows: { all: () => [] }, close: () => undefined },
  rosary: null,
  readDocument: () => null,
};
// L'app garde ce qu'elle a lu tant que la bibliothèque est la même : chaque test en donne une neuve.
let mockLibrary: Library = library;
jest.mock('../src/library/library-context', () => ({
  ...jest.requireActual<object>('../src/library/library-context'),
  useLibrary: () => mockLibrary,
}));
deliverLibrary(library);

function give({ rosary = null, rosaries = null }: Partial<Documents>) {
  mockLibrary = {
    ...library,
    rosary,
    readDocument: (name) => (name === 'rosaries' ? rosaries : name === 'rosary' ? rosary : null),
  };
}

const announceSpy = jest
  .spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions')
  .mockImplementation(() => undefined);

// Mercredi 23 décembre 2026 : les mystères glorieux.
beforeEach(() => {
  takeReadyPhone();
  give({});
});

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const set = (patch: Partial<AppSettings>) => createSettingsSession(preferences).update(patch);
const listHeadings = () => screen.getAllByRole('header').map(({ props }) => String(props.children));
/** Vrai si `words` vient avant `others` en descendant la page. */
const comesBefore = (words: string, others: string) => {
  const page = JSON.stringify(screen.toJSON());
  return page.includes(words) && page.indexOf(words) < page.indexOf(others);
};

const SECOND_MYSTERY = '/chapelet?serie=joyful&mystere=2';

describe('avec les deux documents', () => {
  beforeEach(() => give({ rosary: SAMPLE_ROSARY, rosaries: ROSARIES }));

  it('la page du mystère a le nom, le fruit, le verset et la méditation', async () => {
    await openApp(SECOND_MYSTERY);
    expect(
      screen.getByRole('button', { name: 'Nom joyful 2, 2ᵉ mystère, Fruit : fruit joyful 2' }),
    ).toBeOnTheScreen();
    const words = [
      ...['Nom joyful 2', 'Fruit : fruit joyful 2', 'Passage joyful 2, alinéa 1.', 'Référence joyful 2'],
      ...['Offrande joyful 2.', 'Méditation joyful 2, alinéa 2.'],
    ];
    const HIDDEN = { includeHiddenElements: true };
    for (const text of words) expect(screen.getByText(text, HIDDEN)).toBeOnTheScreen();
  });

  it('le fruit se dit en arrivant au mystère', async () => {
    await openApp(SECOND_MYSTERY);
    await press('Prier la dizaine');
    announceSpy.mockClear();
    jest.advanceTimersByTime(2000);
    await press('Précédent');
    expect(announceSpy.mock.calls.map(([sentence]) => sentence)).toEqual([
      'Nom joyful 2, 2ᵉ mystère, Fruit : fruit joyful 2',
    ]);
  });

  it('ses prières font foi : son français sous le latin de la base', async () => {
    await openApp(SECOND_MYSTERY);
    await press('Prier la dizaine');
    expect(screen.getByText(/^Pater noster/)).toBeOnTheScreen();
    expect(screen.getByText(sampleText('pater'))).toBeOnTheScreen();
  });

  it('la forme réglée est la sienne : l’invocation à l’Esprit Saint suit la croix dans la forme complète', async () => {
    await openApp('/chapelet');
    await press('Suivant');
    expect(screen.getByText(sampleText('credo'))).toBeOnTheScreen();
    await screen.unmount();
    preferences.clear();
    set({ rosaryForm: 'full' });
    await openApp('/chapelet');
    await press('Suivant');
    expect(screen.getByText(sampleText('holy-spirit'))).toBeOnTheScreen();
    expect(screen.queryByText(sampleText('sign-of-the-cross'))).toBeNull();
  });

  it('la Miséricorde vient en haut, sous le chapelet du jour, et une seule fois', async () => {
    await openApp('/chapelets');
    expect(comesBefore('Le chapelet d’aujourd’hui', 'Chapelet de la Miséricorde')).toBe(true);
    expect(comesBefore('Chapelet de la Miséricorde', 'Prier un mystère')).toBe(true);
    expect(comesBefore('Autres chapelets', 'Couronne inventée')).toBe(true);
    expect(screen.queryByText('Miséricorde inventée')).toBeNull();
    await press(/^Chapelet de la Miséricorde/);
    expect(screen).toHavePathname('/chapelet');
    expect(listHeadings()).toContain('Chapelet de la Miséricorde');
    await press('Suivant');
    expect(screen.getByText(sampleText('mercy-opening'))).toBeOnTheScreen();
    expect(screen.queryByText(sampleText('blood-and-water'))).toBeNull();
  });
});

describe('avec « rosary » seul', () => {
  beforeEach(() => give({ rosary: SAMPLE_ROSARY }));

  it('le verset et la méditation, sans fruit ; aucun autre chapelet n’est annoncé', async () => {
    await openApp(SECOND_MYSTERY);
    expect(screen.getByText('Passage joyful 2, alinéa 1.')).toBeOnTheScreen();
    expect(screen.queryByText(/Fruit/)).toBeNull();
    await screen.unmount();
    await openApp('/chapelets');
    expect(screen.getByText('Chapelet de la Miséricorde')).toBeOnTheScreen();
    expect(screen.queryByText('Autres chapelets')).toBeNull();
  });
});

describe('avec « rosaries » seul', () => {
  beforeEach(() => give({ rosaries: ROSARIES }));

  it('le nom et le fruit du mystère, sans méditation', async () => {
    await openApp(SECOND_MYSTERY);
    expect(screen.getByText('Fruit : fruit joyful 2')).toBeOnTheScreen();
    expect(screen.queryByText('Méditation')).toBeNull();
  });

  it('deux prières du même pas font deux pages', async () => {
    await openApp('/chapelet');
    expect(screen.getByText(/^In nómine Patris/)).toBeOnTheScreen();
    expect(screen.queryByText(/^Credo in Deum/)).toBeNull();
    await press('Suivant');
    expect(screen.queryByText(/^In nómine Patris/)).toBeNull();
    expect(screen.getByText(/^Credo in Deum/)).toBeOnTheScreen();
  });

  it('sa Miséricorde vient en haut aussi', async () => {
    await openApp('/chapelets');
    expect(comesBefore('Miséricorde inventée', 'Prier un mystère')).toBe(true);
  });
});

describe('avec les méditations publiées, comme l’app publique', () => {
  const { parts } = JSON.parse(
    readFileSync(
      join(__dirname, '../../../content/bibliotheque/meditations-chapelet/meditations.json'),
      'utf8',
    ),
  ) as { parts: { rosaries: { mysteries: Record<string, { reference: string; paragraphs: string[] }[]> } } };
  const HIDDEN = { includeHiddenElements: true };
  beforeEach(() => {
    give({ rosaries: parts.rosaries });
    set({ showLuminousMysteries: true });
  });

  it.each(['joyful', 'sorrowful', 'glorious', 'luminous'])(
    '%s : chaque mystère montre son passage et sa méditation',
    async (series) => {
      const mysteries = parts.rosaries.mysteries[series] ?? [];
      expect(mysteries).toHaveLength(5);
      for (const [rank, { reference, paragraphs }] of mysteries.entries()) {
        await openApp(`/chapelet?serie=${series}&mystere=${rank + 1}`);
        expect(screen.getByText(reference, HIDDEN)).toBeOnTheScreen();
        expect(screen.getByText('Méditation', HIDDEN)).toBeOnTheScreen();
        for (const text of paragraphs) expect(screen.getByText(text, HIDDEN)).toBeOnTheScreen();
        await screen.unmount();
      }
    },
  );

  it('sous chaque prière de la dizaine, elle s’ouvre d’un appui et le reste au grain suivant', async () => {
    const [, second] = parts.rosaries.mysteries.joyful ?? [];
    const meditation = second?.paragraphs[1] ?? '';
    await openApp(SECOND_MYSTERY);
    await press('Prier la dizaine');
    expect(screen.queryByText(meditation, HIDDEN)).toBeNull();
    await press('Méditer ce mystère. Lire la méditation');
    expect(screen.getByText(meditation, HIDDEN)).toBeOnTheScreen();
    jest.advanceTimersByTime(2000);
    await press('Suivant');
    expect(screen.getByText(/^Ave María/)).toBeOnTheScreen();
    expect(screen.getByText(meditation, HIDDEN)).toBeOnTheScreen();
    await press('Méditer ce mystère. Replier');
    expect(screen.queryByText(meditation, HIDDEN)).toBeNull();
  });

  it('pas avant le premier mystère', async () => {
    await openApp('/chapelet?serie=joyful');
    expect(screen.queryByText('Méditer ce mystère')).toBeNull();
  });
});

describe('sans aucun document', () => {
  it('le Rosaire en latin, et ni Miséricorde ni autres chapelets', async () => {
    await openApp('/chapelets');
    expect(screen.queryByText(/Miséricorde/)).toBeNull();
    expect(screen.queryByText('Autres chapelets')).toBeNull();
    await press(/^Le chapelet d’aujourd’hui/);
    expect(screen.getByText(/^In nómine Patris/)).toBeOnTheScreen();
  });
});
