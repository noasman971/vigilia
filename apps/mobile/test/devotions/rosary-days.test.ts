// Mystères du jour : l'usage des quinze mystères, et le dimanche selon le temps (ADR 0012, point 4). Les lumineux, le jeudi,
// seulement si le réglage les demande.
import type { DayOfWeek, LiturgicalPeriodId } from '@vigilia/liturgy-engine';
import { expect, test } from 'vitest';
import { selectSeriesOfDay } from '../../src/devotions/rosary-days.ts';

const PERIODS: readonly LiturgicalPeriodId[] = [
  ...(['advent', 'christmas', 'epiphany', 'after-epiphany', 'septuagesima', 'lent', 'passion'] as const),
  ...(['holy-week', 'easter', 'ascension', 'pentecost-octave', 'after-pentecost'] as const),
];
const selectOn =
  (dayOfWeek: DayOfWeek, showsLuminous = false) =>
  (period: LiturgicalPeriodId) =>
    selectSeriesOfDay({ dayOfWeek, period }, showsLuminous);

test.each<[string, DayOfWeek, string]>([
  ['lundi', 1, 'joyful'],
  ['mardi', 2, 'sorrowful'],
  ['mercredi', 3, 'glorious'],
  ['jeudi', 4, 'joyful'],
  ['vendredi', 5, 'sorrowful'],
  ['samedi', 6, 'glorious'],
])('%s : les mêmes toute l’année', (_day, dayOfWeek, series) => {
  expect(new Set(PERIODS.map(selectOn(dayOfWeek)))).toEqual(new Set([series]));
});

test('le dimanche : joyeux de l’Avent au Carême, douloureux jusqu’à Pâques, glorieux ensuite', () => {
  expect(PERIODS.map(selectOn(0))).toEqual([
    ...['joyful', 'joyful', 'joyful', 'joyful', 'joyful'],
    ...['sorrowful', 'sorrowful', 'sorrowful'],
    ...['glorious', 'glorious', 'glorious', 'glorious'],
  ]);
});

test('le réglage des mystères lumineux ne change que le jeudi', () => {
  const week: readonly DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];
  for (const period of PERIODS) {
    const [without, withThem] = [false, true].map((shows) => week.map((day) => selectOn(day, shows)(period)));
    expect(without).not.toContain('luminous');
    expect(without?.[4]).toBe('joyful');
    expect(withThem).toEqual(without?.map((series, day) => (day === 4 ? 'luminous' : series)));
  }
});
