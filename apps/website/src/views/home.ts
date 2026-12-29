/** Accueil. Sans jour choisi (page construite, date hors du calendrier), les parties du jour manquent. */
import { selectUpcomingFirstClass, type CalendarDay } from '../content/calendar-day.ts';
import {
  findFile,
  hasDay,
  hasPage,
  linkTo,
  type SiteContent,
  type SiteMass,
  type SiteState,
} from '../content/site-content.ts';
import {
  capitalize,
  describeClass,
  describeColor,
  describeDate,
  describeFullDate,
} from '../content/wording.ts';
import {
  ENGRAVING_BY_COLOR,
  escapeText,
  paintSwatch,
  renderColor,
  renderDayTitle,
  renderEngraving,
  when,
} from './html.ts';
import { renderQuestions, renderRosaryCards } from './shared.ts';

/** Écrans de l'application : fichier `img/app-<clé>.jpg`, titre, description. */
export const SCREENS = [
  [
    'accueil',
    'Le jour',
    'La prière du moment, l’évangile, le saint et la messe, à la couleur liturgique du jour.',
  ],
  [
    'messe',
    'La messe',
    'L’ordinaire et le propre au fil du texte, avec les gestes, les notes et les gravures d’un missel.',
  ],
  [
    'bible',
    'La Bible',
    'La Vulgate et deux traductions, avec les Pères et saint Thomas. Chercher, surligner, annoter.',
  ],
  ['confession', 'La confession', 'L’examen de conscience, le déroulement pas à pas et un carnet chiffré.'],
  ['chapelet', 'Le chapelet', 'Quatre chapelets, grain par grain, avec les mystères du jour.'],
] as const;

const PROMISES = [
  ['Gratuite', 'Rien de verrouillé, aucun achat, aucune publicité.'],
  ['Hors ligne', 'Tout ce qui sert à prier marche sans réseau.'],
  ['Sans compte', 'Aucune inscription, aucun mot de passe.'],
  ['Code ouvert', 'Chacun peut lire le code et vérifier les sources.'],
] as const;

function renderHero(content: SiteContent, day: CalendarDay | undefined): string {
  const buttons = [
    when(
      hasPage(content, 'messe'),
      `<a class="bt p" href="${linkTo(content, 'messe')}">Lire la messe du jour</a>`,
    ),
    when(
      hasPage(content, 'application'),
      `<a class="bt" href="${linkTo(content, 'application')}">Découvrir l’application</a>`,
    ),
  ];
  return `<section class="b hero"><div><h1>La messe et l’office de 1962, jour après jour</h1><p>Vigilia réunit le missel, le bréviaire, la Bible et les prières de toujours. Gratuite, hors ligne, sans compte.</p><div class="row">${buttons.join('')}</div></div>${renderEngraving(content, ENGRAVING_BY_COLOR[day?.color ?? 'violet'])}</section>`;
}

/** Bande du jour, avec ses deux flèches. */
function renderDayBand(content: SiteContent, day: CalendarDay): string {
  const isFirst = day === content.days[0];
  const isLast = day === content.days.at(-1);
  return `<section class="b jour" aria-label="Le jour"><button data-step="-1" aria-label="Jour précédent"${when(isFirst, ' disabled')}>‹</button><div><h2>${renderDayTitle(content, day)}</h2><p>${capitalize(describeFullDate(day.date))}. ${capitalize(describeClass(day.classNumber))} ${renderColor(day.color)}</p></div><button data-step="1" aria-label="Jour suivant"${when(isLast, ' disabled')}>›</button></section>`;
}

/** Parole du jour : un verset de l'évangile en français, ou l'introït en latin. */
function renderVerse(
  content: SiteContent,
  state: SiteState,
  day: CalendarDay,
  mass: SiteMass | undefined,
): string {
  const verse = content.verses[day.date];
  if (verse !== undefined) {
    return `<div><blockquote><p>« ${escapeText(verse[1])} »</p></blockquote><p class="s">${escapeText(verse[0])}, évangile du jour</p>${when(
      hasPage(content, 'messe'),
      `<a class="li" href="${linkTo(content, 'messe', '', 'evangelium')}">Lire tout l’évangile</a>`,
    )}</div>`;
  }
  const introit = mass?.sections.find(([name]) => name === 'Introitus')?.[1] ?? [];
  const text = introit.find(([kind]) => kind === 't')?.[1];
  const reference = introit.find(([kind]) => kind === 'ref')?.[1];
  const quote =
    text === undefined
      ? `<h2 lang="la">${escapeText(day.title)}</h2>`
      : `<blockquote><p lang="la">${escapeText(text)}</p></blockquote><p class="s">${reference === undefined ? 'Introït' : `<span lang="la">${escapeText(reference)}</span>, introït`} du jour</p>`;
  return `<div>${quote}${when(hasDay(content, state.today) && state.day !== state.today, `<button class="li" data-day="${state.today}">Revenir à aujourd’hui</button>`)}</div>`;
}

