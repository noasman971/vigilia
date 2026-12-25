// Petites heures et Complies (phase 5, lot L9) sur la base publique : ce que le code tient pour vrai de la base. Des
// sections qu'il ne lit pas n'existent que dans le Petit Office ; le psautier a une antienne et des psaumes pour chaque
// heure, chaque jour, et chaque temps. L'égalité avec DO : `tools/reference/test-oracle/office-minor-hours.test.ts`.
// Exige content/build/public.sqlite (npm run test:contenu).
//
// Le moteur est importé par chemin relatif : ces fonctions ne sont pas encore exportées par `src/index.ts`.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  createExplanationRecorder,
  createOfficeTexts,
  parseCivilDate,
  parseEngineSettings,
  parsePsalmList,
  type DayOfWeek,
} from '@vigilia/liturgy-engine';
import {
  readPsalmLine,
  readPsalterAntiphon,
  readTableLine,
} from '../../liturgy-engine/src/office/minor-hours/psalm-table.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());

type SectionRow = { readonly file: string; readonly section: string };

/** Propres locaux (`Sancti/Bavaria/…`) : hors de la phase 5 (ADR 0010, section 2). */
const LOCAL_FILE = /^(?:Sancti|Tempora|Commune)\/[^/]+\//;

/** Sections des offices du calendrier général. */
const SECTIONS = (
  database.rows.all(
    `SELECT DISTINCT file, section FROM texts WHERE domain = 'horas' AND language = 'la'
       AND (file GLOB 'Sancti/*' OR file GLOB 'Tempora/*' OR file GLOB 'Commune/*')`,
  ) as readonly SectionRow[]
).filter(({ file }) => !LOCAL_FILE.test(file));

const listFiles = (section: RegExp) => [
  ...new Set(SECTIONS.filter((row) => section.test(row.section)).map(({ file }) => file)),
];

describe('sections que les petites heures ne lisent pas', () => {
  const LITTLE_OFFICE = /^Commune\/C12/;

  test.each([
    [
      'Complies : ni antienne des psaumes, ni capitule, ni répons, ni hymne propres',
      /^(?:Ant|Capitulum|Responsory(?: Breve)?|Versum|Hymnus|Lectio) Completorium$/,
    ],
    ['Tierce : le capitule propre est celui de Laudes', /^Capitulum Tertia$/],
    ['répons et verset en une seule section', /^Responsory (?:Tertia|Sexta|Nona)$/],
    ['hymnes propres des petites heures', /^Hymnus (?:Prima|Tertia|Sexta|Nona)$/],
  ])('%s', (_name, section) => {
    expect(listFiles(section).filter((file) => !LITTLE_OFFICE.test(file))).toEqual([]);
  });

  test('antiennes propres du Nunc dimittis : Pâques seul', () => {
    expect(listFiles(/^Ant 4/)).toEqual(['Tempora/Pasc0-0']);
  });

  test('aucun office n’écrit un verset sans son répons bref', () => {
    for (const hour of ['Tertia', 'Sexta', 'Nona']) {
      const responsories = new Set(listFiles(new RegExp(`^Responsory Breve ${hour}$`, 'u')));
      const versicles = listFiles(new RegExp(`^Versum ${hour}$`, 'u'));
      expect(versicles.length).toBeGreaterThan(20);
      expect(versicles.filter((file) => !responsories.has(file))).toEqual([]);
    }
  });
});

describe('tableau du psautier', () => {
  const texts = createOfficeTexts(
    {
      date: parseCivilDate('2026-07-07'),
      dayOfWeek: 2,
      hour: 'terce',
      side: 2,
      week: 'Pent06',
      monthWeek: null,
      file: 'Sancti/07-07',
      title: '',
      rule: '',
      commune: null,
      commemorated: null,
      commemorationTitle: '',
      scriptureFile: null,
      votive: 'Hodie',
    },
    {
      data: readCalendarData(database.rows),
      texts: createTextLookup(database.rows),
      decisions: {
        settings: parseEngineSettings({ policy: 'divinum-officium' }),
        recorder: createExplanationRecorder(),
      },
    },
  );
  /** Un texte qui commence par une lettre, sans étiquette (« Adv1 = ») ni psaume (« ;;109 »). */
  const ANTIPHON = /^\p{L}(?:(?!;;|=).)*$/u;
  const DAYS: readonly DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];

  test('une antienne et des psaumes lisibles pour chaque heure et chaque jour', () => {
    for (const hour of ['prime', 'terce', 'sext', 'none', 'compline'] as const) {
      for (const day of DAYS) {
        const antiphon = readPsalterAntiphon(texts, hour, day);
        const psalms = readPsalmLine(texts, hour, day);
        expect('kind' in antiphon ? null : antiphon.text, `${hour} ${day}`).toMatch(ANTIPHON);
        const list = 'kind' in psalms ? null : parsePsalmList(psalms.text.replace(/,?\[\d+\]/gu, ''));
        expect(list, `${hour} ${day}`).toHaveLength(3);
      }
    }
  });

  test('le psaume 117 est à Prime du dimanche seulement', () => {
    const days = DAYS.filter((day) => {
      const line = readPsalmLine(texts, 'prime', day);
      return !('kind' in line) && parsePsalmList(line.text.replace(/,?\[\d+\]/gu, ''))?.[0]?.number === 117;
    });
    expect(days).toEqual([0]);
  });

  test('chaque temps a ses quatre antiennes', () => {
    const seasons = ['Adv1', 'Adv2', 'Adv3', 'Adv4', 'Adv42', 'Adv43', 'Adv44', 'Adv45', 'Adv46', 'Adv47'];
    for (const season of [...seasons, 'Quad', 'Quad5', 'Pasch']) {
      for (const index of [0, 1, 2, 4]) {
        expect(readTableLine(texts, season, index), `${season} ${index}`).toMatchObject({
          text: expect.stringMatching(ANTIPHON) as string,
        });
      }
    }
  });
});
