/** Jour montré par les écrans, sans base : dates civiles, règles de mise en page, titres des mémoires. */
import type { CalendarData, FileHeaders, StoredVariant } from '@vigilia/content-schema';
import type { Commemoration, LiturgicalDay, MassPlan, OfficeHeaders } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import {
  addDays,
  describeDay,
  isFeastDay,
  isVerifiedYear,
  readCommemorationTitle,
  todayInPhoneTimeZone,
} from '../../src/liturgy/day-view.ts';

type Sections = Readonly<Record<string, string>>;

const always = (text: string): StoredVariant => ({ variantCondition: '', text, isDayDependent: false });

/** Instantané en mémoire : seuls les en-têtes servent ici. */
function createData(files: Readonly<Record<`${'horas' | 'missa'}:${string}`, Sections>>): CalendarData {
  const headers = new Map<string, FileHeaders>();
  for (const [key, sections] of Object.entries(files)) {
    const [domain, file] = key.split(':') as ['horas' | 'missa', string];
    const variants = new Map(Object.entries(sections).map(([name, text]) => [name, [always(text)]]));
    headers.set(key, { domain, file, sections: variants, sectionNames: Object.keys(sections).sort() });
  }
  return {
    schemaVersion: 2,
    contentFingerprint: 'essai',
    fixedEntries: new Map(),
    temporalSubstitutions: new Map(),
    headers,
    commentSections: new Map(),
  };
}

const DATE = { year: 2026, month: 12, day: 26 };

const mention = (
  id: string,
  file = id,
  origin: Commemoration['origin'] = 'commemorated-office',
): Commemoration => ({ id, file, origin, key: null });

describe('dates civiles', () => {
  test('addDays passe les mois, les années et les 29 février', () => {
    expect(addDays('2026-12-23', 0)).toBe('2026-12-23');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2020-01-01', 366 + 365)).toBe('2022-01-01');
    expect(addDays('2022-01-01', -(366 + 365))).toBe('2020-01-01');
  });

  test('addDays aller et retour sur dix ans', () => {
    for (let count = -3660; count <= 3660; count += 61) {
      expect(addDays(addDays('2026-03-29', count), -count)).toBe('2026-03-29');
    }
  });

  test('addDays refuse une date fausse ou hors du domaine du moteur', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow(RangeError);
    expect(() => addDays('4099-12-31', 1)).toThrow(RangeError);
    expect(() => addDays('1583-01-01', -1)).toThrow(RangeError);
  });

  test('todayInPhoneTimeZone rend le jour civil local, même près de minuit', () => {
    expect(todayInPhoneTimeZone(new Date(2026, 11, 23, 0, 0, 1))).toBe('2026-12-23');
    expect(todayInPhoneTimeZone(new Date(2026, 11, 23, 23, 59, 59))).toBe('2026-12-23');
    expect(todayInPhoneTimeZone(new Date(2027, 0, 1, 12))).toBe('2027-01-01');
  });

  test('années vérifiées : 2020 à 2050', () => {
    expect([2019, 2020, 2050, 2051].map(isVerifiedYear)).toEqual([false, true, true, false]);
  });
});

describe('page de titre du missel', () => {
  test.each([
    [{ classNumber: 1, dayOfWeek: 5, title: 'Feria Sexta in Passione et Morte Domini' }, true],
    [{ classNumber: 2, dayOfWeek: 0, title: 'Dominica Infra Octavam Nativitatis' }, true],
    [{ classNumber: 2, dayOfWeek: 3, title: 'Beatæ Mariæ Virginis a Rosario' }, true],
    [{ classNumber: 2, dayOfWeek: 3, title: 'Feria IV infra Hebdomadam IV Adventus' }, false],
    [{ classNumber: 2, dayOfWeek: 6, title: 'Sabbato Quattuor Temporum Adventus' }, false],
    [{ classNumber: 2, dayOfWeek: 2, title: 'Diei V infra Octavam Nativitatis' }, false],
    [{ classNumber: 3, dayOfWeek: 2, title: 'S. Eduardi Regis Confessoris' }, false],
    [{ classNumber: null, dayOfWeek: 2, title: 'S. Eduardi Regis Confessoris' }, false],
  ] as const)('%o : %s', (day, expected) => {
    expect(isFeastDay(day)).toBe(expected);
  });
});

