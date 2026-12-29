/**
 * Jours montrés par les écrans, sur la base publique. Valeurs relevées le 23 décembre 2026 avec
 * `liturgy-cli day <date>` et `mass <date>` (politique `current`). Exige content/build/public.sqlite
 * (`npm run contenu`).
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeLiturgicalDay,
  DEFAULT_ENGINE_SETTINGS,
  parseCivilDate,
  planMass,
} from '@vigilia/liturgy-engine';
import { afterAll, describe, expect, test } from 'vitest';
import { addDays, describeDay, type DayView } from '../../src/liturgy/day-view.ts';

const DATABASE_PATH = fileURLToPath(new URL('../../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${DATABASE_PATH}. Lancer d'abord « npm run contenu ».`);
}

const database = openContentDatabase(DATABASE_PATH);
const data = readCalendarData(database.rows);
afterAll(() => database.close());

const engine = {
  day: (date: string) => computeLiturgicalDay(parseCivilDate(date), data, DEFAULT_ENGINE_SETTINGS),
  plan: (date: string) => planMass(parseCivilDate(date), data, DEFAULT_ENGINE_SETTINGS),
};
const describeDate = (date: string) => describeDay(engine, data, date);

/** Résumé d'un jour : une ligne par office et par messe, pour comparer d'un coup d'œil. */
function summarize(view: DayView): string[] {
  const color = (value: DayView['color']) =>
    value === null
      ? 'sans couleur'
      : [value.color, value.allowedColor && `ou ${value.allowedColor}`].filter(Boolean).join(' ');
  const line = (title: string, classNumber: number | null, colors: string, memories: readonly string[]) =>
    [title, `classe ${classNumber}`, colors, ...memories.map((memory) => `+ ${memory}`)].join(' | ');
  return [
    line(view.title, view.classNumber, color(view.color), view.commemorationTitles),
    ...view.masses.map(
      (mass) =>
        `${mass.massNumber}${mass.choice === null ? '' : ` (${mass.choice})`} : ` +
        line(mass.title, mass.classNumber, color(mass.color), mass.commemorationTitles),
    ),
  ];
}

describe('jours de 2026, comme liturgy-cli', () => {
  test.each<[date: string, isFeast: boolean, lines: string[]]>([
    [
      '2026-10-04',
      true,
      [
        'Dominica XIX Post Pentecosten I. Octobris | classe 2 | green',
        '1 : Dominica XIX Post Pentecosten I. Octobris | classe 2 | green',
      ],
    ],
    [
      '2026-10-07',
      true,
      [
        'Beatæ Mariæ Virginis a Rosario | classe 2 | white | + S. Marci Papæ Confessoris',
        '1 : Sanctissimi Rosarii Beatæ Mariæ Virginis | classe 2 | white | + S. Marci Papæ Confessoris',
      ],
    ],
    [
      '2026-10-13',
      false,
      [
        'S. Eduardi Regis Confessoris | classe 3 | white',
        '1 : S. Eduardi Regis Confessoris | classe 3 | white',
      ],
    ],
    [
      '2026-12-13',
      true,
      [
        'Dominica III Adventus | classe 1 | violet ou rose',
        '1 : Dominica III Adventus | classe 1 | violet ou rose',
      ],
    ],
    [
      '2026-12-19',
      false,
      [
        'Sabbato Quattuor Temporum Adventus | classe 2 | violet',
        '1 (forma longior) : Sabbato Quattuor Temporum in Adventu | classe 2 | violet',
        '2 (forma brevior) : Sabbato Quattuor Temporum in Adventu | classe 2 | violet',
      ],
    ],
    [
      '2026-12-23',
      false,
      [
        'Feria IV infra Hebdomadam IV Adventus | classe 2 | violet',
        '1 : Feria IV infra Hebdomadam IV Adventus | classe 2 | violet',
      ],
    ],
    [
      '2026-12-25',
      true,
      [
        'In Nativitate Domini | classe 1 | white',
        '1 (missa prima) : In Nativitate Domini in nocte | classe 1 | white',
        '2 (missa secunda) : In Nativitatis Domini in aurora | classe 1 | white | + Pro S. Anastasiæ',
        '3 (missa tertia) : In die Nativitatis Domini | classe 1 | white',
      ],
    ],
    [
      '2026-12-27',
      true,
      [
        'Dominica Infra Octavam Nativitatis | classe 2 | white | + S. Joannis Apostoli et Evangelistæ',
        '1 : Dominica Infra Octavam Nativitatis | classe 2 | white | + S. Joannis Apostoli et Evangelistæ',
      ],
    ],
  ])('%s', (date, isFeast, lines) => {
    const view = describeDate(date);
    expect(summarize(view)).toEqual(lines);
    expect(view).toMatchObject({ date, isFeast, isVerifiedYear: true, shownMassNumber: 1 });
  });

  test('Vendredi saint : office violet, action liturgique noire puis violette, texte continu', () => {
    const view = describeDate('2026-04-03');
    expect(summarize(view)).toEqual([
      'Feria Sexta in Passione et Morte Domini | classe 1 | violet',
      '1 : Feria Sexta in Passione et Morte Domini | classe 1 | black',
    ]);
    expect(view.masses[0]).toMatchObject({
      isFullText: true,
      color: {
        parts: [
          { part: 'liturgical-action', color: 'black' },
          { part: 'communion', color: 'violet' },
        ],
      },
    });
    expect(view.isFeast).toBe(true);
    expect(view).toMatchObject({ period: 'holy-week', isPeriodStart: false });
    expect(describeDate('2026-04-05')).toMatchObject({ period: 'easter', isPeriodStart: true });
  });

  test('un jour de l’octave de Noël, mémoire d’un saint, garde son titre à l’office et à la messe', () => {
    const view = describeDate('2026-12-26');
    expect(view.commemorationTitles).toEqual(['Diei II infra Octavam Nativitatis']);
    expect(view.masses[0]?.commemorationTitles).toEqual(['Diei II infra Octavam Nativitatis']);
  });

  test('mémoires incluses dans un office : titre de leur section', () => {
    expect(describeDate('2025-04-11').commemorationTitles.at(-1)).toBe(
      'Commemoratio Septem Dolorum Beatæ Mariæ Virginis',
    );
    expect(describeDate('2025-04-25').masses[0]?.commemorationTitles).toEqual(['Pro rogationibus']);
  });
});

