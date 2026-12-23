/** Ce que la messe omet, dit en une ligne courte à sa place. Pas de ligne : rien d'utile à dire. */
import type { MassOmission, MassPartKey, OmittedItem } from '@vigilia/liturgy-engine';

/** Parties que le moteur peut omettre, telles qu'elles se nomment au milieu de la phrase. */
const OMITTED_PART_NAMES: Partial<Readonly<Record<MassPartKey, string>>> = {
  'foot-of-the-altar': 'prières au bas de l’autel',
  gloria: 'Gloria',
  creed: 'Credo',
  'last-gospel': 'dernier Évangile',
  'leonine-prayers': 'prières de Léon XIII',
};

/** Messe dont la page parle. */
export type OmittingMass = {
  /** Dès la deuxième du jour, une autre messe peut dire ce que celle-ci omet (dernier Évangile de Noël). */
  readonly massNumber: number;
  /** Vrai : la page suit le jour du téléphone. Un autre jour, « aujourd'hui » serait faux. */
  readonly isToday: boolean;
};

const writeWhen = ({ massNumber, isToday }: OmittingMass): string =>
  isToday && massNumber === 1 ? 'aujourd’hui' : 'à cette messe';

/** Mots de la feuille des parties pour une partie omise. */
export const writeOmittedWords = (mass: OmittingMass): string => `pas ${writeWhen(mass)}`;

/**
 * À la place ordinaire du Gloria, quand il se dit dans la collecte (`liturgy/moved-gloria.ts`). Pas « après les
 * lectures » : la dernière vient encore après lui.
 */
export const MOVED_GLORIA_LINE = 'Le Gloria se dit plus loin, avant la dernière collecte.';

type LineWriter = (omission: MassOmission, when: string) => string | null;

const writeAbsence =
  (name: string): LineWriter =>
  (_omission, when) =>
    `Pas de ${name} ${when}.`;

const ITEM_LINES: Readonly<Record<Exclude<OmittedItem, 'part'>, LineWriter>> = {
  // La même messe peut les dire ailleurs : l'introït du dimanche de la Passion, la procession des Rameaux.
  'psalm-42': () => 'Pas de psaume 42 ici.',
  'gloria-patri': () => 'Pas de Gloria Patri ici.',
  // Quatre-Temps : il se dit plus loin, avant la dernière collecte.
  'dominus-vobiscum': () => 'Pas de Dominus vobiscum ici.',
  'gospel-dialogue': () => 'Pas de Dominus vobiscum avant la Passion.',
  'prayer-for-peace': writeAbsence('prière pour la paix'),
  // Une messe basse ne l'a jamais : le redire chaque jour n'apprendrait rien.
  'kiss-of-peace': (omission, when) =>
    omission.reason === 'rule' ? writeAbsence('baiser de paix')(omission, when) : null,
  'communion-of-the-faithful': () => 'Communion des fidèles : ce texte viendra plus tard.',
  blessing: writeAbsence('bénédiction'),
};

/**
 * Phrase d'une omission.
 * @param key Partie où elle est notée.
 * @param mass Messe montrée : la phrase parle d'aujourd'hui, ou de cette messe.
 * @returns `null` si l'omission ne se montre pas.
 */
export function writeOmissionLine(
  key: MassPartKey,
  omission: MassOmission,
  mass: OmittingMass,
): string | null {
  const when = writeWhen(mass);
  if (omission.item !== 'part') return ITEM_LINES[omission.item](omission, when);
  const name = OMITTED_PART_NAMES[key];
  return name === undefined ? `Cette partie ne se dit pas ${when}.` : writeAbsence(name)(omission, when);
}
