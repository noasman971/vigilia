/**
 * Sortie `--json` (ADR 0008, section 9) : `LiturgicalDay` pour `day` ; pour `mass`, le plan du jour
 * (`MassPlan`) et les messes composées (`ComposedMass`), car les propres seuls n'ont ni la couleur, ni
 * le Gloria, ni le Credo, ni la préface (précision du lot P16). Dates en « AAAA-MM-JJ » ; une `Map`
 * devient un objet. `--structure` ôte le texte de chaque section et garde ses sources.
 */
import { formatCivilDate, type CivilDate, type ComposedMass, type MassPlan } from '@vigilia/liturgy-engine';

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

/** Messe composée sans les textes (`--structure`). */
function omitTexts(composed: ComposedMass) {
  return { ...composed, sections: composed.sections.map(({ section, sources }) => ({ section, sources })) };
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
