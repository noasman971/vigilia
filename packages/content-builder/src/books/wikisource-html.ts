/**
 * Page de Wikisource, ou d'un autre site qui porte un livre, en alinéas. Garde chaque mot du livre et ses italiques (⟦ ⟧, comme les commentaires de la Bible) ;
 * laisse ce qui n'est pas dans son texte : en-tête du site, numéros des pages, appels de notes et liste des notes.
 * Un mot que la page imprimée coupe garde sa coupure (`CUT`). Une balise ou un signe inconnus arrêtent tout. Pur.
 */
import type { BookMisprint } from '@vigilia/content-schema';

export type SourceBlock = {
  /** `heading` : un titre de la page ; `centered` : une ligne au milieu, titre ou nom de qui parle. */
  readonly kind: 'heading' | 'centered' | 'paragraph';
  readonly text: string;
  /** Mots que Wikisource montre à la place d'une faute d'impression ; absent s'il n'y en a pas. */
  readonly misprints?: readonly BookMisprint[];
};

const OPEN = '⟦';
const CLOSE = '⟧';

/** Place où la page imprimée coupe un mot : la source y laisse le trait de fin de ligne. `split-book.ts` le recolle. */
export const CUT = '¬';

const VOID_TAGS: ReadonlySet<string> = new Set(['br', 'hr', 'link', 'meta']);
const BLOCK_TAGS: ReadonlySet<string> = new Set(['p', 'div', 'h2', 'h3', 'ul', 'ol', 'li']);
const WORD_TAGS: ReadonlySet<string> = new Set([
  'span',
  'a',
  'i',
  'b',
  'strong',
  'sup',
  'abbr',
  'time',
  'style',
]);
/** Ce que le site ajoute au texte du livre, et les notes, avec leurs appels. */
const OUTSIDE_TEXT =
  /\b(?:ws-noexport|headertemplate|pagenum|reference|references|footnote-ref|footnotes|footnote|fnanchor)\b/u;

const PAGE_NUMBER = /\bpagenum\b/u;
/** Trait de fin de ligne, collé à la fin d'un mot. */
const LINE_END_HYPHEN = /(?<=\p{L})-\s*$/u;

const NAMED_SIGNS: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"' };

function readSign(sign: string): string {
  // « &#160; », ou « &#xa0; » : `Number` lit « 0xa0 ».
  const code = /^&#(\d+|x[\da-f]+);$/iu.exec(sign)?.[1]?.replace(/^x/iu, '0x');
  const read = code === undefined ? NAMED_SIGNS[sign.slice(1, -1)] : String.fromCodePoint(Number(code));
  if (read === undefined) throw new Error(`Signe inconnu : ${sign}`);
  return read;
}

