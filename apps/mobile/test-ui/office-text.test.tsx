// Du texte préparé au texte affiché : dans une heure, aucun mot ne se perd et aucun ne change de place. La page préparée
// est elle-même comparée au moteur, mot à mot, par `test-content/screens/office/hour-page.test.ts`.
import { screen } from 'expo-router/testing-library';
import * as hourPage from '../src/screens/office/hour-page';
import type { HourPageBlock } from '../src/screens/office/hour-page';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { openApp, preferences, takeReadyPhone } from './support/phone';

beforeEach(() => void takeReadyPhone());

/** Les lignes, les blancs et les espaces insécables sont l'affaire de la mise en page. */
const squeeze = (text: string) => text.replace(/\s/gu, '');

type Drawn = ReturnType<typeof screen.toJSON>;
type DrawnChild = Drawn | string | readonly DrawnChild[];

/** Tout ce qui s'écrit à l'écran, dans l'ordre. */
function readDrawn(node: DrawnChild): string {
  if (node === null) return '';
  if (typeof node === 'string') return node;
  if ('type' in node) return (node.children ?? []).map(readDrawn).join('');
  return node.map(readDrawn).join('');
}

const joinRuns = (runs: readonly { readonly text: string }[]) => runs.map(({ text }) => text).join('');

/** Ce qu'un bloc doit écrire : chaque morceau, à la suite. */
function listWritten(block: HourPageBlock): (string | null | undefined)[] {
  switch (block.kind) {
    case 'partTitle':
      return [block.title, block.latinTitle, block.signLegend];
    case 'heading':
      return [block.text, block.latinTitle];
    case 'signed':
      return [block.sign, joinRuns(block.runs)];
    case 'psalmVerse':
      return [block.number, joinRuns(block.runs)];
    case 'stanza':
      return block.lines.flatMap(({ sign, runs }) => [sign, joinRuns(runs)]);
    case 'reference':
    case 'omission':
      return [block.text];
    case 'nature':
    case 'voiceLegend':
    case 'missing':
      return [];
    default:
      return [joinRuns(block.runs)];
  }
}

/** Blocs dont le texte n'est pas à l'écran, après celui du bloc d'avant. */
function findLost(blocks: readonly HourPageBlock[], drawn: string): string[] {
  let from = 0;
  return blocks.flatMap((block) => {
    const missing = listWritten(block).filter((text) => {
      const wanted = squeeze(text ?? '');
      const place = drawn.indexOf(wanted, from);
      if (place >= 0) from = place + wanted.length;
      return place < 0;
    });
    return missing.length === 0 ? [] : [`${block.id} (${block.kind})`];
  });
}

/** Ouvre une heure ; rend les blocs préparés, et ce que l'écran écrit. */
async function openHour(date: string, address: string) {
  const build = jest.spyOn(hourPage, 'buildHourPage');
  await openApp(`/office?date=${date}&heure=${address}`);
  const page = build.mock.results.at(-1)?.value as hourPage.HourPage;
  build.mockRestore();
  return { blocks: page.blocks, drawn: squeeze(readDrawn(screen.toJSON())) };
}

const HOURS: readonly (readonly [day: string, date: string, addresses: readonly string[]])[] = [
  ['une férie de l’Avent', '2026-12-23', ['complies', 'prime']],
  ['Noël', '2026-12-25', ['matines', 'vepres']],
  ['les saints Innocents', '2026-12-28', ['matines', 'laudes']],
  ['le mercredi des Cendres', '2026-02-18', ['laudes', 'tierce']],
  ['le Vendredi saint', '2026-04-03', ['matines', 'complies']],
  ['Pâques', '2026-04-05', ['laudes', 'complies']],
  ['l’octave de Pâques', '2026-04-08', ['vepres', 'prime']],
  ['la Fête-Dieu', '2026-06-04', ['matines', 'sexte']],
  ['un dimanche après la Pentecôte', '2026-07-26', ['prime', 'vepres']],
  ['un samedi de la Vierge', '2026-09-05', ['laudes', 'none']],
  ['le jour des Morts', '2026-11-02', ['matines', 'prime']],
];

it.each(HOURS)('%s (%s) : tout le texte est à l’écran, dans son ordre', async (_, date, addresses) => {
  for (const address of addresses) {
    const { blocks, drawn } = await openHour(date, address);
    expect(blocks.length).toBeGreaterThan(20);
    expect(findLost(blocks, drawn)).toEqual([]);
  }
});

it('la garde voit un bloc ôté, et deux blocs échangés', async () => {
  const { blocks, drawn } = await openHour('2026-12-23', 'complies');
  const verse = blocks.find(({ kind }) => kind === 'psalmVerse')!;
  const text = squeeze(listWritten(verse).join(''));
  expect(findLost(blocks, drawn.replace(text, ''))).toContain(`${verse.id} (psalmVerse)`);
  expect(findLost(blocks, `${drawn.replace(text, '')}${text}`)).not.toEqual([]);
});

it('sans rubriques, ni numéros, ni dessins : ce qui reste est entier', async () => {
  createSettingsSession(preferences).update({
    ...{ showRubrics: false, showVerseNumbers: false, showEngravings: false },
  });
  const { blocks, drawn } = await openHour('2026-04-03', 'matines');
  expect(blocks.some(({ kind }) => kind === 'rubric')).toBe(false);
  expect(findLost(blocks, drawn)).toEqual([]);
});
