/**
 * Page de relecture. Elle montre ce que le serveur donne et lui demande d'écrire ; les règles sont dans `page-logic.ts`.
 * Chaque texte entre par `textContent` : rien de ce que contient une série ne peut devenir du code.
 */
import type { DecisionRequest, ItemView, ReviewStatus, ReviewView, SeriesView } from '../contract.ts';
import {
  countByStatus,
  findNextToReview,
  findStart,
  listFiltered,
  readShortcut,
  type Action,
  type Filter,
} from './page-logic.ts';

const FILTER_NAMES: Readonly<Record<Filter, string>> = {
  toReview: 'À relire',
  reviewed: 'Relus',
  missing: 'Textes absents',
  all: 'Tous',
};
const STATUS_WORDS: Readonly<Record<ReviewStatus, string>> = {
  toReview: 'À relire',
  accepted: 'Accepté',
  corrected: 'Corrigé',
  missingFrench: 'Français absent',
  missingLatin: 'Latin absent de la base',
};
const RIGHTS_WORDS: Readonly<Record<SeriesView['source']['rightsStatus'], string>> = {
  libre: 'Libre de droits',
  licence_ouverte: 'Licence ouverte',
  a_clarifier: 'Droits à clarifier : ce français ne peut pas être publié',
  autorisation_requise: 'Autorisation nécessaire : ce français ne peut pas être publié sans elle',
};
const SIDE_WORDS = { latin: 'le latin', french: 'le français' } as const;

function find<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`Élément absent de la page : ${id}`);
  return element;
}
const box = (id: string): HTMLElement => find(id, HTMLElement);
const button = (id: string): HTMLButtonElement => find(id, HTMLButtonElement);

const reviewerInput = find('reviewer', HTMLInputElement);
const correctedInput = find('corrected', HTMLTextAreaElement);
const filterSelect = find('filter', HTMLSelectElement);

let series: SeriesView;
let items: ItemView[] = [];
let currentKey: string | null = null;
let isCorrecting = false;
let isSaving = false;
/** Vrai après un premier « Abandonner » sur une correction pas enregistrée. */
let isLossAccepted = false;
let openedAt = 0;

/** Le texte suivant s'ouvre seul : un double appui ne doit pas accepter un texte que personne n'a lu. */
const DOUBLE_PRESS_MS = 700;

function write(tag: string, text: string, className = ''): HTMLElement {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className !== '') element.className = className;
  return element;
}

const current = (): ItemView | undefined => items.find(({ key }) => key === currentKey);
const say = (message: string, isError = false): void => {
  box('notice').textContent = message;
  box('notice').classList.toggle('error', isError);
};
const readableDate = (date: string): string =>
  new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
const signatureOf = ({ reviewer, reviewedOn }: ReviewView): string =>
  `${reviewer}, le ${readableDate(reviewedOn)}`;

async function ask(path: string, body?: unknown): Promise<unknown> {
  const headers = { 'content-type': 'application/json' };
  let response: Response;
  try {
    response = await fetch(
      path,
      body === undefined ? {} : { method: 'POST', headers, body: JSON.stringify(body) },
    );
  } catch {
    throw new Error(
      'L’outil est arrêté : relancez-le, puis ouvrez la nouvelle adresse. Rien n’a été enregistré.',
    );
  }
  if (response.status === 204) return null;
  const answer: unknown = await response.json();
  if (!response.ok) throw new Error((answer as { message: string }).message);
  return answer;
}

function showProgress(): void {
  const { reviewed, toReview, missing } = countByStatus(items);
  const absent = missing === 0 ? '' : `, ${missing} sans texte à relire`;
  box('progress').textContent = `${reviewed} relu${reviewed > 1 ? 's' : ''}, ${toReview} à relire${absent}`;
}

function showFilters(): void {
  const counts = countByStatus(items);
  const chosen = filterSelect.value || 'toReview';
  filterSelect.replaceChildren(
    ...(Object.keys(FILTER_NAMES) as Filter[]).map(
      (filter) => new Option(`${FILTER_NAMES[filter]} (${counts[filter]})`, filter, false, filter === chosen),
    ),
  );
}

