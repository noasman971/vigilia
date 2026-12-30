// Lectio du jour dans le cahier : l'endroit gardé, les versets, et ce qui passe au cahier à la fin.
import { describe, expect, it } from 'vitest';
import {
  addNote,
  changeDayLectio,
  EMPTY_DIARY,
  finishDayLectio,
  isDayLectioStarted,
  isNewLectio,
  markNote,
  parseDiary,
  readDayLectio,
  restartLectio,
  toggleDayVerse,
} from '../../src/companion/diary.ts';

const DATE = '2026-12-30';
const RESOLUTION = { id: 'n2', kind: 'Résolution', date: '30 décembre', text: 'Résolution inventée.' };

describe('lectio d’une date', () => {
  it('jamais ouverte, elle est au début', () => {
    const day = readDayLectio(EMPTY_DIARY, DATE);
    expect(day).toEqual({ stage: 0, kept: [], note: '', resolution: '', isPrayed: false });
    expect(isDayLectioStarted(day)).toBe(false);
  });
  it('garde l’endroit, sans toucher aux autres dates ni au plan', () => {
    const diary = changeDayLectio(changeDayLectio(EMPTY_DIARY, '2026-12-29', { stage: 1 }), DATE, {
      stage: 3,
    });
    expect(readDayLectio(diary, DATE).stage).toBe(3);
    expect(readDayLectio(diary, '2026-12-29').stage).toBe(1);
    expect(isDayLectioStarted(readDayLectio(diary, DATE))).toBe(true);
    expect(isNewLectio(diary)).toBe(true);
    // Recommencer le plan ne l'efface pas.
    expect(readDayLectio(restartLectio(diary), DATE).stage).toBe(3);
  });
  it('un verset touché se garde, touché encore il se laisse', () => {
    const kept = toggleDayVerse(toggleDayVerse(EMPTY_DIARY, DATE, 'lc|2|19'), DATE, 'lc|2|15');
    expect(readDayLectio(kept, DATE).kept).toEqual(['lc|2|19', 'lc|2|15']);
    expect(readDayLectio(toggleDayVerse(kept, DATE, 'lc|2|19'), DATE).kept).toEqual(['lc|2|15']);
  });
});

describe('fin', () => {
  const started = changeDayLectio(toggleDayVerse(EMPTY_DIARY, DATE, 'lc|2|19'), DATE, {
    ...{ stage: 4, note: 'Note inventée.', resolution: 'À moi.' },
  });
  it('les notes vont au cahier, la date est priée, le reste s’efface', () => {
    const note = { id: 'n1', kind: 'Note', date: '30 décembre', text: 'Titre : Note inventée.' };
    const done = finishDayLectio(started, DATE, [note, RESOLUTION]);
    expect(done.notebook.map(({ id }) => id)).toEqual(['n2', 'n1']);
    expect(readDayLectio(done, DATE)).toEqual({
      ...{ stage: 0, kept: [], note: '', resolution: '', isPrayed: true },
    });
    expect(isDayLectioStarted(readDayLectio(done, DATE))).toBe(false);
  });
  it('relue, elle n’écrit pas deux fois la même résolution ; tenue, elle peut se reprendre', () => {
    const once = addNote(EMPTY_DIARY, RESOLUTION);
    const again = { ...RESOLUTION, id: 'n3' };
    expect(finishDayLectio(once, DATE, [again]).notebook).toHaveLength(1);
    expect(finishDayLectio(markNote(once, 'n2', true), DATE, [again]).notebook).toHaveLength(2);
  });
});

it('un enregistrement d’avant, ou abîmé, se lit sans perdre le reste', () => {
  const { daily: _daily, ...former } = EMPTY_DIARY.lectio;
  expect(parseDiary({ lectio: former }).lectio.daily).toEqual({});
  const day = { stage: 2, kept: ['lc|2|19'], note: 'a', resolution: '', isPrayed: false };
  const stored = {
    ...EMPTY_DIARY.lectio,
    day: 12,
    daily: { [DATE]: day, x: { ...day, stage: 9 }, y: 'rien' },
  };
  expect(parseDiary({ lectio: stored }).lectio).toMatchObject({ day: 12, daily: { [DATE]: day } });
  expect(Object.keys(parseDiary({ lectio: stored }).lectio.daily)).toEqual([DATE]);
});
