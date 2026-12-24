/** Mots d'un jour du calendrier. Titres d'essai, sans rapport avec un vrai jour. */
import { describe, expect, test } from 'vitest';
import { nameCelebrationOf } from '../../../src/liturgy/celebration-name.ts';
import type { ColorView, DayView, MassSummary } from '../../../src/liturgy/day-view.ts';
import {
  describeColorAndClass,
  describeDayForReader,
  describeMassColors,
  describeMassCount,
  describePeriodStart,
  describeUntitledMemories,
  isProminentDay,
} from '../../../src/screens/calendar/day-words.ts';

const color = (name: ColorView['color'], other: Partial<ColorView> = {}): ColorView => ({
  color: name,
  allowedColor: null,
  parts: [],
  ...other,
});

const mass = (other: Partial<MassSummary> = {}): MassSummary => ({
  massNumber: 1,
  title: 'Titulus',
  choice: null,
  classNumber: 3,
  color: color('violet'),
  isFullText: false,
  commemorationTitles: [],
  untitledCommemorationCount: 0,
  ...other,
});

const day = (other: Partial<DayView> = {}): DayView => ({
  date: '2026-12-23',
  dayOfWeek: 3,
  period: 'advent',
  isPeriodStart: false,
  title: 'Titulus',
  classNumber: 3,
  color: color('violet'),
  commemorationTitles: [],
  untitledCommemorationCount: 0,
  masses: [mass()],
  shownMassNumber: 1,
  isFeast: false,
  isVerifiedYear: true,
  ...other,
});

test('ressortent les dimanches et la 1re classe, pas une fête de 2e classe', () => {
  expect(isProminentDay(day({ classNumber: 1 }))).toBe(true);
  expect(isProminentDay(day({ classNumber: 2, dayOfWeek: 0 }))).toBe(true);
  expect(isProminentDay(day({ classNumber: 2 }))).toBe(false);
});

test('le premier jour d’un temps se dit, à l’écran et au lecteur d’écran ; pas les autres', () => {
  expect(describePeriodStart(day())).toBeNull();
  const first = day({ date: '2026-11-29', dayOfWeek: 0, isPeriodStart: true });
  expect(describePeriodStart(first)).toBe('Début de l’Avent');
  const spoken = describeDayForReader({ date: first.date, view: first }, '2026-12-23');
  expect(spoken).toMatch(/^Dimanche 29 novembre, Début de l’Avent, Titulus, /);
});

test('couleur et classe, à l’écran et pour le lecteur d’écran', () => {
  expect(describeColorAndClass(day())).toEqual({
    written: 'Violet · 3ᵉ classe',
    spoken: 'Violet, troisième classe',
  });
  const rose = day({ classNumber: 1, color: color('violet', { allowedColor: 'rose' }) });
  expect(describeColorAndClass(rose).written).toBe('Violet ou rose · 1ʳᵉ classe');
  expect(describeColorAndClass(day({ color: null }))).toEqual({
    written: '3ᵉ classe',
    spoken: 'troisième classe',
  });
  expect(describeColorAndClass(day({ color: null, classNumber: null })).written).toBe('');
});

describe('couleur de la messe', () => {
  test('la même que l’office : rien à ajouter', () => {
    expect(describeMassColors(day())).toBeNull();
    expect(describeMassColors(day({ masses: [] }))).toBeNull();
    expect(describeMassColors(day({ masses: [mass({ color: null })] }))).toBeNull();
  });

  test('une autre couleur', () => {
    expect(describeMassColors(day({ masses: [mass({ color: color('red') })] }))).toBe('Messe : rouge');
    const two = [mass({ color: color('white') }), mass({ massNumber: 2, color: color('white') })];
    expect(describeMassColors(day({ masses: two }))).toBe('Messes : blanc');
  });

  test('une couleur qui change en route, chacune dite une fois', () => {
    const parts = [
      { part: 'liturgical-action', color: 'black' },
      { part: 'communion', color: 'violet' },
    ] as const;
    const friday = day({
      dayOfWeek: 5,
      masses: [mass({ isFullText: true, color: color('black', { parts }) })],
    });
    expect(describeMassColors(friday)).toBe('Action liturgique : noir puis violet');
  });
});

test('nom de la célébration, le Vendredi et le Samedi saints', () => {
  const masses = [mass({ isFullText: true })];
  expect(nameCelebrationOf(day())).toBe('Messe');
  expect(nameCelebrationOf(day({ dayOfWeek: 5, masses }))).toBe('Action liturgique');
  expect(nameCelebrationOf(day({ dayOfWeek: 6, masses }))).toBe('Vigile pascale');
});

test('nombre de messes', () => {
  expect(describeMassCount(day())).toBeNull();
  expect(describeMassCount(day({ masses: [mass(), mass()] }))).toBe('deux messes');
  expect(describeMassCount(day({ masses: [mass(), mass(), mass()] }))).toBe('trois messes');
});

test('mémoires sans titre : dites, jamais cachées', () => {
  expect(describeUntitledMemories(day())).toBeNull();
  expect(describeUntitledMemories(day({ untitledCommemorationCount: 1 }))).toBe(
    'Une mémoire, sans titre dans nos textes.',
  );
  expect(describeUntitledMemories(day({ untitledCommemorationCount: 2 }))).toMatch(/^2 mémoires/u);
});

describe('lecteur d’écran', () => {
  test('date, titre, couleur et classe en toutes lettres', () => {
    expect(describeDayForReader({ date: '2026-12-22', view: day({ dayOfWeek: 2 }) }, '2026-12-23')).toBe(
      'Mardi 22 décembre, Titulus, Violet, troisième classe',
    );
  });

  test('aujourd’hui, les mémoires, les messes, l’année non vérifiée', () => {
    const view = day({ commemorationTitles: ['Alter'], masses: [mass(), mass()], isVerifiedYear: false });
    expect(describeDayForReader({ date: '2026-12-23', view }, '2026-12-23')).toBe(
      'Aujourd’hui, Mercredi 23 décembre, Titulus, Violet, troisième classe, deux messes, Mémoire : Alter, ' +
        'Non vérifié pour cette année.',
    );
  });

  test('jour non calculé, titre absent', () => {
    expect(describeDayForReader({ date: '2026-12-22', view: null }, '2026-12-23')).toBe(
      'Mardi 22 décembre, Ce jour n’a pas pu être calculé.',
    );
    expect(describeDayForReader({ date: '2026-12-22', view: day({ title: '' }) }, '')).toContain(
      'Titre absent de nos textes.',
    );
  });
});