function showList(): void {
  const shown = listFiltered(items, filterSelect.value as Filter);
  box('empty-list').hidden = shown.length > 0;
  box('items').replaceChildren(
    ...shown.map((item) => {
      const line = document.createElement('li');
      const link = document.createElement('button');
      link.type = 'button';
      link.append(write('span', item.title), write('span', STATUS_WORDS[item.status], 'soft'));
      if (item.key === currentKey) link.setAttribute('aria-current', 'true');
      link.addEventListener('click', () => open(item.key));
      line.append(link);
      return line;
    }),
  );
  box('items').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
}

function showSource(): void {
  const { source } = series;
  const lines: [string, string | Node][] = [
    ['Titre', source.name],
    ['Auteurs', source.authors.join(' ; ')],
    ['Édition', source.edition],
    ['Droits', RIGHTS_WORDS[source.rightsStatus]],
  ];
  const link = document.createElement('a');
  Object.assign(link, { href: source.url, textContent: source.url, target: '_blank', rel: 'noreferrer' });
  lines.push(['Lien', link]);
  const page = current()?.page;
  if (page != null) lines.unshift(['Page', page]);
  box('source').replaceChildren(
    ...lines.flatMap(([name, value]) => {
      const description = document.createElement('dd');
      description.append(value);
      if (name === 'Droits' && !source.isPublishable) description.className = 'warning';
      return [write('dt', name), description];
    }),
  );
}

function showLatin({ latin }: ItemView): void {
  box('raw-latin').hidden = latin === null;
  box('raw-latin-text').textContent = latin?.raw ?? '';
  box('latin').lang = latin === null ? 'fr' : 'la';
  box('latin').replaceChildren(
    ...(latin === null
      ? [write('p', 'Latin absent de la base.', 'absent')]
      : latin.lines.map(({ kind, text }) => write('p', text, kind))),
  );
}

function showFrench({ french, review }: ItemView): void {
  const isAbsent = french === null;
  box('french').replaceChildren(write('p', french ?? 'Français absent.', isAbsent ? 'absent' : 'said'));
  box('corrected-text').textContent = review?.corrected ?? '';
  box('corrected-view').hidden = isCorrecting || review?.corrected == null;
}

function showStatus({ status, review, outdated }: ItemView): void {
  box('text-status').textContent =
    review === null ? STATUS_WORDS[status] : `${STATUS_WORDS[status]} par ${signatureOf(review)}`;
  box('text-status').className = `status ${status}`;
  box('outdated').hidden = outdated === null;
  if (outdated === null) return;
  const changed = outdated.changed.map((side) => SIDE_WORDS[side]).join(' et ');
  const verb = outdated.changed.length > 1 ? 'ont' : 'a';
  const lines = [
    write('p', `Relu par ${signatureOf(outdated)}, mais ${changed} ${verb} changé depuis : à relire.`),
  ];
  if (outdated.changed.includes('french'))
    lines.push(write('h3', 'Français lu alors'), write('p', outdated.french, 'said'));
  if (outdated.corrected !== null)
    lines.push(write('h3', 'Correction d’alors'), write('p', outdated.corrected, 'said'));
  box('outdated').replaceChildren(...lines);
}

function showActions(item: ItemView): void {
  const canDecide = item.french !== null && item.latin !== null;
  button('accept').disabled = !canDecide || item.review !== null;
  button('correct').disabled = !canDecide;
  button('withdraw').hidden = item.review === null;
  box('deciding').hidden = isCorrecting;
  box('correcting').hidden = !isCorrecting;
  box('correction').hidden = !isCorrecting;
}

function show(): void {
  showProgress();
  showFilters();
  showList();
  const item = current();
  if (item === undefined) return;
  box('text').hidden = false;
  box('text-title').textContent = item.title;
  box('text-place').textContent = item.place;
  showStatus(item);
  showLatin(item);
  showFrench(item);
  showSource();
  showActions(item);
}

const hasUnsavedWords = (): boolean => isCorrecting && correctedInput.value !== correctedInput.defaultValue;

function open(key: string): void {
  if (key === currentKey) return;
  if (hasUnsavedWords()) {
    say('Votre correction n’est pas enregistrée : enregistrez-la, ou abandonnez-la.', true);
    return;
  }
  isCorrecting = false;
  currentKey = key;
  openedAt = performance.now();
  say('');
  show();
  window.scrollTo({ top: 0 });
  // Écran étroit : le texte vient après la liste.
  if (box('text').getBoundingClientRect().top > window.innerHeight / 2) box('text').scrollIntoView();
  box('text').focus({ preventScroll: true });
  // Perdre sa place ne coûte rien : une panne ici ne doit pas gêner la lecture.
  ask('/api/reprise', { key }).catch(() => undefined);
}

