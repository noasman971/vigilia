// Le texte dessiné de la messe, avec la vraie base : aucun mot du moteur ne se perd entre la page calculée et l'écran,
// lettrines, signes en marge et alinéas compris. `test-content/screens/mass/` tient le même compte pour toute l'année,
// jusqu'à la page ; ici, une douzaine de messes très différentes vont jusqu'aux textes montrés.
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { userEvent } from '@testing-library/react-native';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { screen } from 'expo-router/testing-library';
import { createOpenContent } from '../src/content/open-content';
import type { WindowSize } from '../src/layout/screen-shape';
import { createAppEngine } from '../src/liturgy/engine';
import { DEFAULT_SETTINGS, type AppSettings } from '../src/preferences/settings';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { NATURE_WORDS } from '../src/prayer-text/display-blocks';
import { PASSION_VOICES_TEXT } from '../src/prayer-text/sign-legend';
import { buildMassBlocks, type MassScreenBlock } from '../src/screens/mass/mass-blocks';
import { readMassContent } from '../src/screens/mass/mass-content';
import { createNodeConnection } from '../test/node-connection';
import { describeWordDifference, listWords, readShownText } from '../test/screens/mass/mass-words';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const PHONE: WindowSize = { width: 390, height: 844, fontScale: 1 };
let mockWindow = PHONE;
jest.mock('../src/layout/use-safe-window', () => ({ useSafeWindow: () => mockWindow }));

const content = createOpenContent(
  createNodeConnection(
    new DatabaseSync(join(__dirname, '../../../content/build/public.sqlite'), { readOnly: true }),
  ),
  'public.sqlite',
);
const engine = createAppEngine(content.data, content.texts, DEFAULT_ENGINE_SETTINGS);
afterAll(() => content.close());

type Case = {
  readonly name: string;
  readonly date: string;
  readonly massNumber: number;
  readonly settings?: Partial<AppSettings>;
  readonly fontScale?: number;
};

const CASES: readonly Case[] = [
  { name: 'mercredi de l’Avent', date: '2026-12-23', massNumber: 1 },
  { name: 'Noël, messe de la nuit', date: '2026-12-25', massNumber: 1 },
  { name: 'Noël, messe du jour', date: '2026-12-25', massNumber: 3 },
  { name: 'Chandeleur, avec sa bénédiction', date: '2026-02-02', massNumber: 1 },
  { name: 'Rameaux, avec la Passion', date: '2026-03-29', massNumber: 1 },
  { name: 'Jeudi saint au soir', date: '2026-04-02', massNumber: 2 },
  { name: 'Vendredi saint', date: '2026-04-03', massNumber: 1 },
  { name: 'Vigile pascale', date: '2026-04-04', massNumber: 1 },
  { name: 'Pâques, avec sa séquence', date: '2026-04-05', massNumber: 1 },
  { name: 'Fête-Dieu, avec sa séquence', date: '2026-06-04', massNumber: 1 },
  { name: 'samedi des Quatre-Temps', date: '2026-09-26', massNumber: 1 },
  { name: 'jour des Défunts', date: '2026-11-02', massNumber: 1 },
  // Autres chemins de dessin : plus de lettrine ni de signe en marge ; interligne serré, sans gravure.
  {
    ...{ name: 'Pâques, en très grand texte', date: '2026-04-05', massNumber: 1 },
    ...{ settings: { prayerSize: 40 }, fontScale: 2 },
  },
  {
    ...{ name: 'Fête-Dieu, thème Église', date: '2026-06-04', massNumber: 1 },
    settings: { theme: 'church', leading: 'tight', prayerSize: 16 },
  },
];

type Drawn = { readonly type: string; readonly children: readonly (Drawn | string)[] };
/** Texte d'une vue. `between` : ce qui sépare deux textes voisins ; les morceaux d'un même texte, eux, se touchent. */
const readDrawn = (node: Drawn | string, between: string): string =>
  typeof node === 'string'
    ? node
    : node.children.map((child) => readDrawn(child, between)).join(node.type === 'Text' ? '' : between);
/** Les lignes se coupent où l'écran veut : seules les lettres et les signes comptent. */
const squeeze = (text: string) => text.replace(/\s+/gu, '');

