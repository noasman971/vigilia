/** Ce que montre l'écran Calendrier, et ce que change chaque commande. Pur. */
import { readMonthOf } from './calendar-months.ts';

/** « À venir », « Mois », « Année ». */
export type CalendarView = 'upcoming' | 'month' | 'year';

export type CalendarState = {
  readonly view: CalendarView;
  /** Mois montré, « 2026-12 » : premier de la liste, grille, ou mois gardé pendant qu'on parcourt les années. */
  readonly month: string;
  /** Jour détaillé sous la grille, toujours dans `month`. */
  readonly chosenDate: string;
  /** Vrai : la liste s'ouvre sur aujourd'hui, pas sur le titre du mois. */
  readonly isOnToday: boolean;
  /** Augmente à chaque déplacement : la liste reprend du bon endroit, même deux fois vers le même mois. */
  readonly moveCount: number;
  /** Vrai après un déplacement, faux après un changement de vue : le lecteur d'écran suit le premier seul. */
  readonly hasMoved: boolean;
};

export type CalendarAction =
  /** `month` : mois à garder d'une vue à l'autre, celui que l'on voyait. */
  | {
      readonly type: 'show-view';
      readonly view: CalendarView;
      readonly month: string;
      readonly today: string;
    }
  | { readonly type: 'go-to-month'; readonly month: string; readonly today: string }
  | { readonly type: 'open-month'; readonly month: string; readonly today: string }
  | { readonly type: 'go-to-today'; readonly today: string }
  | { readonly type: 'choose-day'; readonly date: string };

/** Jour détaillé en arrivant dans un mois : aujourd'hui s'il y est, sinon le premier. */
const chooseDayIn = (month: string, today: string): string =>
  readMonthOf(today) === month ? today : `${month}-01`;

/** Le calendrier s'ouvre sur « À venir », à aujourd'hui. */
export function openCalendar(today: string): CalendarState {
  return {
    view: 'upcoming',
    month: readMonthOf(today),
    chosenDate: today,
    isOnToday: true,
    moveCount: 0,
    hasMoved: false,
  };
}

function goToMonth(state: CalendarState, month: string, today: string): CalendarState {
  return {
    ...state,
    month,
    chosenDate: chooseDayIn(month, today),
    isOnToday: false,
    moveCount: state.moveCount + 1,
    hasMoved: true,
  };
}

const goToToday = (state: CalendarState, today: string): CalendarState => ({
  ...goToMonth(state, readMonthOf(today), today),
  isOnToday: true,
});

function showView(
  state: CalendarState,
  { view, month, today }: Extract<CalendarAction, { type: 'show-view' }>,
): CalendarState {
  // Toucher « À venir » quand on y est déjà ramène à aujourd'hui, comme un onglet ramène en haut.
  if (view === state.view) return view === 'upcoming' ? goToToday(state, today) : state;
  const chosenDate = month === state.month ? state.chosenDate : chooseDayIn(month, today);
  return { ...state, view, month, chosenDate, isOnToday: month === readMonthOf(today), hasMoved: false };
}

/** Applique une commande. */
export function reduceCalendar(state: CalendarState, action: CalendarAction): CalendarState {
  switch (action.type) {
    case 'show-view':
      return showView(state, action);
    case 'go-to-month':
      return goToMonth(state, action.month, action.today);
    case 'open-month':
      return { ...goToMonth(state, action.month, action.today), view: 'month' };
    case 'go-to-today':
      return goToToday(state, action.today);
    case 'choose-day':
      return { ...state, chosenDate: action.date };
  }
}
