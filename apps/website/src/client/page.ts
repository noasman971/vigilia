/**
 * Pages dans le navigateur. Le site garde de vraies adresses : chaque page existe sans ce script. Avec lui,
 * un lien change le contenu sans recharger, et le jour, la langue et la taille choisis restent d'une page à
 * l'autre. Ils sont en mémoire seulement : rien n'est gardé ni envoyé.
 */
import { formatLocalDate, getMonthKey } from '../content/calendar-day.ts';
import {
  hasDay,
  hasPage,
  PAGE_TITLES,
  type PageName,
  type SiteContent,
  type SiteMass,
  type SiteState,
} from '../content/site-content.ts';
import { renderApplicationPage } from '../views/application.ts';
import { renderCalendar } from '../views/calendar.ts';
import { renderDonations } from '../views/donations.ts';
import { renderHome } from '../views/home.ts';
import { renderMass, selectMass } from '../views/mass.ts';
import { renderMissal } from '../views/missal.ts';
import { renderPrayer, renderPrayers } from '../views/prayers.ts';

/**
 * Élément de la page.
 * @throws {Error} si la page ne le contient pas.
 */
export function getElement<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`Élément absent de la page : ${id}.`);
  return element as T;
}

const main = getElement('contenu');
const base = document.documentElement.dataset.base ?? '/';

