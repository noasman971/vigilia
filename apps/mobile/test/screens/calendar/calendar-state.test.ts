/** Commandes du calendrier : vues, mois, retour à aujourd'hui, jour choisi. */
import { describe, expect, test } from 'vitest';
import {
  openCalendar,
  reduceCalendar,
  type CalendarAction,
  type CalendarState,
} from '../../../src/screens/calendar/calendar-state.ts';

const TODAY = '2026-12-23';

const run = (...actions: readonly CalendarAction[]): CalendarState =>
  actions.reduce(reduceCalendar, openCalendar(TODAY));

const show = (view: CalendarState['view'], month = '2026-12'): CalendarAction => ({
  type: 'show-view',
  view,
  month,
  today: TODAY,
});
const goTo = (month: string): CalendarAction => ({ type: 'go-to-month', month, today: TODAY });

test('le calendrier s’ouvre sur « À venir », à aujourd’hui', () => {
  expect(run()).toEqual({
    view: 'upcoming',
    month: '2026-12',
    chosenDate: TODAY,
    isOnToday: true,
    moveCount: 0,
    hasMoved: false,
  });
});

describe('changer de mois', () => {
  test('la liste montre alors le titre du mois, même celui d’aujourd’hui', () => {
    expect(run(goTo('2027-01'))).toMatchObject({ month: '2027-01', isOnToday: false, moveCount: 1 });
    expect(run(goTo('2027-01'), goTo('2026-12'))).toMatchObject({ month: '2026-12', isOnToday: false });
  });

  test('le jour choisi est toujours dans le mois montré', () => {
    expect(run(goTo('2027-01')).chosenDate).toBe('2027-01-01');
    expect(run(goTo('2027-01'), goTo('2026-12')).chosenDate).toBe(TODAY);
  });

  test('« Année » ouvre la grille du mois touché', () => {
    const state = run(show('year'), { type: 'open-month', month: '2026-04', today: TODAY });
    expect(state).toMatchObject({ view: 'month', month: '2026-04', chosenDate: '2026-04-01' });
  });
});

describe('changer de vue', () => {
  test('le mois que l’on voyait est gardé', () => {
    expect(run(show('month', '2027-03'))).toMatchObject({
      view: 'month',
      month: '2027-03',
      chosenDate: '2027-03-01',
      isOnToday: false,
    });
  });

  test('le jour choisi est gardé quand le mois ne change pas', () => {
    const state = run(show('month'), { type: 'choose-day', date: '2026-12-08' }, show('year'), show('month'));
    expect(state).toMatchObject({ view: 'month', chosenDate: '2026-12-08' });
  });

  test('« À venir » reprend à aujourd’hui si le mois est le sien', () => {
    expect(run(show('month'), show('upcoming')).isOnToday).toBe(true);
    expect(run(show('month', '2027-03'), show('upcoming', '2027-03')).isOnToday).toBe(false);
  });

  test('toucher « À venir » une seconde fois ramène à aujourd’hui', () => {
    const state = run(goTo('2027-05'), show('upcoming', '2027-06'));
    expect(state).toMatchObject({ month: '2026-12', chosenDate: TODAY, isOnToday: true, moveCount: 2 });
  });

  test('toucher « Mois » une seconde fois ne change rien', () => {
    const before = run(show('month'), { type: 'choose-day', date: '2026-12-08' });
    expect(reduceCalendar(before, show('month'))).toBe(before);
  });
});

test('« Aujourd’hui » revient au mois et au jour, sans changer de vue', () => {
  const state = run(show('month'), goTo('2027-02'), { type: 'go-to-today', today: TODAY });
  expect(state).toMatchObject({ view: 'month', month: '2026-12', chosenDate: TODAY, isOnToday: true });
});

test('le lecteur d’écran suit un déplacement, pas un changement de vue', () => {
  expect(run(goTo('2027-01')).hasMoved).toBe(true);
  expect(run(goTo('2027-01'), show('month', '2027-01')).hasMoved).toBe(false);
});

test('« Aujourd’hui » deux fois de suite replace la liste', () => {
  const again: CalendarAction = { type: 'go-to-today', today: TODAY };
  expect(run(again, again).moveCount).toBe(2);
});
