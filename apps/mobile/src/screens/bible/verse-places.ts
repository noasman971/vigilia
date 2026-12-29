/**
 * Hauteur de chaque verset dans la page, à mesure qu'elle se pose : pour l'ouvrir à un verset, et pour savoir lequel est
 * en haut quand le lecteur change de version. Pur : la page dit ses mesures.
 */

/** Hauteur d'un verset dans son bloc ; un alinéa en contient plusieurs. */
export type VerseTop = readonly [verse: number, top: number];

type Block = { top: number | null; verses: readonly VerseTop[] };

/** Page qui défile. */
type ScrollingPage = { scrollTo(options: { readonly y: number; readonly animated: boolean }): void };

export type VersePlaces = {
  /** La page, ou `null` quand elle s'en va. */
  attach(page: ScrollingPage | null): void;
  /** La liste des blocs, dans la page. */
  placeList(top: number): void;
  /** Un bloc, dans la liste. */
  placeBlock(key: number, top: number): void;
  /** Les versets d'un bloc, dans ce bloc. */
  placeVerses(key: number, verses: readonly VerseTop[]): void;
  /** Où en est le défilement. */
  noteScroll(offset: number): void;
  /** Verset en haut de l'écran ; `null` si c'est le titre de la page. */
  readTopVerse(): number | null;
};

/** Blanc laissé au-dessus du verset demandé. */
const ROOM_ABOVE = 40;
/** Un verset dont le haut vient de passer sous l'en-tête est encore celui qu'on lit. */
const TOP_TOLERANCE = 56;

/** @param target Verset où ouvrir la page, une seule fois ; `null` : en haut. */
export function createVersePlaces(target: number | null): VersePlaces {
  const blocks = new Map<number, Block>();
  let scrolling: ScrollingPage | null = null;
  let listTop: number | null = null;
  let offset = 0;
  let isLanded = target === null;

  const readBlock = (key: number): Block => {
    const block = blocks.get(key) ?? { top: null, verses: [] };
    blocks.set(key, block);
    return block;
  };
  const listTops = (): readonly VerseTop[] =>
    [...blocks.values()].flatMap(({ top, verses }) =>
      top === null || listTop === null
        ? []
        : verses.map(([verse, inside]): VerseTop => [verse, (listTop ?? 0) + top + inside]),
    );
  const land = () => {
    if (isLanded || scrolling === null) return;
    const found = listTops().find(([verse]) => verse === target);
    if (found === undefined) return;
    isLanded = true;
    offset = Math.max(0, found[1] - ROOM_ABOVE);
    scrolling.scrollTo({ y: offset, animated: false });
  };
  return {
    attach(page) {
      scrolling = page;
      land();
    },
    placeList(top) {
      listTop = top;
      land();
    },
    placeBlock(key, top) {
      readBlock(key).top = top;
      land();
    },
    placeVerses(key, verses) {
      readBlock(key).verses = verses;
      land();
    },
    noteScroll(next) {
      offset = next;
    },
    readTopVerse() {
      if (listTop === null || offset < listTop) return null;
      let highest: VerseTop | null = null;
      for (const place of listTops()) {
        if (place[1] <= offset + TOP_TOLERANCE && (highest === null || place[1] > highest[1]))
          highest = place;
      }
      return highest?.[0] ?? null;
    },
  };
}