describe('office du temporal en mémoire : le titre que le moteur a complété, comme celui d’un office', () => {
  /** Mémoires d'un jour, à Laudes et à chaque messe. */
  const listTitles = (date: string) => {
    const view = describeDate(date);
    return [view.commemorationTitles, ...view.masses.map((mass) => mass.commemorationTitles)];
  };

  test.each([
    ['2022-09-21', 'Feria Quarta Quattuor Temporum Septembris'],
    ['2021-08-15', 'Dominica XII Post Pentecosten III. Augusti'],
  ])('%s : %s', (date, title) => {
    expect(listTitles(date)).toEqual([[title], [title]]);
  });

  test('un dimanche repris de l’Épiphanie : à la messe, le titre du formulaire lu', () => {
    const [mass] = describeDate('2043-11-01').masses;
    expect(mass?.commemorationTitles).toEqual(['Dominica IV quæ superfuit Post Epiphaniam I. Novembris']);
  });

  test('2020-2050 : ni dimanche sans sa semaine du mois, ni Quatre-Temps donnés pour une férie', () => {
    const counts = { sundays: 0, emberDays: 0 };
    const bare: string[] = [];
    for (let date = '2020-01-01'; date <= '2050-12-31'; date = addDays(date, 1)) {
      // Semaines du mois : d'août à novembre. Quatre-Temps d'automne : en septembre.
      if (!/-(?:08|09|10|11)-/.test(date)) continue;
      const titles = listTitles(date);
      if (titles.some((memories) => memories.some((title) => /Quattuor Temporum Septembris$/.test(title))))
        counts.emberDays += 1;
      const sundays = titles
        .flat()
        .filter((title) => /^Dominica .*Post (?:Pentecosten|Epiphaniam)/.test(title));
      if (sundays.length > 0) counts.sundays += 1;
      const isBare = (title: string) => !/ [IV]+\. (?:Augusti|Septembris|Octobris|Novembris)$/.test(title);
      bare.push(...sundays.filter(isBare).map((title) => `${date} : ${title}`));
    }
    expect(bare).toEqual([]);
    expect(counts).toEqual({ sundays: 14, emberDays: 13 });
  }, 120_000);
});

test('chaque jour de 2026 et de 2027 a son titre, sa classe, sa couleur et toutes ses mémoires nommées', () => {
  for (let date = '2026-01-01'; date <= '2027-12-31'; date = addDays(date, 1)) {
    const view = describeDate(date);
    expect(view, date).toMatchObject({ date, untitledCommemorationCount: 0 });
    expect(view.title, date).not.toBe('');
    expect(view.classNumber, date).not.toBeNull();
    expect(view.color, date).not.toBeNull();
    expect(view.masses.length, date).toBeGreaterThan(0);
    for (const mass of view.masses) {
      expect(mass.title, date).not.toBe('');
      expect(mass.color, date).not.toBeNull();
      expect(mass.untitledCommemorationCount, date).toBe(0);
    }
  }
}, 120_000);