describe('titre d’une mémoire', () => {
  const data = createData({
    'horas:Sancti/A': { Rank: 'Titulus rangi;;Simplex;;1.1', Officium: 'Titulus officii' },
    'horas:Sancti/B': { Rank: 'Titulus rangi;;Simplex;;1.1' },
    'horas:Sancti/C': { Rank: ';;Simplex;;1.1' },
    'missa:Tempora/D': { Rank: 'Titulus diei;;Duplex;;5' },
    'missa:Sancti/E': {
      Rank: 'Titulus festi;;Duplex;;6',
      'Commemoratio Oratio': '!Titulus inclusus\nTextus orationis.',
    },
    'horas:Sancti/E': {
      Rank: 'Titulus festi;;Duplex;;6',
      'Commemoratio 2': '!Titulus inclusus in officio\n@Sancti/X:Oratio',
    },
    'missa:Sancti/F': { Rank: 'Titulus festi;;Duplex;;6', 'Commemoratio Oratio': 'Textus sine titulo.' },
  });

  test('[Officium] d’abord, sinon le premier champ de [Rank]', () => {
    expect(readCommemorationTitle(data, 'horas', mention('Sancti/A'), DATE)).toBe('Titulus officii');
    expect(readCommemorationTitle(data, 'horas', mention('Sancti/B'), DATE)).toBe('Titulus rangi');
  });

  test('un jour nommé par un autre fichier prend son propre titre, pas celui du fichier qui le contient', () => {
    const item = mention('Tempora/D', 'Sancti/E', 'embedded');
    expect(readCommemorationTitle(data, 'missa', item, DATE)).toBe('Titulus diei');
  });

  test('l’office du temporal en mémoire garde le titre que le moteur a complété', () => {
    const complete = (file: string, title: string) => ({ file, rank: { title } }) as unknown as OfficeHeaders;
    const temporal = complete('Tempora/D', 'Titulus diei III. Augusti ');
    const read = (item: Commemoration, office: OfficeHeaders) =>
      readCommemorationTitle(data, 'missa', item, DATE, office);
    expect(read(mention('Tempora/D'), temporal)).toBe('Titulus diei III. Augusti');
    // Dimanche repris : l'identifiant dit le dimanche, le fichier dit le formulaire lu.
    expect(read(mention('Tempora/D0', 'Tempora/D'), temporal)).toBe('Titulus diei III. Augusti');
    // Un autre office, un texte inclus dans celui-ci, un titre vide : leur propre source.
    expect(read(mention('Sancti/E'), temporal)).toBe('Titulus festi');
    expect(read(mention('Sancti/E#Commemoratio', 'Sancti/E', 'embedded'), complete('Sancti/E', 'X'))).toBe(
      'Titulus inclusus',
    );
    expect(read(mention('Tempora/D'), complete('Tempora/D', ' '))).toBe('Titulus diei');
  });

  test('une mémoire incluse prend le titre de sa section, jamais celui de la fête', () => {
    const embedded = mention('Sancti/E#Commemoratio', 'Sancti/E', 'embedded');
    expect(readCommemorationTitle(data, 'missa', embedded, DATE)).toBe('Titulus inclusus');
    expect(readCommemorationTitle(data, 'horas', embedded, DATE)).toBe('Titulus inclusus in officio');
    const litanies = mention('litaniae-majores', 'Sancti/E', 'embedded');
    expect(readCommemorationTitle(data, 'missa', litanies, DATE)).toBe('Titulus inclusus');
  });

  test('sans titre dans la base : null, jamais un titre prêté', () => {
    expect(readCommemorationTitle(data, 'horas', mention('Sancti/C'), DATE)).toBeNull();
    expect(readCommemorationTitle(data, 'horas', mention('Sancti/absent'), DATE)).toBeNull();
    const untitled = mention('Sancti/F#Commemoratio', 'Sancti/F', 'embedded');
    expect(readCommemorationTitle(data, 'missa', untitled, DATE)).toBeNull();
    const vigil = mention('Sancti/E#Vigilia', 'Sancti/E', 'vigil');
    expect(readCommemorationTitle(data, 'missa', vigil, DATE)).toBeNull();
  });
});

describe('describeDay', () => {
  const data = createData({ 'horas:Sancti/B': { Rank: 'Memoria;;Simplex;;1.1' } });
  const color = { color: 'violet', permittedColor: 'rose', ruleId: 'color.season', parts: [] };
  const mass = {
    massNumber: 1,
    choice: null,
    rankLine: null,
    color: null,
    isFullText: true,
    commemorations: [],
  };
  const createEngine = (year: number, winner: string | null) => {
    const date = { ...DATE, year };
    const rankLine = winner === null ? null : { title: `${winner} ` };
    const liturgicalClass = { classNumber: 2 };
    const candidates = { temporal: { office: null } };
    const day = {
      date,
      dayOfWeek: 6,
      season: { season: 'per-annum', period: 'after-pentecost' },
      color,
      office: { candidates, precedence: { rankLine }, liturgicalClass },
      laudesCommemorations: [mention('Sancti/B'), mention('Sancti/absent')],
    } as unknown as LiturgicalDay;
    const plan = {
      date,
      day: { candidates, liturgicalClass },
      masses: [mass],
      shownMassNumber: null,
    } as unknown as MassPlan;
    return { day: () => day, plan: () => plan };
  };

  test('compte les mémoires sans titre et dit l’année non vérifiée', () => {
    const view = describeDay(createEngine(2051, 'Titulus'), data, '2051-12-26');
    expect(view).toEqual({
      date: '2051-12-26',
      dayOfWeek: 6,
      period: 'after-pentecost',
      isPeriodStart: false,
      title: 'Titulus',
      classNumber: 2,
      color: { color: 'violet', allowedColor: 'rose', parts: [] },
      commemorationTitles: ['Memoria'],
      untitledCommemorationCount: 1,
      masses: [
        {
          massNumber: 1,
          title: '',
          choice: null,
          classNumber: 2,
          color: null,
          isFullText: true,
          commemorationTitles: [],
          untitledCommemorationCount: 0,
        },
      ],
      shownMassNumber: null,
      isFeast: true,
      isVerifiedYear: false,
    });
  });

  test('sans gagnant : titre vide, pas d’erreur', () => {
    expect(describeDay(createEngine(2026, null), data, '2026-12-26').title).toBe('');
  });
});
