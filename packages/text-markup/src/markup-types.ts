/**
 * Blocs et pièces rendus par l'analyseur. Chaque pièce garde son `raw` : la suite des `raw` redonne le
 * texte reçu, au caractère près. Une marque ôtée reste donc une pièce (`mark`), que le rendu saute.
 */

/**
 * Sens d'une parenthèse. `said` : elle est dite (« (quod interpretátur Missus) » d'un Évangile), car le
 * moteur a déjà mis les rubriques entre `<<…>>`. `rubric` : c'est une rubrique (Ordo, parties ajoutées).
 */
export type ParenthesesMeaning = 'said' | 'rubric';

/** Ce que le texte ne dit pas de lui-même ; l'appelant le sait. */
export interface MarkupContext {
  /** Le même signe change de sens : `!!!` est la consécration à la messe, un titre omis à l'office. */
  readonly domain: 'missa' | 'horas';
  readonly parentheses: ParenthesesMeaning;
  /**
   * Section de la base (« Prefatio », « Oratio », « Lectio »…) : elle nomme les titres de préface, les mémoires, et à
   * l'office l'ouvrage d'où vient une leçon.
   */
  readonly section?: string;
}

/** Marque ôtée de l'affichage. */
export type MarkName =
  | 'blank'
  | 'space'
  | 'newline'
  | 'join'
  | 'prefix'
  | 'wait'
  | 'backtick'
  | 'chant'
  | 'delimiter'
  | 'psalmPointer'
  | 'link';

/** Pièce qui se lit telle que `text` la donne. */
export type TextPieceKind =
  | 'text'
  | 'rubric'
  /** Variante à dire au choix, « (vel meis) » : elle reste si les rubriques sont masquées. */
  | 'alternative'
  /** « (T. P. Allelúja.) » : l'app sait si le temps est pascal. */
  | 'paschal'
  | 'verseNumber'
  | 'muteVowel'
  | 'asterisk'
  | 'flexa'
  | 'mediant'
  /** « /:‡:/ » : là où finit l'antienne, quand le psaume commence par elle. Le « ‡ » d'un verset est `mediant`. */
  | 'resumption';

/** Morceau d'un bloc. */
export type Piece =
  | { readonly kind: TextPieceKind; readonly text: string; readonly raw: string }
  /** Croix : `+` signe de croix, `++` front, lèvres et poitrine, `+++` du pouce. */
  | { readonly kind: 'cross'; readonly cross: 'single' | 'triple' | 'thumb'; readonly raw: string }
  /** Nom à dire : `N.p`, `N.b`, ou « N. » que rien ne précise. */
  | { readonly kind: 'name'; readonly person: 'pope' | 'bishop' | 'unspecified'; readonly raw: string }
  /** ℣ ou ℟ au milieu d'une ligne (litanies). */
  | { readonly kind: 'sign'; readonly sign: 'versicle' | 'response'; readonly raw: string }
  /** Voix de la Passion : `J.`, `C.`, `S.`. */
  | { readonly kind: 'speaker'; readonly speaker: 'christ' | 'chronicler' | 'others'; readonly raw: string }
  | { readonly kind: 'mark'; readonly mark: MarkName; readonly raw: string };

/** Nature d'un bloc. */
export type BlockKind =
  | 'text'
  | 'versicle'
  | 'response'
  | 'shortResponse'
  | 'dialogue'
  | 'antiphon'
  | 'psalmIncipit'
  | 'blessing'
  | 'absolution'
  | 'verse'
  | 'psalmTitle'
  | 'heading'
  | 'reference'
  | 'commemoration'
  | 'choir'
  | 'prefaceTitle'
  | 'label'
  | 'rubric'
  | 'consecration'
  | 'omittedTitle'
  | 'omittedRubric'
  | 'separator'
  | 'token'
  | 'ordoCondition'
  | 'missing'
  | 'none';

/** Jeton à développer : « $Per Dominum », « &Gloria », « &psalm(94) »… */
export interface TokenCall {
  readonly sigil: '$' | '&' | '#' | '@';
  readonly name: string;
  readonly args: string | null;
}

/** Une ligne du texte reçu, ou plusieurs jointes par « ~ ». */
export interface Block {
  readonly kind: BlockKind;
  readonly pieces: readonly Piece[];
  /** Première ligne du texte reçu, comptée depuis 1. */
  readonly line: number;
  readonly lineCount: number;
  /** `v.` : lettrine. `r.` : première lettre grande et rouge. Se pose sur la première pièce `text`. */
  readonly opening?: 'initial' | 'firstLetter';
  /** `dialogue` : la lettre (S, M, D, O, C, P, A). `ordoCondition` : le code (`*D`, `*&Introibo`). */
  readonly role?: string;
  /** Bloc `token`, ou `missing` venu d'un jeton sans texte. */
  readonly token?: TokenCall;
}