async function fetchFile(path: string): Promise<Response> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} : ${response.status}`);
  return response;
}

/** Contenu commun du site. */
export const content = (await fetchFile(`${base}donnees/site.json`)
  .then((response) => response.json())
  .catch((error: unknown) => {
    main.removeAttribute('data-live');
    throw error;
  })) as SiteContent;

const today = formatLocalDate(new Date());
const firstDay = hasDay(content, today) ? today : '';

/** Ce que l'on a choisi. */
export const state: SiteState = {
  today,
  day: firstDay,
  massId: '',
  language: 'both',
  fontSize: 20,
  screen: 0,
  month: getMonthKey(firstDay || (content.days[0]?.date ?? '')),
};

type Route = { readonly page: PageName; readonly item: string };
let route: Route | null = main.dataset.page
  ? { page: main.dataset.page as PageName, item: main.dataset.item ?? '' }
  : null;

/** Messes déjà lues, par mois. */
const loadedMasses = new Map<string, readonly SiteMass[]>();

async function loadMassesOfDay(): Promise<readonly SiteMass[]> {
  const { day } = state;
  if (day === '') return [];
  const month = getMonthKey(day);
  if (!loadedMasses.has(month)) {
    const response = await fetchFile(`${base}donnees/messes-${month}.json`);
    loadedMasses.set(month, (await response.json()) as SiteMass[]);
  }
  return (loadedMasses.get(month) ?? []).filter(({ id }) => id.startsWith(day));
}

/** Donne au missel, page à part, le jour montré. Il garde ses réglages dans le navigateur. */
async function prepareMissal(): Promise<void> {
  const mass = selectMass(await loadMassesOfDay(), state.massId);
  try {
    const settings = JSON.parse(localStorage.getItem('missel') ?? '{}') as Record<string, unknown>;
    if (mass !== undefined) settings['day'] = mass.id;
    settings['t'] = 'auto';
    localStorage.setItem('missel', JSON.stringify(settings));
  } catch {
    // Stockage refusé par le navigateur : le missel s'ouvre sur son propre jour.
  }
}

/** Texte d'une page que les vues ne savent pas écrire : lu dans la page elle-même. */
async function fetchPageText(page: PageName): Promise<string> {
  const html = await (await fetchFile(`${base}${page}/`)).text();
  return new DOMParser().parseFromString(html, 'text/html').getElementById('contenu')?.innerHTML ?? '';
}

async function renderRoute({ page, item }: Route): Promise<string> {
  if (page === 'accueil') {
    const masses = await loadMassesOfDay();
    return renderHome(content, state.day === '' ? null : state, masses);
  }
  if (page === 'messe') {
    const masses = await loadMassesOfDay();
    return renderMass(content, state, masses);
  }
  if (page === 'calendrier') return renderCalendar(content, state);
  if (page === 'application') return renderApplicationPage(content);
  if (page === 'dons') return renderDonations(content);
  if (page === 'prieres') {
    return item === '' ? renderPrayers(content) : renderPrayer(content, item, state.language);
  }
  if (page === 'missel') {
    await prepareMissal();
    return renderMissal(content);
  }
  return fetchPageText(page);
}

let lastDrawing = 0;

/** Écrit la page. Rend `false` si une autre l'a remplacée entre-temps. */
async function draw(next: Route): Promise<boolean> {
  const drawing = ++lastDrawing;
  const html = await renderRoute(next);
  if (drawing !== lastDrawing) return false;
  route = next;
  const color = content.days.find(({ date }) => date === state.day)?.color;
  if (color !== undefined) document.documentElement.dataset.day = color;
  main.innerHTML = html;
  main.removeAttribute('data-live');
  document.title = PAGE_TITLES[next.page];
  document.querySelector('footer')?.toggleAttribute('hidden', next.page === 'missel');
  for (const link of document.querySelectorAll<HTMLElement>('#nav a')) {
    if (link.dataset.nav === next.page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  return true;
}

/** Page d'une adresse du site, ou `null` si ce n'en est pas une. */
export function readRoute(url: URL): Route | null {
  if (url.origin !== location.origin || !url.pathname.startsWith(base)) return null;
  const [page = '', item = '', ...rest] = url.pathname.slice(base.length).split('/').filter(Boolean);
  const name = (page === '' ? 'accueil' : page) as PageName;
  if (!hasPage(content, name) || rest.length > 0) return null;
  if (item !== '' && (name !== 'prieres' || content.prayers.textes[item] === undefined)) return null;
  return { page: name, item };
}

/** Choisit un jour. */
export function selectDay(date: string): void {
  state.day = date;
  state.massId = '';
  state.month = getMonthKey(date);
}

export const setMenuOpen = (isOpen: boolean): void => {
  getElement('nav').classList.toggle('o', isOpen);
  getElement('ham').setAttribute('aria-expanded', String(isOpen));
};

/** Écrit la page si elle change. Le calendrier est toujours refait : son adresse peut nommer un jour. */
async function drawIfNew(next: Route): Promise<'drawn' | 'kept' | 'replaced'> {
  const isSame = route?.page === next.page && route.item === next.item && !main.hasAttribute('data-live');
  if (isSame && next.page !== 'calendrier') return 'kept';
  if (!(await draw(next))) return 'replaced';
  return isSame ? 'kept' : 'drawn';
}

/**
 * Montre une page.
 * @param options `push` : lien suivi, l'adresse entre dans l'historique et le clavier va à la page.
 */
export async function goTo(url: URL, options: { readonly push: boolean }): Promise<void> {
  const next = readRoute(url);
  if (next === null) {
    if (options.push) location.assign(url);
    else main.removeAttribute('data-live');
    return;
  }
  const asked = /^#j(\d{4}-\d\d-\d\d)$/.exec(url.hash)?.[1];
  if (next.page === 'calendrier' && asked !== undefined && hasDay(content, asked)) selectDay(asked);
  let result;
  try {
    result = await drawIfNew(next);
  } catch {
    // Contenu injoignable : le navigateur ouvre la page lui-même, ou garde sa forme sans JavaScript.
    if (options.push) location.assign(url);
    else main.removeAttribute('data-live');
    return;
  }
  if (result === 'replaced') return;
  if (options.push) history.pushState(null, '', url.pathname);
  setMenuOpen(false);
  const section = next.page === 'messe' ? document.getElementById(url.hash.slice(1)) : null;
  if (section !== null) return section.scrollIntoView();
  if (result === 'drawn') scrollTo({ top: 0, behavior: 'instant' });
  if (options.push) main.focus({ preventScroll: true });
}

/** Refait la page montrée, sans la faire défiler. */
export async function redraw(): Promise<void> {
  const top = scrollY;
  if (route !== null && (await draw(route))) scrollTo({ top, behavior: 'instant' });
}

/** Dit un changement aux lecteurs d'écran. */
export const announce = (text: string): void => {
  getElement('annonce').textContent = text;
};

/** Une page restée ouverte se recharge quand le jour a changé : « aujourd'hui » ne peut pas rester faux. */
export function watchToday(): void {
  const reloadIfStale = () => {
    if (!document.hidden && formatLocalDate(new Date()) !== today) location.reload();
  };
  document.addEventListener('visibilitychange', reloadIfStale);
  addEventListener('pageshow', reloadIfStale);
}