/** Vues du texte, une par bloc, dans l'ordre. */
function listDrawnBlocks(blocks: readonly MassScreenBlock[]): readonly string[] {
  const [scroll] = screen.root!.queryAll(
    ({ type, props }) => type === 'RCTScrollView' && 'onLayout' in props,
  );
  const [list] = (scroll as unknown as Drawn).children;
  // Une lettrine se recolle à la suite de son mot ; deux vers, non.
  return (list as Drawn).children.map((view, rank) =>
    readDrawn(view, blocks[rank]?.kind === 'dropCap' ? '' : ' '),
  );
}

/** Ce que l'écran doit écrire pour un bloc du texte ; `null` : un bloc de l'app, sans texte de la messe. */
function describeExpected(block: MassScreenBlock): string | null {
  switch (block.kind) {
    case 'nature':
      return NATURE_WORDS[block.nature];
    case 'reference':
      return `${block.text} ${block.nature === null ? '' : NATURE_WORDS[block.nature]}`;
    case 'psalmVerse':
      return `${block.number ?? ''} ${readShownText(block)}`;
    case 'heading':
      return `${block.text} ${block.latinTitle ?? ''}`;
    case 'voiceLegend':
      return PASSION_VOICES_TEXT;
    case 'omission':
      return block.text;
    case 'partTitle':
      return [
        ...[block.title, block.latinTitle ?? ''],
        ...(block.latinTitle === null || block.latinTitle.endsWith('.') ? [] : [',']),
        ...[NATURE_WORDS[block.nature], block.signLegend ?? ''],
      ].join(' ');
    case 'engraving':
      return '';
    case 'missing':
    case 'previousVersion':
    case 'massHeading':
    case 'liturgicalActionNote':
    case 'source':
    case 'fold':
      return null;
    case 'french':
    case 'posture':
    case 'gesture':
    case 'explanation':
    case 'frenchRubric':
    case 'serverCue':
    case 'addedPrayer':
      return null;
    default:
      return readShownText(block);
  }
}

it.each(CASES)(
  '$name : tout le texte est dessiné',
  async ({ date, massNumber, settings = {}, fontScale = 1 }) => {
    takeReadyPhone();
    mockWindow = { ...PHONE, fontScale };
    createSettingsSession(preferences).update(settings);
    await openApp(`/messe?date=${date}&messe=${massNumber}`);
    const fold = screen.queryByRole('button', { name: 'Lire ces prières' });
    if (fold !== null) await userEvent.setup().press(fold);

    const isToday = date === '2026-12-23';
    const chosen = { ...DEFAULT_SETTINGS, ...settings };
    const mass = readMassContent(
      { ...content, engine },
      { requestedDate: date, date, massNumber, isToday },
      chosen,
    );
    if (mass.status !== 'ready') throw new Error(mass.detail);
    const { blocks } = buildMassBlocks({
      ...{ heading: mass.heading, page: mass.page, language: 'latin', keepsPreviousVersion: false },
      ...{ isFoldOpen: true, showEngravings: chosen.theme !== 'church' },
    });

    const drawn = listDrawnBlocks(blocks);
    expect(drawn).toHaveLength(blocks.length);
    const differences = blocks.flatMap((block, rank) => {
      const expected = describeExpected(block);
      return expected === null || squeeze(expected) === squeeze(drawn[rank] ?? '')
        ? []
        : [{ id: block.id, expected, drawn: drawn[rank] }];
    });
    expect(differences).toEqual([]);

    // De la base à l'écran, sans passer par les blocs de l'app : les mots du moteur, partie par partie.
    const losses = engine.ordinary(date, massNumber).parts.flatMap((part) => {
      const words = blocks.flatMap((block, rank) =>
        block.partId === part.key && isPrayed(block) ? listDrawnWords(block, drawn[rank] ?? '') : [],
      );
      const difference = describeWordDifference(part, words);
      return difference === '' ? [] : [`${part.key} : ${difference}`];
    });
    expect(losses).toEqual([]);
  },
);

const PRAYED_KINDS: ReadonlySet<MassScreenBlock['kind']> = new Set([
  ...(['text', 'dropCap', 'signed', 'psalmVerse', 'stanza', 'rubric'] as const),
  ...(['reference', 'caption', 'heading', 'consecration'] as const),
]);
const isPrayed = ({ kind }: MassScreenBlock) => PRAYED_KINDS.has(kind);

/** Mots d'un bloc dessiné, sans « propre » devant une référence : ce mot est de l'app. */
function listDrawnWords(block: MassScreenBlock, text: string): string[] {
  const isMarked = block.kind === 'reference' && block.nature !== null;
  return listWords(isMarked ? text.slice(0, -NATURE_WORDS[block.nature].length) : text);
}
