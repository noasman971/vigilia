/**
 * Sortie `--json` (ADR 0008, section 9) : `LiturgicalDay` pour `day` ; pour `mass`, le plan du jour
 * (`MassPlan`) et les messes composées (`ComposedMass`), car les propres seuls n'ont ni la couleur, ni
 * le Gloria, ni le Credo, ni la préface (précision du lot P16). Dates en « AAAA-MM-JJ » ; une `Map`
 * devient un objet. `--structure` ôte le texte de chaque section et de chaque partie ajoutée, et garde
 * leurs sources.
 *
 * `hour` (ADR 0010, lot L17) : l'heure composée (`ComposedHour`), et ce qui lui manque, dit d'abord (`isComplete`).
 */
import {
  formatCivilDate,
  type CivilDate,
  type ComposedHour,
  type ComposedMass,
  type ComposedPart,
  type ComposedSection,
  type HourItem,
  type MassPlan,
} from '@vigilia/liturgy-engine';
import { assessHourCompleteness } from './hour-completeness.ts';

/** Vrai pour une date civile : exactement `year`, `month`, `day`, entiers. */
function isCivilDate(value: unknown): value is CivilDate {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const keys = Object.keys(value).sort();
  if (keys.join(',') !== 'day,month,year') return false;
  return Object.values(value).every((field) => Number.isInteger(field));
}

/** Remplaçant de `JSON.stringify` : date civile en texte, `Map` en objet (ou en paires si une clé n'est pas un texte). */
function replaceForJson(_key: string, value: unknown): unknown {
  if (isCivilDate(value)) return formatCivilDate(value);
  if (value instanceof Map) {
    const entries = [...value.entries()];
    return entries.every(([key]) => typeof key === 'string') ? Object.fromEntries(entries) : entries;
  }
  return value;
}

/**
 * JSON indenté, terminé par un saut de ligne.
 * @param value Valeur à écrire.
 */
export function formatJson(value: unknown): string {
  return `${JSON.stringify(value, replaceForJson, 2)}\n`;
}

/** Section, ou partie ajoutée, sans son texte. */
const omitText = ({ section, sources }: ComposedSection | ComposedPart) => ({ section, sources });

/** Messe composée sans les textes (`--structure`). */
function omitTexts(composed: ComposedMass) {
  const { prelude, sections, postMissam } = composed;
  return {
    ...composed,
    prelude: prelude === null ? null : omitText(prelude),
    sections: sections.map(omitText),
    postMissam: postMissam === null ? null : omitText(postMissam),
  };
}

/**
 * Objet de `mass --json` : plan du jour et messes composées.
 * @param plan Plan du jour.
 * @param composed Messes composées montrées.
 * @param structure Vrai : sans les textes.
 */
export function describeMassJson(plan: MassPlan, composed: readonly ComposedMass[], structure: boolean) {
  return { plan, composed: structure ? composed.map(omitTexts) : composed };
}

/** Morceau d'une heure sans son texte ; psaume, appel, omission, absence et sources restent. */
function omitItemText(item: HourItem) {
  if (item.kind !== 'text' && item.kind !== 'psalm') return item;
  return Object.fromEntries(Object.entries(item).filter(([key]) => key !== 'text'));
}

/**
 * Objet de `hour --json` : ce qui manque à l'heure, puis l'heure composée.
 * @param hour Heure composée.
 * @param structure Vrai : sans les textes.
 */
export function describeHourJson(hour: ComposedHour, structure: boolean) {
  const omitTexts = ({ title, items }: { title: string | null; items: readonly HourItem[] }) => ({
    title,
    items: items.map(omitItemText),
  });
  const parts = structure
    ? hour.parts.map((part) => ({ ...part, blocks: part.blocks.map(omitTexts) }))
    : hour.parts;
  return { ...assessHourCompleteness(hour), hour: { ...hour, parts } };
}
