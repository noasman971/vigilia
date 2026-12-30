/** Nombres romains, comme un livre numérote ses chapitres. Pur. */
const ROMAN_DIGITS: readonly (readonly [worth: number, digits: string])[] = [
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

export function writeRoman(value: number): string {
  let rest = value;
  let roman = '';
  for (const [worth, digits] of ROMAN_DIGITS) {
    for (; rest >= worth; rest -= worth) roman += digits;
  }
  return roman;
}
