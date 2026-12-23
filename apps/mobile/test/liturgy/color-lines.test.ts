import type { ColorPartId, LiturgicalColor } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { nameCelebration } from '../../src/liturgy/celebration-name.ts';
import { describeColorLines, describeColors, selectLampColor } from '../../src/liturgy/color-lines.ts';
import type { ColorView, DayView, MassSummary } from '../../src/liturgy/day-view.ts';

type PartList = readonly (readonly [ColorPartId, LiturgicalColor])[];

const view = (
  color: LiturgicalColor,
  parts: PartList = [],
  allowedColor: LiturgicalColor | null = null,
): ColorView => ({ color, allowedColor, parts: parts.map(([part, own]) => ({ part, color: own })) });

const mass = (color: ColorView | null, isFullText = false): MassSummary => ({
  massNumber: 1,
  title: '',
  choice: null,
  classNumber: 1,
  color,
  isFullText,
  commemorationTitles: [],
  untitledCommemorationCount: 0,
});

const day = (
  color: ColorView | null,
  masses: readonly MassSummary[],
  dayOfWeek: DayView['dayOfWeek'] = 0,
) => ({ color, masses, dayOfWeek });

const readLines = (input: Parameters<typeof describeColorLines>[0]) =>
  describeColorLines(input).map(({ color, text }) => [color, text]);

const GOOD_FRIDAY = view('black', [
  ['liturgical-action', 'black'],
  ['communion', 'violet'],
]);

const EASTER_VIGIL = view('violet', [
  ['rites-before-mass', 'violet'],
  ['exsultet', 'white'],
  ['baptismal-promises', 'white'],
  ['mass', 'white'],
]);

describe('describeColorLines', () => {
  test('une seule ligne si l’office et la messe ont la même couleur', () => {
    expect(readLines(day(view('violet'), [mass(view('violet'))]))).toEqual([['violet', 'Violet']]);
    expect(readLines(day(view('white'), [mass(view('white')), mass(view('white'))]))).toEqual([
      ['white', 'Blanc'],
    ]);
  });

  test('dit la couleur permise et la garde pour la pastille', () => {
    const rose = view('violet', [], 'rose');
    expect(describeColorLines(day(rose, [mass(rose)]))).toEqual([
      { color: 'violet', allowedColor: 'rose', text: 'Violet ou rose' },
    ]);
  });

  test('Vendredi saint : la phrase du cahier des écrans', () => {
    expect(readLines(day(view('violet'), [mass(GOOD_FRIDAY, true)], 5))).toEqual([
      ['violet', 'Office : violet'],
      ['black', 'Action liturgique : noir, puis violet à la communion'],
    ]);
  });

  test('vigile pascale : le blanc de chaque partie, sans « puis »', () => {
    expect(readLines(day(view('violet'), [mass(EASTER_VIGIL, true)], 6))).toEqual([
      ['violet', 'Office : violet'],
      ['violet', 'Vigile pascale : violet ; blanc à l’Exsultet, aux promesses du baptême et à la messe'],
    ]);
  });

  test('Rameaux : la procession, puis la messe', () => {
    const palms = view('violet', [
      ['blessing-and-procession', 'red'],
      ['mass', 'violet'],
    ]);
    expect(readLines(day(view('violet'), [mass(palms)]))).toEqual([
      ['violet', 'Office : violet'],
      ['red', 'Messe : rouge à la bénédiction et à la procession, puis violet'],
    ]);
  });

  test('vigile de la Pentecôte : l’office change à la messe', () => {
    const office = view('white', [
      ['hours-before-mass', 'white'],
      ['hours-from-mass', 'red'],
    ]);
    expect(readLines(day(office, [mass(view('red'))], 6))).toEqual([
      ['white', 'Office : blanc, puis rouge à partir de la messe'],
      ['red', 'Messe : rouge'],
    ]);
  });

  test('Jeudi saint : une ligne pour les deux messes, deux si elles diffèrent', () => {
    const office = view('violet');
    expect(readLines(day(office, [mass(view('white')), mass(view('white'))], 4))).toEqual([
      ['violet', 'Office : violet'],
      ['white', 'Messes : blanc'],
    ]);
    expect(readLines(day(office, [mass(view('white')), mass(view('red'))], 4))).toEqual([
      ['violet', 'Office : violet'],
      ['white', 'Messe 1 : blanc'],
      ['red', 'Messe 2 : rouge'],
    ]);
  });

  test('sans couleur calculée, ne rend rien plutôt que d’en inventer une', () => {
    expect(describeColorLines(day(null, [mass(null)]))).toEqual([]);
    expect(readLines(day(null, [mass(view('red'))]))).toEqual([['red', 'Messe : rouge']]);
  });
});

test('describeColors nomme la messe quand le sujet ne le fait pas', () => {
  const palms = view('violet', [
    ['blessing-and-procession', 'red'],
    ['mass', 'violet'],
  ]);
  expect(describeColors(palms, 'Office')).toBe(
    'rouge à la bénédiction et à la procession, puis violet à la messe',
  );
});

test('nameCelebration ne change de nom que pour les deux textes continus', () => {
  expect(nameCelebration(null, 5)).toBe('Messe');
  expect(nameCelebration({ isFullText: false }, 5)).toBe('Messe');
  expect(nameCelebration({ isFullText: true }, 5)).toBe('Action liturgique');
  expect(nameCelebration({ isFullText: true }, 6)).toBe('Vigile pascale');
});

describe('selectLampColor', () => {
  test('la couleur du jour', () => {
    expect(selectLampColor(day(view('violet', [], 'rose'), [mass(view('violet', [], 'rose'))]))).toBe(
      'violet',
    );
    expect(selectLampColor(day(view('violet'), [mass(view('white'))]))).toBe('violet');
  });

  test('noire pour les défunts ; violette le Vendredi saint, comme son office', () => {
    expect(selectLampColor(day(view('black'), [mass(view('black'))]))).toBe('black');
    expect(selectLampColor(day(view('violet'), [mass(GOOD_FRIDAY, true)], 5))).toBe('violet');
  });

  test('aucune couleur sans calcul', () => {
    expect(selectLampColor(day(null, [mass(null)]))).toBeNull();
  });
});
