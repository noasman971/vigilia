// Source des textes latins, lue dans les fichiers du dépôt : la page des crédits ne peut pas s'en écarter.
import latinSource from '../../../../content/sources/do-latin.json' with { type: 'json' };
import { SOURCE_CODE_URL } from '../views/html.ts';
import pinnedCopy from '../../../../packages/content-builder/divinum-officium.json' with { type: 'json' };

/** Divinum Officium, d'après sa fiche de droits et le commit épinglé. */
export const LATIN_SOURCE = {
  url: latinSource.url,
  license: latinSource.license,
  commit: pinnedCopy.commit,
} as const;

/** Avis de la licence MIT de Divinum Officium, mot pour mot (copie : docs/sources-et-droits.md, « Mentions »). */
export const DIVINUM_OFFICIUM_NOTICE = [
  'MIT License — Copyright (c) 2026 Divinum Officium',
  'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:',
  'The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.',
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',
] as const;

/** Adresse d'un fichier du dépôt, sur la branche `main`. */
export const buildSourceFileUrl = (file: string): string => `${SOURCE_CODE_URL}/blob/main/${file}`;
