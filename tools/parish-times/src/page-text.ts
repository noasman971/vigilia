/** D'une page web à des lignes de texte et des liens. Une ligne de tableau reste une seule ligne. Pur. */
import type { PageLine, PageLink } from './types.ts';

const HEADING = '\u0001';
const ROW = '\u0002';
/** Entités nommées qu'une page de paroisse emploie ; les autres restent telles quelles. */
const ENTITIES: Readonly<Record<string, string>> = {
  ...{
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    middot: '·',
    bull: '•',
    deg: '°',
    ordm: 'º',
    ordf: 'ª',
  },
  ...{ ensp: ' ', emsp: ' ', thinsp: ' ', zwnj: '', shy: '', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' },
  ...{
    ndash: '–',
    mdash: '—',
    laquo: '«',
    raquo: '»',
    hellip: '…',
    szlig: 'ß',
    oelig: 'œ',
    OElig: 'Œ',
    aelig: 'æ',
  },
};
const ACCENTS: Readonly<Record<string, string>> = {
  ...{ acute: '\u0301', grave: '\u0300', circ: '\u0302', uml: '\u0308', tilde: '\u0303', cedil: '\u0327' },
};
const LAST_CODE_POINT = 0x10ffff;

function readEntity(whole: string, name: string): string {
  if (name.startsWith('#')) {
    const code = /^#x/iu.test(name) ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code > 0 && code <= LAST_CODE_POINT ? String.fromCodePoint(code) : whole;
  }
  const [, letter, accent] = /^([A-Za-z])(acute|grave|circ|uml|tilde|cedil)$/u.exec(name) ?? [];
  if (letter !== undefined && accent !== undefined)
    return `${letter}${ACCENTS[accent] ?? ''}`.normalize('NFC');
  return ENTITIES[name] ?? whole;
}

const readEntities = (text: string): string => text.replace(/&(#x[\da-f]+|#\d+|\w+);/giu, readEntity);

const clean = (text: string): string =>
  readEntities(text.replace(/<[^>]*>/gu, ''))
    .replace(/[\u200b-\u200d\u2060\ufeff]/gu, '')
    .replace(/[\s\u00a0\u202f\u2009]+/gu, ' ')
    .normalize('NFC')
    .trim();

/** Tirets et deux-points laissés par les cases vides d'un tableau. */
const tidyRow = (line: string): string =>
  line
    .replace(/(\s*:\s*)+$/u, '')
    .replace(/(\s*[,:]\s*){2,}/gu, (match) => (match.includes(':') ? ' : ' : ', '))
    .replace(/^[\s,:]+/u, '');

const BLOCK_TAG =
  /<br\b[^>]*>|<\/?(p|div|li|ul|ol|dl|dt|dd|section|article|header|footer|main|nav|aside|table|h[1-6]|blockquote|address|figure)\b[^>]*>/giu;

const joinCells = (row: string): string => row.replace(/<br\b[^>]*>|<\/?(p|div|li|ul|ol)\b[^>]*>/giu, ', ');

export function readLines(html: string): PageLine[] {
  return html
    .replace(/<!--[\s\S]*?-->/gu, ' ')
    .replace(/<(script|style|noscript|template|svg|head)\b[\s\S]*?<\/\1\s*>/giu, ' ')
    .replace(/[\r\n\t]+/gu, ' ')
    .replace(/<h([1-6])\b[^>]*>/giu, `\n${HEADING}`)
    .replace(/<\/(td|th)\s*>/giu, ' : ')
    .replace(/<tr\b[^>]*>/giu, `\n${ROW}`)
    .replace(new RegExp(`${ROW}([\\s\\S]*?)</tr\\s*>`, 'gu'), (_match, row: string) => `${joinCells(row)}\n`)
    .replace(BLOCK_TAG, '\n')
    .split('\n')
    .map((line) => ({
      isHeading: line.includes(HEADING),
      text: tidyRow(clean(line.replaceAll(HEADING, '').replaceAll(ROW, ''))),
    }))
    .filter(({ text }) => text !== '');
}

const LINK = /<a\b[^>]*?\bhref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a\s*>/giu;

export function readLinks(html: string, base: string): PageLink[] {
  return [...html.matchAll(LINK)].flatMap((match): PageLink[] => {
    const address = readEntities(match[2] ?? match[3] ?? match[4] ?? '');
    if (!URL.canParse(address, base)) return [];
    const url = new URL(address, base);
    url.hash = '';
    return /^https?:$/u.test(url.protocol) ? [{ url: url.href, text: clean(match[5] ?? '') }] : [];
  });
}