function move(step: 1 | -1): void {
  const target = items[items.findIndex(({ key }) => key === currentKey) + step];
  if (target === undefined) say(step === 1 ? 'C’est le dernier texte.' : 'C’est le premier texte.');
  else open(target.key);
}

function startCorrection(): void {
  const item = current();
  if (item === undefined || button('correct').disabled) return;
  isCorrecting = true;
  isLossAccepted = false;
  correctedInput.defaultValue = item.review?.corrected ?? item.french ?? '';
  correctedInput.value = correctedInput.defaultValue;
  show();
  correctedInput.focus();
}

function cancelCorrection(): void {
  if (!isCorrecting) return;
  if (hasUnsavedWords() && !isLossAccepted) {
    isLossAccepted = true;
    say('Votre correction n’est pas enregistrée. Abandonnez une seconde fois pour la perdre.', true);
    return;
  }
  isCorrecting = false;
  say('');
  show();
  button('correct').focus();
}

type Decision = DecisionRequest extends infer T
  ? T extends unknown
    ? Omit<T, 'key' | 'reviewer'>
    : never
  : never;

async function decide(decision: Decision, done: string): Promise<void> {
  const item = current();
  if (item === undefined || isSaving) return;
  if (reviewerInput.value.trim() === '') {
    say('Écrivez d’abord votre nom, en haut : chaque relecture est signée.', true);
    reviewerInput.focus();
    return;
  }
  isSaving = true;
  try {
    const request = { ...decision, key: item.key, reviewer: reviewerInput.value };
    const updated = (await ask('/api/decision', request)) as ItemView;
    items = items.map((known) => (known.key === updated.key ? updated : known));
    isCorrecting = false;
    finishDecision(item, decision.decision === 'withdrawn', done);
  } catch (error) {
    say(error instanceof Error ? error.message : 'Erreur inconnue.', true);
  } finally {
    isSaving = false;
  }
}

/** Après une décision, le texte suivant s'ouvre seul ; après une annulation, on reste. */
function finishDecision(item: ItemView, stays: boolean, done: string): void {
  const next = stays ? null : findNextToReview(items, item.key);
  if (next !== null) open(next);
  else show();
  const isFinished = countByStatus(items).toReview === 0;
  say(isFinished ? `${done} La série est entièrement relue.` : `${done} « ${item.title} »`);
}

const accept = (): void => {
  if (button('accept').disabled || performance.now() - openedAt < DOUBLE_PRESS_MS) return;
  void decide({ decision: 'accepted' }, 'Accepté.');
};
const save = (): void => {
  if (isCorrecting)
    void decide({ decision: 'corrected', corrected: correctedInput.value }, 'Correction enregistrée.');
};

const ACTIONS: Readonly<Record<Action, () => void>> = {
  accept,
  correct: startCorrection,
  save,
  cancel: cancelCorrection,
  next: () => move(1),
  previous: () => move(-1),
};

function listen(): void {
  for (const [action, act] of Object.entries(ACTIONS)) button(action).addEventListener('click', act);
  button('withdraw').addEventListener(
    'click',
    () => void decide({ decision: 'withdrawn' }, 'Relecture annulée.'),
  );
  filterSelect.addEventListener('change', showList);
  correctedInput.addEventListener('input', () => {
    isLossAccepted = false;
  });
  box('correction').addEventListener('submit', (event) => event.preventDefault());
  document.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement;
    const isTyping = target.matches('input, textarea, select');
    const { key, ctrlKey, metaKey, altKey } = event;
    const action = event.repeat ? null : readShortcut({ key, ctrlKey, metaKey, altKey, isTyping });
    if (action === null || (isCorrecting && !isTyping)) return;
    event.preventDefault();
    ACTIONS[action]();
  });
  window.addEventListener('beforeunload', (event) => {
    if (hasUnsavedWords()) event.preventDefault();
  });
}

async function start(): Promise<void> {
  series = (await ask('/api/serie')) as SeriesView;
  items = [...series.items];
  box('series-title').textContent = series.title;
  document.title = `${series.title}, relecture`;
  reviewerInput.value = series.reviewer;
  listen();
  const first = findStart(items, series.place);
  showFilters();
  if (first !== null) open(first);
  if (series.reviewer === '') reviewerInput.focus();
}

start().catch((error: unknown) => say(error instanceof Error ? error.message : 'Erreur inconnue.', true));
