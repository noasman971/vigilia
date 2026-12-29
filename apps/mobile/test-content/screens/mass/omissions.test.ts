// Ce que la page dit omis, confronté au texte de la même messe, en 2026 et 2027 : une ligne ne doit jamais nier ce
// que la page fait dire plus loin. Exige content/build/public.sqlite.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { convertDayOfYearToDate, DEFAULT_ENGINE_SETTINGS, formatCivilDate } from '@vigilia/liturgy-engine';
import { afterAll, expect, test } from 'vitest';
import { createOpenContent } from '../../../src/content/open-content.ts';
import { createAppEngine } from '../../../src/liturgy/engine.ts';
import { hasGloriaInCollect } from '../../../src/liturgy/moved-gloria.ts';
import { joinRuns } from '../../../src/prayer-text/line-breaker.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { buildMassPage, type MassPageBlock } from '../../../src/screens/mass/mass-page.ts';
import { MOVED_GLORIA_LINE } from '../../../src/screens/mass/omission-lines.ts';
import { createNodeConnection } from '../../../test/node-connection.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(
  new URL('../../../../../content/build/public.sqlite', import.meta.url),
);
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancez d'abord : npm run contenu`);
}
const database = new DatabaseSync(PUBLIC_DATABASE_PATH, { readOnly: true });
const content = createOpenContent(createNodeConnection(database), 'public.sqlite');
afterAll(() => content.close());

const engine = createAppEngine(content.data, content.texts, DEFAULT_ENGINE_SETTINGS);
const PAGES = [2026, 2027]
  .flatMap((year) =>
    Array.from({ length: 365 }, (_, index) => formatCivilDate(convertDayOfYearToDate(year, index + 1))),
  )
  .flatMap((date) =>
    engine.plan(date).masses.map(({ massNumber }) => ({
      name: `${date}, messe ${massNumber}`,
      page: buildMassPage(engine.ordinary(date, massNumber), content.texts, DEFAULT_SETTINGS, true),
      isGloriaMoved: hasGloriaInCollect(engine.mass(date, massNumber)),
    })),
  );

/** Premiers mots de ce qu'une omission dit absent, par identifiant de sa ligne. */
const OPENINGS: Readonly<Record<string, RegExp>> = {
  'foot-of-the-altar-omission-part': /^Introíbo/,
  'foot-of-the-altar-omission-psalm-42': /^Júdica me/,
  'gloria-omission-part': /^Glória in excélsis/,
  'creed-omission-part': /^Credo in/,
  'offertory-omission-gloria-patri': /^Glória Patri/,
  'communion-preparation-omission-prayer-for-peace': /^Dómine Jesu Christe, qui dixísti/,
  'communion-preparation-omission-kiss-of-peace': /^Pax tecum/,
  'conclusion-omission-blessing': /^Benedícat vos/,
  'leonine-prayers-omission-part': /^Salve Reg[ií]na/,
};
/** Lignes qui ne nient que leur place, ou (dernier Évangile) un texte qui peut être l'Évangile du jour. */
const LOCAL_LINES: readonly string[] = [
  'collect-omission-dominus-vobiscum',
  'gospel-omission-gospel-dialogue',
  'communion-preparation-omission-communion-of-the-faithful',
  'last-gospel-omission-part',
];

function listTexts(block: MassPageBlock): string[] {
  if (block.kind === 'stanza') return block.lines.map(({ runs }) => joinRuns(runs));
  return 'runs' in block ? [joinRuns(block.runs)] : [];
}

test('chaque prière cherchée se reconnaît à ses premiers mots, un jour où elle est dite', () => {
  const texts = PAGES.flatMap(({ page }) => page.blocks.flatMap(listTexts));
  const unknown = Object.entries(OPENINGS).filter(([, opening]) => !texts.some((text) => opening.test(text)));
  expect(unknown.map(([id]) => id)).toEqual([]);
});

test('aucune ligne ne nie ce que la même page fait dire', () => {
  const contradicted = new Map<string, string[]>();
  for (const { name, page } of PAGES) {
    const texts = page.blocks.flatMap(listTexts);
    for (const block of page.blocks) {
      if (block.kind !== 'omission' || LOCAL_LINES.includes(block.id)) continue;
      const opening = OPENINGS[block.id];
      if (opening === undefined) throw new Error(`Omission sans premiers mots connus : ${block.id}`);
      if (!texts.some((text) => opening.test(text))) continue;
      contradicted.set(block.text, [...(contradicted.get(block.text) ?? []), name]);
    }
  }
  expect(Object.fromEntries(contradicted)).toEqual({
    // L'introït du dimanche de la Passion est ce psaume ; la procession des Rameaux dit le Gloria Patri.
    'Pas de psaume 42 ici.': ['2026-03-22, messe 1', '2027-03-14, messe 1'],
    'Pas de Gloria Patri ici.': ['2026-03-29, messe 1', '2027-03-21, messe 1'],
    [MOVED_GLORIA_LINE]: [
      ...['2026-05-27, messe 1', '2026-05-30, messe 1', '2027-05-19, messe 1', '2027-05-22, messe 1'],
    ],
  });
});

test('le Gloria dit plus loin l’est vraiment : après sa ligne, avec son repère, et pas noté omis', () => {
  for (const { name, page, isGloriaMoved } of PAGES) {
    const line = page.blocks.findIndex(
      (block) => block.kind === 'omission' && block.text === MOVED_GLORIA_LINE,
    );
    // Aujourd'hui (`mass-detail.ts`) et la page lisent deux formes du même texte.
    expect(line >= 0, name).toBe(isGloriaMoved);
    if (line < 0) continue;
    const said = page.blocks.findIndex((block) =>
      listTexts(block).some((text) => /^Glória in exc/.test(text)),
    );
    const firstLesson = page.marks.find(({ title }) => title === 'Lectio');
    expect(
      page.blocks.findIndex(({ id }) => id === firstLesson?.id),
      name,
    ).toBeGreaterThan(line);
    expect(said, name).toBeGreaterThan(page.blocks.findIndex(({ id }) => id === firstLesson?.id));
    expect(page.marks.filter(({ title }) => title === 'Gloria').map(({ parentId }) => parentId)).toEqual([
      'collect',
    ]);
    // « Avant la dernière collecte » : une seule oraison le suit.
    const places = page.marks.filter(({ parentId }) => parentId === 'collect').map(({ title }) => title);
    expect(places.slice(places.indexOf('Gloria') + 1), name).toEqual(['Oratio']);
    expect(
      page.parts.some(({ key }) => key === 'gloria'),
      name,
    ).toBe(false);
  }
});
