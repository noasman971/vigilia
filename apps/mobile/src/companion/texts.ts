/**
 * Textes qui accompagnent la messe et la Bible : prières en français, examen, saints, lectio divina, commentaires. Ils sont
 * dans la bibliothèque, un document par nom. Une bibliothèque sans eux rend `null` : l'écran qui en vit n'est pas proposé.
 *
 * Un document fait par plusieurs sources peut n'avoir que la part de l'une d'elles (docs/sources-et-droits.md).
 */
import type { MysterySeries } from '../devotions/rosary-steps.ts';
import type { GravureName } from '../gravures/gravure-names.ts';
import type { BookId, Library } from '../library/library-types.ts';
import { isRecord } from '../preferences/stored-json.ts';

export type CompanionPrayer = {
  readonly id: string;
  readonly title: string;
  /** Vides si la prière n'a pas ce texte. */
  readonly latin: string;
  readonly french: string;
  readonly note: string;
};

export type Saint = {
  /** « 12-26 ». */
  readonly day: string;
  readonly name: string;
  readonly detail: string;
  readonly life: string;
};

export type ShelfBook = {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly color: string;
  readonly text: string;
};

/** Prières d'un moment : celles qu'on dit, puis celles qu'on peut ajouter. */
export type MomentPrayers = readonly [main: readonly string[], more: readonly string[]];

export type Devotions = {
  readonly prayers: readonly CompanionPrayer[];
  readonly morning: MomentPrayers;
  readonly evening: MomentPrayers;
  readonly groups: readonly { readonly title: string; readonly ids: readonly string[] }[];
  readonly saints: readonly Saint[];
  readonly shelf: readonly ShelfBook[];
};

/** Matière habituelle d'une faute. */
export type Matter = 'grave' | 'light' | 'depends';

export type ExaminationSection = {
  readonly id: string;
  /** « IV ». */
  readonly mark: string;
  readonly title: string;
  readonly questions: readonly { readonly matter: Matter; readonly text: string }[];
};

export type Examination = {
  readonly parts: readonly {
    readonly title: string;
    readonly text: string;
    readonly sections: readonly ExaminationSection[];
  }[];
  readonly counsels: readonly { readonly title: string; readonly text: string }[];
};

/** Chapitres d'un livre, du premier au dernier. */
export type Passage = { readonly book: BookId; readonly first: number; readonly last: number };

export type LectioPlan = {
  readonly days: readonly {
    /** Ancien Testament, puis un chapitre du Nouveau. */
    readonly passages: readonly Passage[];
    readonly gravure: string;
    readonly minutes: number;
  }[];
  /** Gravure d'un chapitre, par « livre|chapitre ». */
  readonly scenes: Readonly<Record<string, { readonly gravure: string; readonly title: string }>>;
};

export type LectioScenes = LectioPlan['scenes'];

/** Un pas d'un chapelet : ce qu'on dit, et le grain allumé. */
export type RosaryBeadStep = {
  readonly title: string;
  /** « 3ᵉ mystère : La Nativité ». Vide : rien. */
  readonly place: string;
  /** Prières à la suite : la clé d'une prière de `Devotions`, ou son texte même. */
  readonly prayers: readonly string[];
  readonly count: { readonly rank: number; readonly of: number } | null;
  readonly bead: number;
  /** Rang du mystère dont c'est la page, avant sa dizaine. */
  readonly mystery: number | null;
};

/** Grains (`x` la croix, `g` un gros, `p` un petit, `m` la médaille), et les pas. */
export type BeadChain = { readonly beads: string; readonly steps: readonly RosaryBeadStep[] };

export type RosarySeries = MysterySeries;

export type CompanionRosary = {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  /** Grains entre la croix et la médaille. */
  readonly pendant: number;
  /** Un chapelet sans mystères n'a que `joyful`. */
  readonly series: { readonly joyful: BeadChain } & Readonly<Partial<Record<RosarySeries, BeadChain>>>;
};

