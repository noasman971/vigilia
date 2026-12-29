import { describe, expect, it } from 'vitest';
import { extractConfessio } from '../../src/churches/confessio-extract.ts';
import { readRows, type ConfessioRows } from '../../src/churches/confessio-rows.ts';

const id = (digit: string) =>
  `${digit.repeat(8)}-${digit.repeat(4)}-4${digit.repeat(3)}-8${digit.repeat(3)}-${digit.repeat(12)}`;
const church = (digit: string, name: string, more: object = {}) => ({
  ...{
    uuid: id(digit),
    name,
    latitude: 48.1234567,
    longitude: 2.5,
    address: '1  rue Neuve',
    zipcode: '28000',
  },
  ...{ city: 'Ville-Essai', parish_uuid: id('a'), is_active: true, ...more },
});
const scheduling = (events: readonly object[], sentences: readonly string[] = []) => ({
  ...{ uuid: id('e'), updated_at: '2026-12-20T10:00:00Z', website_uuid: id('b') },
  schedules_by_churches: [
    { church_uuid: id('1'), schedules: sentences.map((explanation) => ({ explanation })) },
  ],
  events_by_churches: [{ church_uuid: id('1'), events }],
});
const collect = (parts: Partial<Record<keyof ConfessioRows, readonly object[]>>): ConfessioRows => ({
  churches: readRows('churches', parts.churches ?? [church('1', 'Saint-Un')]).rows,
  parishes: readRows('parishes', [{ uuid: id('a'), website_uuid: id('b') }]).rows,
  websites: readRows('websites', [{ uuid: id('b'), home_url: 'https://paroisse.example' }]).rows,
  schedulings: readRows('schedulings', parts.schedulings ?? []).rows,
});
const extract = (parts: Parameters<typeof collect>[0]) =>
  extractConfessio(collect(parts), '2026-12-28T10:00:00.000Z', '2026-12-28');

describe('extractConfessio', () => {
  it('garde une église, ses phrases et ses dates à venir, comptées depuis le jour du relevé', () => {
    const events = [
      { start: '2027-01-02T10:30:00', end: '2027-01-02T11:00:00' },
      { start: '2026-12-28T17:00:00', end: null },
    ];
    const { churches } = extract({ schedulings: [scheduling(events, ['Le samedi de 10:30 à 11:00.'])] });
    expect(churches).toEqual({
      le: '2026-12-28',
      depuis: '2026-12-28T10:00:00.000Z',
      x: ['Le samedi de 10:30 à 11:00.'],
      s: [id('b')],
      e: [
        [
          ...['Saint-Un', '1 rue Neuve', '28000', 'Ville-Essai', 48.12346, 2.5, 'https://paroisse.example'],
          ...[id('1'), [0], [0, 1020, 0, 5, 630, 660], 0],
        ],
      ],
    });
  });

  it('un évènement passé n’entre pas ; une église qui n’a que du passé rejoint celles sans horaire', () => {
    const { churches, quiet } = extract({
      schedulings: [scheduling([{ start: '2026-12-27T17:00:00', end: '2026-12-27T18:00:00' }])],
    });
    expect(churches.e).toEqual([]);
    expect(quiet.tiles).toEqual([
      {
        u: ['https://paroisse.example'],
        e: [[id('1'), 'Saint-Un', '1 rue Neuve', '28000', 'Ville-Essai', 48.12346, 2.5, 0]],
      },
    ]);
  });

  it('garde aussi une église dont la paroisse n’a pas de site', () => {
    const { quiet } = extract({ churches: [church('1', 'Saint-Un', { parish_uuid: id('c') })] });
    expect(quiet.tiles).toEqual([{ u: [''], e: [expect.arrayContaining([id('1'), 'Saint-Un'])] }]);
  });

  it('met à part, même sans horaire, l’église d’une communauté traditionnelle ; celle de la FSSPX n’entre pas', () => {
    const churches = [
      church('1', 'Chapelle (FSSP)'),
      church('2', 'Prieuré FSSPX'),
      church('3', 'Saint-Trois'),
    ];
    const extracted = extract({ churches });
    expect(extracted.churches.e.map(([name]) => name)).toEqual(['Chapelle (FSSP)']);
    expect(extracted.quiet.names).toEqual([['Saint-Trois|Ville-Essai']]);
  });

  it('une fin à minuit se dit 24 h ; une fin un autre jour est inconnue', () => {
    const events = [
      { start: '2026-12-29T22:00:00', end: '2026-12-30T00:00:00' },
      { start: '2026-12-31T22:00:00', end: '2027-01-02T08:00:00' },
    ];
    expect(extract({ schedulings: [scheduling(events)] }).churches.e[0]?.[9]).toEqual([
      ...[1, 1320, 1440],
      ...[3, 1320, 0],
    ]);
  });

  it('écarte une église fermée, ou sans nom', () => {
    const churches = [church('1', 'Saint-Un', { is_active: false }), church('2', '  ')];
    const { quiet, towns } = extract({ churches });
    expect([quiet, towns]).toEqual([{ index: { b: [], p: '' }, tiles: [], names: [] }, []]);
  });

  it('compte les églises de chaque commune', () => {
    const churches = [
      church('1', 'Saint-Un'),
      church('2', 'Saint-Deux', { latitude: 48.2 }),
      church('3', 'Saint-Trois', { city: null }),
    ];
    expect(extract({ churches }).towns).toEqual(['Ville-Essai|28000|48.162|2.500|2']);
  });
});

describe('readRows', () => {
  it('laisse une ligne fausse, pas la page', () => {
    const wrong = church('2', 'Saint-Deux', { latitude: 'nord' });
    const { rows, ignored } = readRows('churches', [church('1', 'Saint-Un'), wrong, null]);
    expect([rows.map(({ name }) => name), ignored]).toEqual([['Saint-Un'], 2]);
    expect(() => readRows('churches', { detail: 'erreur' })).toThrow('une liste était attendue');
  });

  it('ne garde pas les courriels de contact', () => {
    const website = { uuid: id('b'), home_url: 'https://p.example', contact_emails: ['x@example.org'] };
    expect(readRows('websites', [website]).rows).toEqual([{ uuid: id('b'), home_url: 'https://p.example' }]);
  });
});
