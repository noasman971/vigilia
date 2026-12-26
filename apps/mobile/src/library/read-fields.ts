/** Lecture prudente d'une ligne de la bibliothèque ou d'un objet JSON : un champ d'une autre forme est refusé. Pur. */

export type Fields = Readonly<Record<string, unknown>>;

/** Champ d'une autre forme que prévu. Le message dit où, jamais ce qu'il contient. */
export class FieldError extends Error {
  constructor(where: string, expected: string) {
    super(`${where} : ${expected} attendu.`);
    this.name = 'FieldError';
  }
}

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** @throws {FieldError} */
export function asFields(value: unknown, where: string): Fields {
  if (!isFields(value)) throw new FieldError(where, 'objet');
  return value;
}

/** @throws {FieldError} */
export function asText(value: unknown, where: string): string {
  if (typeof value !== 'string') throw new FieldError(where, 'texte');
  return value;
}

/** Texte où il y a quelque chose à lire. @throws {FieldError} */
export function asFilledText(value: unknown, where: string): string {
  const text = asText(value, where);
  if (text.trim() === '') throw new FieldError(where, 'texte non vide');
  return text;
}

/** @throws {FieldError} */
export function asInteger(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) throw new FieldError(where, 'entier');
  return value;
}

/** @throws {FieldError} */
export function asBoolean(value: unknown, where: string): boolean {
  if (typeof value !== 'boolean') throw new FieldError(where, 'booléen');
  return value;
}

/** Un mot d'une liste fermée. @throws {FieldError} */
export function asChoice<Choice extends string>(
  value: unknown,
  choices: readonly Choice[],
  where: string,
): Choice {
  const found = choices.find((choice) => choice === value);
  if (found === undefined) throw new FieldError(where, choices.join(' ou '));
  return found;
}

/** Liste non vide, dont chaque élément est lu par `readItem`. @throws {FieldError} */
export function asFilledList<Item>(
  value: unknown,
  readItem: (item: unknown, where: string) => Item,
  where: string,
): readonly Item[] {
  if (!Array.isArray(value) || value.length === 0) throw new FieldError(where, 'liste non vide');
  return value.map((item: unknown, rank) => readItem(item, `${where}[${rank}]`));
}
