/**
 * Parties d'une heure telles que la page les montre : celles du moteur, dans leur ordre. Trois choses seulement changent :
 * les nocturnes de Matines, une seule partie pour le moteur, en deviennent une chacun ; un titre que la base met en tête
 * du texte (« Hymnus », à Laudes) devient l'étiquette de sa partie ; et les heures que le Petit Office écrit en entier
 * retrouvent leurs parties, d'après leurs étiquettes. Aucun texte ne change de place. Pur.
 */
import type { HourPart, HourPartKey, OfficeHour } from '@vigilia/liturgy-engine';
import type { PartTitle } from '../../prayer-text/display-blocks.ts';
import { nameHourPart, nameNocturne } from './hour-part-names.ts';

/** Une partie de la page. */
export type PagePart = {
  /** Clé de la partie, ou « opening.2 » pour la deuxième de cette clé. */
  readonly id: string;
  readonly names: Omit<PartTitle, 'signLegend'>;
  /** Partie du moteur, sans le titre passé dans `names`. */
  readonly part: HourPart;
};

type NamedPart = Omit<PagePart, 'id'>;
type HourBlock = HourPart['blocks'][number];

/** Titres des nocturnes dans la base : « Ad Nocturnum » s'il est seul, sinon « Nocturnus I ». */
const NOCTURNE_TITLE = /^(?:Ad Nocturnum|Nocturnus [IV]+)$/;

const opensNocturne = ({ title }: HourBlock): boolean => title !== null && NOCTURNE_TITLE.test(title);

/** Blocs de chaque nocturne, titre en tête. */
function groupNocturnes(blocks: readonly HourBlock[]): HourBlock[][] {
  const groups: HourBlock[][] = [];
  for (const block of blocks) {
    const current = groups.at(-1);
    if (current === undefined || opensNocturne(block)) groups.push([block]);
    else current.push(block);
  }
  return groups;
}

/** Une partie par nocturne. Le premier garde aussi l'étiquette de l'ensemble (« Psalmi cum lectionibus »). */
function splitNocturnes(part: HourPart): NamedPart[] | null {
  if (part.key !== 'nocturns' || !part.blocks.some(opensNocturne)) return null;
  const groups = groupNocturnes(part.blocks);
  return groups.map(([first, ...others], index) => {
    const labels = [index === 0 ? part.title : null, first?.title ?? null];
    const latinTitle = labels.filter((label) => label !== null).join(', ');
    return {
      names: { title: nameNocturne(index, groups.length), titleLanguage: 'fr', latinTitle },
      part: { ...part, blocks: first === undefined ? [] : [{ ...first, title: null }, ...others] },
    };
  });
}

/** Une partie sans étiquette prend le titre de son texte, s'il n'en a qu'un. */
function adoptBlockTitle(part: HourPart): HourPart {
  const titled = part.blocks.filter(({ title }) => title !== null);
  const [only] = titled;
  if (part.title !== null || only === undefined || titled.length > 1) return part;
  const blocks = part.blocks.map((block) => (block === only ? { ...block, title: null } : block));
  return { ...part, title: only.title, blocks };
}

const HYMN_LABEL = 'Hymnus';
/** Parties que nomment les étiquettes des petites heures et de Complies, au Petit Office. */
const KEYS_OF_LABELS: Readonly<Record<string, HourPartKey>> = {
  Incipit: 'opening',
  [HYMN_LABEL]: 'hymn',
  Psalmi: 'psalmody',
  Capitulum: 'chapter',
  'Capitulum Versus': 'chapter',
  'Canticum: Nunc dimittis': 'gospel-canticle',
  Conclusio: 'conclusion',
  'Antiphona finalis B.M.V.': 'marian-antiphon',
};

/**
 * Partie d'une heure écrite en entier, rendue à son genre : elle a alors son nom français, et sa gravure. Ce qui précède
 * l'hymne sans étiquette est le début. Les heures du 2 novembre et des Jours saints n'ont pas ces étiquettes.
 */
function recognizePart(part: HourPart, next: HourPart | undefined): HourPart {
  if (part.key !== 'special') return part;
  if (part.title === null) return next?.title === HYMN_LABEL ? { ...part, key: 'opening' } : part;
  const key = KEYS_OF_LABELS[part.title];
  return key === undefined ? part : { ...part, key };
}

/** Parties de la page, dans l'ordre du texte, chacune avec son nom et son identifiant. */
export function listPageParts(parts: readonly HourPart[], hour: OfficeHour): PagePart[] {
  const named = parts.flatMap((source, index): NamedPart[] => {
    const nocturnes = splitNocturnes(source);
    if (nocturnes !== null) return nocturnes;
    const part = recognizePart(adoptBlockTitle(source), parts[index + 1]);
    const isContinued = parts.slice(0, index).some(({ key, title }) => key === part.key && title === null);
    return [{ names: nameHourPart(part, hour, { isContinued }), part }];
  });
  return named.map((entry, index) => {
    const { key } = entry.part;
    const rank = named.slice(0, index + 1).filter(({ part }) => part.key === key).length;
    return { id: rank === 1 ? key : `${key}.${rank}`, ...entry };
  });
}