function renderDayLinks(content: SiteContent, day: CalendarDay): string {
  const gospel = content.gospels[day.date];
  const saint = content.saints[day.date.slice(5)];
  const link = (url: string, title: string, text: string) =>
    `<li><a href="${url}"><b>${title}</b><span class="s">${text}</span></a></li>`;
  const items = [
    when(
      hasPage(content, 'messe'),
      link(
        linkTo(content, 'messe'),
        'Messe du jour',
        gospel === undefined ? 'Le propre du jour' : `Le propre complet. Évangile : ${escapeText(gospel)}`,
      ),
    ),
    saint === undefined
      ? ''
      : `<li><button data-saint aria-expanded="false" aria-controls="saint"><b>${escapeText(saint[0])}</b><span class="s">${escapeText(saint[1])}</span></button><p id="saint" hidden>${escapeText(saint[2])}</p></li>`,
    when(
      hasPage(content, 'missel'),
      link(
        linkTo(content, 'missel'),
        'L’ordinaire de la messe',
        'Le missel entier, avec les gestes et les gravures',
      ),
    ),
    when(
      content.prayers.textes['angelus'] !== undefined,
      link(linkTo(content, 'prieres', 'angelus'), 'L’Angélus', 'Matin, midi et soir'),
    ),
  ].join('');
  return when(items !== '', `<ul class="lst">${items}</ul>`);
}

/** Les deux téléphones : l'écran choisi, et le suivant derrière lui. */
export function renderPhones(content: SiteContent, screen: number): string {
  const [current, next] = [SCREENS[screen], SCREENS[(screen + 1) % SCREENS.length]];
  const [front, back] = [current, next].map((item) => findFile(content, `img/app-${item?.[0]}.jpg`) ?? null);
  if (front === null || back === null) return '';
  return `<img src="${front}" alt="Écran « ${current?.[1]} » de l’application" width="585" height="1266"><img src="${back}" alt="" width="585" height="1266">`;
}

function renderApplication(content: SiteContent, screen: number): string {
  const phones = renderPhones(content, screen);
  const tabs = SCREENS.map(
    ([key, title, text], index) =>
      `<button role="tab" id="onglet-${key}" aria-selected="${index === screen}"${when(phones !== '', ' aria-controls="tel"')} data-screen="${index}"><b>${title}</b><span>${text}</span></button>`,
  );
  return `<section class="b app" id="app"><div><h2>Tout un missel dans la poche</h2><p class="s" style="margin-top:12px">En construction, pour iPhone et Android.</p><div class="ong" role="tablist" aria-orientation="vertical" aria-label="Écrans de l’application">${tabs.join('')}</div></div>${when(phones !== '', `<div class="tel" id="tel" role="tabpanel" aria-label="Écran choisi">${phones}</div>`)}</section>`;
}

function renderRosaries(content: SiteContent): string {
  const all = when(
    hasPage(content, 'prieres'),
    `<a class="li" href="${linkTo(content, 'prieres')}">Toutes les prières</a>`,
  );
  return when(
    content.rosaries.length > 0,
    `<section class="b"><div class="tete"><h2>Prier le chapelet</h2>${all}</div>${renderRosaryCards(content)}</section>`,
  );
}

/** Cinq prochains jours de première classe, après le jour montré. */
function renderFeasts(content: SiteContent, day: CalendarDay): string {
  const feasts = selectUpcomingFirstClass(content.days, day.date, 5);
  const color = feasts[0]?.color ?? 'white';
  const items = feasts.map(
    (feast) =>
      `<li><a href="${linkTo(content, 'calendrier', '', `j${feast.date}`)}"><span class="pt" style="${paintSwatch(feast.color)}" title="${describeColor(feast.color)}"></span><b>${renderDayTitle(content, feast)}</b><span class="s">${describeDate(feast.date)}</span></a></li>`,
  );
  return when(
    feasts.length > 0,
    `<section class="b fet"><div class="im" style="--c:var(--day-${color})">${renderEngraving(content, ENGRAVING_BY_COLOR[color], { isLazy: true })}</div><div><h2>Prochains jours de première classe</h2><ul class="lst" style="margin-top:20px">${items.join('')}</ul><a class="li" style="margin-top:12px" href="${linkTo(content, 'calendrier')}">Voir tout le calendrier</a></div></section>`,
  );
}

const renderDonations = (content: SiteContent): string =>
  `<section class="b don"><div><h2>Vigilia vit de dons</h2><p style="margin:14px 0 24px">Pas de publicité, pas d’abonnement. Les dons ne sont pas encore ouverts.</p><a class="bt" href="${linkTo(content, 'dons')}">Comment soutenir</a></div>${renderEngraving(content, 'croix', { alt: 'Le Christ en croix, avec Marie, Jean et Madeleine', isLazy: true })}</section>`;

/**
 * Accueil.
 * @param state Ce que l'on a choisi, ou `null` sans jour à montrer.
 * @param masses Messes du jour montré.
 */
export function renderHome(
  content: SiteContent,
  state: SiteState | null,
  masses: readonly SiteMass[] = [],
): string {
  const day = content.days.find(({ date }) => date === state?.day);
  const forDay =
    day === undefined || state === null
      ? ''
      : `${renderDayBand(content, day)}<section class="b auj">${renderVerse(content, state, day, masses.at(-1))}${renderDayLinks(content, day)}</section>`;
  const promises = PROMISES.map(([title, text]) => `<div><h3>${title}</h3><p>${text}</p></div>`).join('');
  return [
    renderHero(content, day),
    forDay,
    renderApplication(content, state?.screen ?? 0),
    renderRosaries(content),
    `<section class="b pro">${promises}</section>`,
    when(day !== undefined, day === undefined ? '' : renderFeasts(content, day)),
    renderQuestions(true),
    renderDonations(content),
  ].join('');
}
