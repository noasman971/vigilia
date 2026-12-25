/**
 * Grands titres de 2020 à 2050, sur la base publique : aucun mot plus large que sa colonne, et aucun titre changé
 * là où il tenait. Exige content/build/public.sqlite (`npm run contenu`).
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { expect, test } from 'vitest';
import { describeScreenShape, type ScreenShape } from '../../src/layout/screen-shape.ts';
import { addDays, describeDay, VERIFIED_YEARS } from '../../src/liturgy/day-view.ts';
import { createAppEngine } from '../../src/liturgy/engine.ts';
import { DEFAULT_SETTINGS, SETTING_CHOICES } from '../../src/preferences/settings.ts';
import { describeReadingColumn } from '../../src/reading/reading-column.ts';
import { resolveHeaderTitle } from '../../src/screens/mass/mass-sizes.ts';
import {
  resolveFeastColumn,
  resolveFeastTitle,
  resolveOrdinaryColumn,
  resolveOrdinaryTitle,
} from '../../src/screens/today/today-sizes.ts';
import { TITLE_FACES } from '../../src/ui/title-metrics.generated.ts';
import {
  measureTitleWord,
  resolvePageTitle,
  type TitleStyle,
  type TitleType,
} from '../../src/ui/title-size.ts';

const DATABASE_PATH = fileURLToPath(new URL('../../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${DATABASE_PATH}. Lancer d'abord « npm run contenu ».`);
}

/** Titres différents, selon l'endroit qui les montre en grand. */
function collectTitles() {
  const database = openContentDatabase(DATABASE_PATH);
  const data = readCalendarData(database.rows);
  const engine = createAppEngine(data, createTextLookup(database.rows), DEFAULT_ENGINE_SETTINGS);
  const titles = { ordinary: new Set<string>(), feast: new Set<string>() };
  const masses = { alone: new Set<string>(), chosen: new Set<string>() };
  const end = `${VERIFIED_YEARS.last + 1}-01-01`;
  for (let date = `${VERIFIED_YEARS.first}-01-01`; date < end; date = addDays(date, 1)) {
    const day = describeDay(engine, data, date);
    titles[day.isFeast ? 'feast' : 'ordinary'].add(day.title);
    for (const { title } of day.masses) masses[day.masses.length > 1 ? 'chosen' : 'alone'].add(title);
  }
  database.close();
  return { ...titles, ...masses };
}

/** Écrans du contrôle : petits et courants, en deux hauteurs, puis une tablette. */
const SCREENS = [320, 360, 393, 412, 700, 800].flatMap((width) =>
  [width < 700 ? 640 : 1000, width < 700 ? 860 : 1280].flatMap((height) =>
    [1, 1.15, 1.3, 2].map((fontScale) => ({ width, height, fontScale })),
  ),
);
const DENSITIES = [2, 2.625, 3] as const;

const readingColumns = (shape: ScreenShape) =>
  SETTING_CHOICES.hand.map((hand) => describeReadingColumn(shape, { ...DEFAULT_SETTINGS, hand }).columnWidth);

type Place = {
  readonly type: TitleType;
  /** Taille de la maquette, en dp à 100 %, et son plafond en part de la largeur de l'écran. */
  readonly wanted: (shape: ScreenShape) => readonly [size: number, widthShare: number];
  readonly columns: (shape: ScreenShape) => readonly number[];
  readonly resolve: (
    shape: ScreenShape,
    fit: { readonly title: string; readonly columnWidth: number; readonly density: number },
  ) => TitleStyle;
};

const isLow = (shape: ScreenShape) => shape.height <= 700;

/** Tailles écrites ici une seconde fois : celles que ces titres avaient avant de suivre leur mot le plus long. */
const PLACES: Readonly<Record<keyof ReturnType<typeof collectTitles>, Place>> = {
  ordinary: {
    type: 'day',
    wanted: (shape) => (shape.isTablet ? [82, 0.12] : isLow(shape) ? [38, 0.14] : [46, 0.145]),
    columns: (shape) => [resolveOrdinaryColumn(shape)],
    resolve: resolveOrdinaryTitle,
  },
  feast: {
    type: 'part',
    wanted: (shape) => (isLow(shape) ? [30, 0.11] : [36, 0.125]),
    columns: (shape) => [resolveFeastColumn(shape)],
    resolve: resolveFeastTitle,
  },
  alone: {
    type: 'part',
    wanted: (shape) => [shape.isTablet ? 48 : 36, 0.125],
    columns: readingColumns,
    resolve: resolvePageTitle,
  },
  chosen: {
    type: 'mass',
    wanted: (shape) => (shape.isTablet ? [60, 0.11] : [38, 0.135]),
    columns: readingColumns,
    resolve: resolveHeaderTitle,
  },
};

const splitWords = (title: string) => title.split(' ').filter((word) => word !== '');

/** Largeur, en dp, du mot le plus large d'un titre, au corps qu'Android dessine : le pixel du dessus. */
function measureWidestWord(title: string, type: TitleType, style: TitleStyle, density: number): number {
  const drawn = Math.ceil(style.fontSize * density) / density;
  const widths = splitWords(title).map(
    (word) => drawn * measureTitleWord(word, type) + (style.letterSpacing ?? 0) * word.length,
  );
  return Math.max(...widths);
}

const titles = collectTitles();
const places = Object.keys(PLACES) as (keyof typeof PLACES)[];

test('la table des chasses connaît chaque lettre des titres', () => {
  const missing = places.flatMap((place) =>
    [...new Set([...titles[place]].join(''))].filter((letter) =>
      Object.values(TITLE_FACES).some(({ advances }) => letter !== ' ' && advances[letter] === undefined),
    ),
  );
  expect(
    missing,
    'Les ajouter à TITLE_CHARACTERS (scripts/build-font-metrics.mjs), puis le relancer.',
  ).toEqual([]);
});

test.each(places)(
  '« %s » : chaque mot tient dans sa colonne, et rien ne change là où il tenait',
  (name) => {
    const { type, wanted, columns, resolve } = PLACES[name];
    const cut: string[] = [];
    const changed: string[] = [];
    let shrunkCount = 0;
    for (const screen of SCREENS) {
      const shape = describeScreenShape(screen, DEFAULT_SETTINGS.prayerSize);
      const [size, widthShare] = wanted(shape);
      const before = Math.min(size * screen.fontScale, widthShare * screen.width);
      for (const columnWidth of columns(shape)) {
        for (const density of DENSITIES) {
          for (const title of titles[name]) {
            const style = resolve(shape, { title, columnWidth, density });
            const label = `${title}, ${JSON.stringify(screen)}, densité ${density}`;
            // La mise en page peut ôter un pixel à la colonne.
            const room = columnWidth - 1 / density;
            if (measureWidestWord(title, type, style, density) > room) cut.push(label);
            const did = measureWidestWord(title, type, { ...style, fontSize: before }, density) <= room;
            if (did && Math.abs(style.fontSize - before) > 1e-9) changed.push(label);
            if (!did) shrunkCount += 1;
          }
        }
      }
    }
    expect(cut).toEqual([]);
    expect(changed).toEqual([]);
    // Sans un seul titre trop large, les deux contrôles ne prouveraient rien.
    expect(shrunkCount).toBeGreaterThan(0);
    expect(titles[name].size).toBeGreaterThan(5);
  },
  120_000,
);
