/** Boutons, liens et clavier du site. */
import { linkTo, type Language } from '../content/site-content.ts';
import { capitalize, describeFullDate, describeMonth } from '../content/wording.ts';
import { renderPhones } from '../views/home.ts';
import {
  announce,
  content,
  getElement,
  goTo,
  readRoute,
  redraw,
  selectDay,
  setMenuOpen,
  state,
  watchToday,
} from './page.ts';
import { closeSearch, openSearch } from './search.ts';

const FONT_SIZES = { min: 16, max: 30 } as const;
const main = getElement('contenu');
const menuButton = getElement('ham');

function changeFontSize(step: number): void {
  state.fontSize = Math.min(FONT_SIZES.max, Math.max(FONT_SIZES.min, state.fontSize + step));
  document.documentElement.style.setProperty('--fs', `${state.fontSize}px`);
}

function toggleSaint(button: HTMLElement): void {
  const isHidden = getElement('saint').toggleAttribute('hidden');
  button.setAttribute('aria-expanded', String(!isHidden));
}

function showScreen(screen: number): void {
  state.screen = screen;
  document
    .querySelectorAll('.ong button')
    .forEach((tab, index) => tab.setAttribute('aria-selected', String(index === screen)));
  const phones = document.querySelector('.tel');
  if (phones !== null) phones.innerHTML = renderPhones(content, screen);
}

/** Refait la page après un choix, et laisse le clavier où il était. */
async function redrawAt(selector: string): Promise<void> {
  await redraw();
  const button = main.querySelector<HTMLButtonElement>(`${selector}:not(:disabled)`);
  (button ?? main).focus({ preventScroll: true });
}

async function changeDay(date: string, selector: string): Promise<void> {
  selectDay(date);
  await redrawAt(selector);
  const title = main.querySelector('.jour h2, .mt h1, .fic h2')?.textContent ?? '';
  announce(`${capitalize(describeFullDate(date))} : ${title}`);
}

async function changeMonth(month: string, label: string): Promise<void> {
  state.month = month;
  await redrawAt(`[aria-label="${label}"]`);
  announce(describeMonth(month));
}

/** Jour d'un résultat de recherche : la page de la messe s'ouvre dessus. */
async function openDay(date: string): Promise<void> {
  closeSearch();
  selectDay(date);
  await redraw();
  await goTo(new URL(linkTo(content, 'messe'), location.href), { push: true });
}

function changeByStep(step: string): Promise<void> | undefined {
  const index = content.days.findIndex(({ date }) => date === state.day);
  const day = content.days[index + Number(step)];
  return day === undefined ? undefined : changeDay(day.date, `[data-step="${step}"]`);
}

/** Actions des boutons, par leur attribut `data-…`. */
const ACTIONS: Readonly<Record<string, (value: string, button: HTMLElement) => unknown>> = {
  step: (value) => changeByStep(value),
  day: (value, button) =>
    button.closest('#res') === null ? changeDay(value, `[data-day="${value}"]`) : openDay(value),
  mass: (value) => {
    state.massId = value;
    return redrawAt(`[data-mass="${value}"]`);
  },
  language: (value) => {
    state.language = value as Language;
    return redrawAt(`[data-language="${value}"]`);
  },
  month: (value, button) => changeMonth(value, button.getAttribute('aria-label') ?? ''),
  size: (value) => changeFontSize(Number(value)),
  screen: (value) => showScreen(Number(value)),
  saint: (_value, button) => toggleSaint(button),
};

function followLink(event: MouseEvent, link: HTMLAnchorElement): void {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const url = new URL(link.href);
  const isSkipLink = link.getAttribute('href') === '#contenu';
  // Une ancre de la page (« Au fil de la messe ») reste l'affaire du navigateur.
  if (!isSkipLink && (link.getAttribute('href')?.startsWith('#') || readRoute(url) === null)) return;
  event.preventDefault();
  if (isSkipLink) return main.focus();
  closeSearch();
  void goTo(url, { push: true });
}

function pressButton(button: HTMLButtonElement): void {
  if (button.id === 'ham') return setMenuOpen(button.getAttribute('aria-expanded') !== 'true');
  if (button.id === 'cher') return openSearch();
  if (button.id === 'fer') return closeSearch();
  const [name, value] = Object.entries(button.dataset)[0] ?? [];
  if (name !== undefined) ACTIONS[name]?.(value ?? '', button);
}

document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href]');
  if (link !== null) return followLink(event, link);
  const button = event.target.closest('button');
  if (button !== null) pressButton(button);
});

addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
    event.preventDefault();
    openSearch();
  } else if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    setMenuOpen(false);
    menuButton.focus();
  }
});

const TAB_STEPS: Readonly<Record<string, number>> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
};

/** Flèches entre les onglets des écrans, comme dans toute liste d'onglets. */
main.addEventListener('keydown', (event) => {
  const step = TAB_STEPS[event.key];
  const tabs = [...main.querySelectorAll<HTMLElement>('.ong [role=tab]')];
  const index = tabs.findIndex((tab) => tab === event.target);
  if (step === undefined || index < 0) return;
  event.preventDefault();
  const next = (index + step + tabs.length) % tabs.length;
  showScreen(next);
  tabs[next]?.focus();
});

addEventListener('popstate', () => void goTo(new URL(location.href), { push: false }));
watchToday();
await goTo(new URL(location.href), { push: false });
