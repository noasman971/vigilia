/** Contenu du site, tel que les vues le lisent : à la construction comme dans le navigateur. */
import type { CalendarDay } from './calendar-day.ts';
import type { MassLine } from './mass-lines.ts';

/** Pages du site, par leur chemin. Une page absente du site n'a aucun lien. */
export type PageName =
  | 'accueil'
  | 'messe'
  | 'missel'
  | 'calendrier'
  | 'prieres'
  | 'application'
  | 'dons'
  | 'confidentialite'
  | 'credits'
  | 'mentions-legales';

/** Titre de l'onglet de chaque page. */
export const PAGE_TITLES: Readonly<Record<PageName, string>> = {
  accueil: 'Vigilia, maquette du site',
  messe: 'Messe du jour, Vigilia',
  missel: 'Ordinaire de la messe, Vigilia',
  calendrier: 'Calendrier, Vigilia',
  prieres: 'Prières, Vigilia',
  application: 'L’application, Vigilia',
  dons: 'Soutenir, Vigilia',
  confidentialite: 'Confidentialité, Vigilia',
  credits: 'Crédits, Vigilia',
  'mentions-legales': 'Mentions légales, Vigilia',
};

/** Prière : titre, latin ou `null`, français, et parfois une précision. */
export type Prayer = readonly [title: string, latin: string | null, french: string, note?: string];

/** Textes qui ne viennent pas du moteur. Chacun peut manquer : `src/build/content-files.ts`. */
export type SiteTexts = {
  /** Titres français des jours, par date. */
  readonly titles: Readonly<Record<string, string>>;
  /** Verset du jour, par date : référence, français, latin. */
  readonly verses: Readonly<Record<string, readonly [reference: string, french: string, latin: string]>>;
  /** Saint du jour, par `MM-JJ` : nom, qui il est, sa vie. */
  readonly saints: Readonly<Record<string, readonly [name: string, who: string, life: string]>>;
  /** Référence de l'évangile, par date. */
  readonly gospels: Readonly<Record<string, string>>;
  readonly prayers: {
    readonly groupes: readonly (readonly [title: string, keys: readonly string[]])[];
    readonly textes: Readonly<Record<string, Prayer>>;
  };
  /** Chapelets : image (`img/<clé>.jpg`, sauf `rosaire`, dessiné), titre, description. */
  readonly rosaries: readonly (readonly [key: string, title: string, description: string])[];
};

/** Tout ce que lisent les vues, sauf les messes. */
export type SiteContent = SiteTexts & {
  /** Dossier où le site est servi, « / » le plus souvent. */
  readonly base: string;
  readonly pages: readonly PageName[];
  readonly days: readonly CalendarDay[];
  /** Fichiers servis sous `contenu/` : images, polices, missel. */
  readonly files: readonly string[];
};

/** Traduction d'une partie : référence ou `null`, puis texte. */
export type Translation = readonly [reference: string | null, text: string];

/** Une messe : le latin du moteur, et les traductions qui existent. */
export type SiteMass = {
  /** Date, puis numéro quand le jour a plusieurs messes : `2026-12-25-3`. */
  readonly id: string;
  /** Nom français, ou `null`. */
  readonly label: string | null;
  /** Nom de la messe chez le moteur (« missa prima »), ou `null`. */
  readonly choice: string | null;
  readonly title: string;
  readonly sections: readonly (readonly [name: string, lines: readonly MassLine[]])[];
  readonly french: Readonly<Record<string, Translation>>;
};

/** Langue d'un texte : les deux, latin, français. */
export type Language = 'both' | 'la' | 'fr';

/** Ce que l'on a choisi. Gardé en mémoire d'une page à l'autre, jamais sur l'appareil. */
export type SiteState = {
  /** Date de l'appareil. Elle peut être hors du calendrier. */
  readonly today: string;
  /** Jour montré, ou chaîne vide quand la date de l'appareil est hors du calendrier. */
  day: string;
  /** Messe choisie, ou chaîne vide. */
  massId: string;
  language: Language;
  fontSize: number;
  /** Écran de l'application montré à l'accueil. */
  screen: number;
  /** Mois montré par le calendrier. */
  month: string;
};

/** Vrai si le calendrier contient ce jour. */
export const hasDay = (content: SiteContent, date: string): boolean =>
  content.days.some((day) => day.date === date);

/** Vrai si le site contient la page. */
export const hasPage = (content: SiteContent, page: PageName): boolean => content.pages.includes(page);

/** Adresse d'une page : `linkTo(content, 'prieres', 'angelus')` donne « /prieres/angelus/ ». */
export const linkTo = (content: SiteContent, page: PageName, item = '', anchor = ''): string =>
  content.base +
  (page === 'accueil' ? '' : `${page}/`) +
  (item === '' ? '' : `${item}/`) +
  (anchor === '' ? '' : `#${anchor}`);

/** Adresse d'un fichier de contenu (`img/autel.webp`), ou `null` s'il manque. */
export const findFile = (content: SiteContent, file: string): string | null =>
  content.files.includes(file) ? `${content.base}contenu/${file}` : null;
