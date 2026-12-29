/** « À propos » : crédits des polices et du code, version et date des textes. Pur. */
import { formatDay, type ContentFacts } from '../../sheets/text-provenance.ts';

/** Police embarquée venue d'ailleurs. `filePrefix` : début du nom de ses fichiers dans `assets/fonts`. */
export type FontCredit = {
  readonly name: string;
  readonly filePrefix: string;
  readonly copyright: string;
  readonly url: string;
};

/** Avis repris des fichiers de licence des paquets `@expo-google-fonts`. */
export const FONT_CREDITS: readonly FontCredit[] = [
  {
    name: 'Noto Sans',
    filePrefix: 'NotoSans_',
    copyright: 'Copyright 2022 The Noto Project Authors',
    url: 'https://github.com/notofonts/latin-greek-cyrillic',
  },
  {
    name: 'EB Garamond',
    filePrefix: 'EBGaramond_',
    copyright: 'Copyright 2017 The EB Garamond Project Authors',
    url: 'https://github.com/octaviopardo/EBGaramond12',
  },
];

/** « Noto Sans et EB Garamond ». */
export function listFontNames(): string {
  const names = FONT_CREDITS.map(({ name }) => name);
  return `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`;
}

/** Dépôt public du code. */
export const SOURCE_CODE_URL = 'https://github.com/noasman971/vigilia';

/** Avis de la licence MIT de Divinum Officium : elle demande qu'il accompagne chaque copie, tel quel. */
export const DIVINUM_OFFICIUM_NOTICE = [
  'Copyright (c) 2026 Divinum Officium',
  'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:',
  'The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.',
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',
] as const;

/** « Vigilia 0.0.0, textes du 23 décembre 2026. » : le jour des textes est celui où leur base a été construite. */
export function describeVersions(appVersion: string | null, facts: ContentFacts): string {
  const day = formatDay(facts.builtOn);
  const app = appVersion === null ? 'Vigilia, version non notée' : `Vigilia ${appVersion}`;
  return `${app}, ${day === null ? 'date des textes non notée' : `textes du ${day}`}.`;
}
