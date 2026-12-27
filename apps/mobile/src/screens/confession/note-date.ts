import { MONTH_NAMES } from '../../ui/liturgical-words.ts';

/** « 27 décembre », « 1er janvier ». */
export function writeNoteDate(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${day === 1 ? '1er' : day} ${MONTH_NAMES[(month ?? 1) - 1] ?? ''}`;
}