export type CompanionMystery = {
  readonly name: string;
  readonly fruit: string;
  readonly passage: readonly string[];
  readonly reference: string;
  readonly paragraphs: readonly string[];
};

export type Rosaries = {
  /** Cinq mystères par série. Un mystère sans passage ni méditation n'a que son nom. */
  readonly mysteries: Readonly<Partial<Record<RosarySeries, readonly CompanionMystery[]>>>;
  readonly rosaries: readonly CompanionRosary[];
};

export type DayWords = {
  /** Premier jour de `names`, `2026-11-29`. */
  readonly first: string;
  /** Nom français de chaque jour, à la suite. */
  readonly names: readonly string[];
  readonly verses: Readonly<
    Record<string, { readonly reference: string; readonly french: string; readonly latin: string }>
  >;
  readonly gospels: Readonly<
    Record<
      string,
      {
        readonly book: BookId;
        readonly chapter: number;
        readonly verse: number;
        readonly reference: string;
        readonly french: string;
      }
    >
  >;
};

/** Paragraphe d'un commentaire : son auteur et son ouvrage si ce sont les Pères, puis le texte. */
export type CommentaryNote =
  readonly [author: string, work: string, text: string] | readonly [string, string];

export type CommentaryBook = {
  readonly introduction: readonly string[];
  readonly notes: unknown;
  /** Sommaire de chaque chapitre, par numéro. */
  readonly titles: Readonly<Record<string, string>>;
};

export type CommentaryChapter = Readonly<Record<string, readonly CommentaryNote[]>>;

const read = <T>(library: Library | null, name: string, key: string): T | null => {
  const document = library?.readDocument(name) ?? null;
  return isRecord(document) && key in document ? (document as T) : null;
};

/** Un document que plusieurs sources font ensemble : chaque part peut manquer. */
function readParts<T>(library: Library | null, name: string): Partial<T> | null {
  const document = library?.readDocument(name) ?? null;
  return isRecord(document) ? (document as Partial<T>) : null;
}

export const readDevotions = (library: Library | null) => readParts<Devotions>(library, 'devotions');
export const readExamination = (library: Library | null) =>
  read<Examination>(library, 'examination', 'parts');
/**
 * Plan de lectio divina et gravures des chapitres, tels qu'ils sont dans la bibliothèque, sans contrôle. Un écran prend le
 * plan par `getLectioPlan` (`lectio-plan.ts`), qui les contrôle.
 */
export function readLectioDocument(library: Library): { readonly days?: unknown; readonly scenes?: unknown } {
  const document = library.readDocument('lectio');
  return isRecord(document) ? document : {};
}
export const readRosaries = (library: Library | null) => readParts<Rosaries>(library, 'rosaries');
export const readDayWords = (library: Library | null) => read<DayWords>(library, 'days', 'names');

const DAY_LENGTH = 86_400_000;

/** Nom français d'un jour, ou `null` hors de l'année connue. */
export function nameDay(words: DayWords | null, date: string): string | null {
  if (words === null) return null;
  const index = Math.round((Date.parse(`${date}T00:00Z`) - Date.parse(`${words.first}T00:00Z`)) / DAY_LENGTH);
  return words.names[index] ?? null;
}

/** Vrai : le latin et le français sont là, on choisit lequel montrer. */
export const hasTwoTongues = ({ latin, french }: Pick<CompanionPrayer, 'latin' | 'french'>): boolean =>
  latin !== '' && french !== '';

export const findPrayer = (devotions: Devotions | null, id: string): CompanionPrayer | null =>
  devotions?.prayers.find((prayer) => prayer.id === id) ?? null;

/** Nom d'une gravure de la bibliothèque dans l'app : les planches de Doré y ont un nom plus long. */
export const toGravure = (name: string, isKnown: (name: string) => name is GravureName): GravureName => {
  const plate = /^d(\d+)$/.exec(name);
  const known = plate === null ? name : `dore-${plate[1]}`;
  return isKnown(known) ? known : 'livres';
};