const readSigns = (text: string): string => text.replace(/&#?\w+;/gu, readSign);

/** Une espace entre les mots, aucune au bord d'une italique, et pas d'italique coupée en deux ni vide. */
function tidy(text: string): string {
  return text
    .replace(/[ \t\r\n]+/gu, ' ')
    .replace(/⟦( ?)⟧/gu, '$1')
    .replace(/⟧( ?)⟦/gu, '$1')
    .replace(/⟦ /gu, ` ${OPEN}`)
    .replace(/ ⟧/gu, `${CLOSE} `)
    .replace(/ {2,}/gu, ' ')
    .trim();
}

type OpenTag = {
  readonly name: string;
  readonly isOutside: boolean;
  readonly isCentered: boolean;
  /** Le mot imprimé, et où commence dans le texte celui qui le remplace. */
  readonly misprint?: { readonly printed: string; readonly start: number };
};

const readAttribute = (attributes: string, name: string): string =>
  new RegExp(`${name}="([^"]*)"`, 'u').exec(attributes)?.[1] ?? '';

/** Lit les balises une à une, et garde les alinéas finis. */
class PageReader {
  readonly blocks: SourceBlock[] = [];
  /** Faux jusqu'au titre où le texte commence. */
  hasStarted: boolean;
  readonly #from: string | undefined;
  readonly #open: OpenTag[] = [];
  #text = '';
  #misprints: BookMisprint[] = [];

  constructor(from: string | undefined) {
    this.#from = from;
    this.hasStarted = from === undefined;
  }

  get #isSkipping(): boolean {
    return !this.hasStarted || (this.#open.at(-1)?.isOutside ?? false);
  }

  add(text: string): void {
    if (!this.#isSkipping) this.#text += text;
  }

  endBlock(): void {
    const text = tidy(this.#text);
    const misprints = this.#misprints;
    this.#text = '';
    this.#misprints = [];
    if (text === '') return;
    const isHeading = this.#open.some(({ name }) => name === 'h2' || name === 'h3');
    const isCentered = this.#open.some((tag) => tag.isCentered);
    const kind = isHeading ? 'heading' : isCentered ? 'centered' : 'paragraph';
    this.blocks.push({ kind, text, ...(misprints.length === 0 ? {} : { misprints }) });
  }

  open(name: string, attributes: string): void {
    if (!this.#isKnown(name)) return;
    if (name === 'br') this.add(' ');
    if (name === 'hr') this.endBlock();
    if (VOID_TAGS.has(name)) return;
    if (BLOCK_TAGS.has(name)) this.endBlock();
    if (this.#from !== undefined && readAttribute(attributes, 'id') === this.#from) this.hasStarted = true;
    const classes = readAttribute(attributes, 'class');
    if (PAGE_NUMBER.test(classes)) this.#text = this.#text.replace(LINE_END_HYPHEN, CUT);
    const isMisprint = classes === 'coquille' && !this.#isSkipping;
    const printed = isMisprint ? readSigns(readAttribute(attributes, 'title')).trim() : '';
    this.#open.push({
      name,
      isOutside: (this.#open.at(-1)?.isOutside ?? false) || name === 'style' || OUTSIDE_TEXT.test(classes),
      isCentered: /text-align:center/u.test(attributes),
      ...(isMisprint ? { misprint: { printed, start: this.#text.length } } : {}),
    });
    if (name === 'i') this.add(OPEN);
  }

  close(name: string): void {
    if (!this.#isKnown(name)) return;
    if (BLOCK_TAGS.has(name)) this.endBlock();
    if (name === 'i') this.add(CLOSE);
    const closed = this.#open.pop();
    if (closed?.name !== name) throw new Error(`Balise mal fermée : ${closed?.name ?? 'aucune'}, ${name}`);
    if (closed.misprint === undefined) return;
    const { printed, start } = closed.misprint;
    this.#misprints.push({ printed, shown: tidy(this.#text.slice(start)) });
  }

  /** @throws Balise inconnue dans le texte ; hors du texte, elle ne compte pas. */
  #isKnown(name: string): boolean {
    if (VOID_TAGS.has(name) || BLOCK_TAGS.has(name) || WORD_TAGS.has(name)) return true;
    if (this.#isSkipping) return false;
    throw new Error(`Balise inconnue : ${name}`);
  }
}

const TOKEN = /<!--.*?-->|<(\/?)([a-z][a-z0-9]*)([^>]*)>|[^<]+/gsu;

/**
 * @param from Ancre du titre où commencer ; ce qui le précède n'est pas lu. Sans elle, toute la page.
 * @throws Balise ou signe inconnus, balise mal fermée, ancre absente.
 */
export function readBlocks(html: string, from?: string): SourceBlock[] {
  const reader = new PageReader(from);
  for (const [token, slash, name, attributes = ''] of html.matchAll(TOKEN)) {
    if (token.startsWith('<!--')) continue;
    if (name === undefined) reader.add(readSigns(token));
    else if (slash === '/') reader.close(name);
    else reader.open(name, attributes);
  }
  reader.endBlock();
  if (!reader.hasStarted) throw new Error(`Titre absent : ${from}`);
  return reader.blocks;
}
