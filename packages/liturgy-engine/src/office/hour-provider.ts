/**
 * Fournisseur d'une partie d'heure (phase 5, lot L8 ; ADR 0010, section 5.2). Le gabarit donne l'ordre, les titres et
 * les lignes fixes ; `composeHour` demande à un **fournisseur** ce qui change avec le jour : une fonction par heure
 * et par titre.
 *
 * Un fournisseur rend le **script** de sa partie, pas son affichage : les lignes que Divinum Officium (DO) aurait avant
 * de les développer, avec leurs appels (« &psalm(109) », « $Per Dominum », « &Gloria »). `composeHour` développe les
 * appels, met la marque de reprise du psaume, ôte ou ajoute les « Allelúja » du temps. La comparaison avec DO lit le
 * même script (clé `script`) : rien n'est écrit deux fois.
 *
 * Ce qu'un fournisseur respecte :
 *
 * 1. Il ne rend que des textes lus dans la base. Une section qui manque est une `HourAbsence`, jamais un texte.
 * 2. Une partie qui ne se dit pas a sa raison (`createOmittedPart`), jamais une liste vide : `parts: []` arrête le
 *    calcul. Un texte que ses conditions vident ce jour-là se rend tel quel, vide : `composeHour` en fait une omission
 *    `empty-text`. `Omit` de la [Rule], capitule remplacé par un verset, heure écrite en entier : déjà faits par
 *    `composeHour`, qui n'appelle pas le fournisseur.
 * 3. Il ne rend ni le titre de la section (« #Hymnus »), ni les lignes fixes que le gabarit met après lui. Une ligne de
 *    titre arrête le calcul, même si la base l'a (« #Litaniæ », en tête de `Psalterium/Special/Preces [Litania]`).
 * 4. Les lignes vides comptent dans le script : « deux » entre deux antiennes, comme DO.
 * 5. Il note ses règles et ses décisions dans `context.reader.decisions.recorder`.
 * 6. Il ne garde aucun état : ce qu'une autre partie doit savoir se rend (`progress`).
 * 7. Il fait ce que DO fait au texte **avant** de le mettre au script. Une hymne, par exemple (`specials/hymni.pl`
 *    l. 54-56) : « v. » en tête, « * » ôté, « r. » au début de chaque strophe. Lire la fonction de DO avant de rendre
 *    une section telle quelle.
 *
 * Exemple : les preces fériales de Laudes, que DO met au script telles quelles (`specials/preces.pl` l. 101-102). Il est
 * confronté à DO par `test:oracle` (`office-hour-script.test.ts`). `areFerialPrecesSaid` (n. 260) est au lot L10.
 *
 * ```ts
 * const readPreces: HourSectionProvider = (context) => {
 *   if (!areFerialPrecesSaid(context)) return { parts: [createOmittedPart('preces', 'season', ['260'])] };
 *   const [file, section] = ['Psalterium/Special/Major Special', 'Preces feriales Laudes'];
 *   const preces = createScriptItem(readFileText(context.texts, file, section), file, section);
 *   return { parts: [createPart('preces', [preces])], progress: { hasPreces: true } };
 * };
 *
 * export const LAUDS_VESPERS_PROVIDERS: HourProviders = { lauds: { 'Preces Feriales': readPreces } };
 * ```
 *
 * Un titre à plusieurs parties (« Capitulum Responsorium Versus ») en rend plusieurs, dans l'ordre : `chapter`,
 * `short-responsory`, `versicle`. Une psalmodie tient en un `createPart('psalmody', …)` : un morceau par antienne
 * (« Ant. … »), un par psaume (« &psalm(4) ») ; l'antienne de la ligne juste avant un psaume lui est passée toute seule.
 */
import type { FileId } from '@vigilia/content-schema';
import type {
  HourAbsence,
  HourContext,
  HourOmission,
  HourOmissionReason,
  HourPartKey,
  HourTextSource,
  OfficeHour,
} from './office-types.ts';
import type { OfficeText } from './texts/office-texts.ts';

/**
 * Titres des gabarits en 1960, sans « # », dans l'ordre où une heure peut les avoir (`docs/office.md`, 2.1). Un autre
 * titre est une erreur. `Prelude` n'est pas dans les fichiers : DO l'ajoute en tête (`ho` l. 607-608).
 */
export const HOUR_SECTION_TITLES = [
  'Prelude',
  'Incipit',
  'Invitatorium',
  'Hymnus',
  'Psalmi',
  'Psalmi cum lectionibus',
  'Capitulum Hymnus Versus',
  'Capitulum Responsorium Versus',
  'Canticum: Benedictus',
  'Canticum: Magnificat',
  'Canticum: Nunc dimittis',
  'Preces Feriales',
  'Oratio',
  'Martyrologium',
  'De Officio Capituli',
  'Lectio brevis',
  'Conclusio',
  'Antiphona finalis',
] as const;

/** Titre d'un gabarit. */
export type HourSectionTitle = (typeof HOUR_SECTION_TITLES)[number];

/**
 * Titre qu'un fournisseur peut servir : ceux des gabarits, et « Litaniæ » (Laudes, litanies majeures et des
 * Rogations), que `composeHour` demande après la conclusion sans qu'un gabarit les ait.
 */
export type ProvidedSectionTitle = HourSectionTitle | 'Litaniæ';

/** Ce que les parties déjà dites changent à la suite (`$precesferiales`, `$litaniaflag`). */
export type HourProgress = {
  /** Preces dites : l'oraison qui suit n'a plus « Dómine, exáudi », mais l'avis de DO (`or` l. 192-206). */
  readonly hasPreces: boolean;
  /** Litanies dites à Laudes. */
  readonly hasLitany: boolean;
};

/** Demande faite à un fournisseur. L'heure est dans `context.office.hour`. */
export type HourSectionRequest = {
  readonly title: ProvidedSectionTitle;
  readonly progress: HourProgress;
};

/** Lignes du script, appels « $… » et « &… » pas encore développés. */
export type HourScriptText = {
  readonly kind: 'script';
  /**
   * Une ou plusieurs lignes, telles que DO les a avant l'affichage. Un saut de ligne final y laisse une ligne vide,
   * comme chez DO : `readOfficeText` rend un texte qui finit ainsi.
   */
  readonly text: string;
  /** Sens de « (…) » ; `rubric` par défaut. Un texte de l'office se dit, parenthèses comprises (`createScriptText`). */
  readonly parentheses?: 'said' | 'rubric';
  readonly sources: readonly HourTextSource[];
};

/**
 * Appel que son lot développe lui-même, parce qu'il a ses titres et lit plus que le nom de l'appel : « &lectio(1) », une
 * leçon de Matines et son répons. Le script garde l'appel, comme DO ; l'heure composée dit les paragraphes à sa place.
 */
export type HourScriptCall = {
  readonly kind: 'call';
  readonly token: string;
  /** `null` : aucun lot ne les compose encore ; la partie n'est alors pas assemblée (`HourPart.isAssembled`). */
  readonly blocks: readonly HourScriptBlock[] | null;
};

/** Contenu d'un paragraphe du script. */
export type HourScriptItem = HourScriptText | HourScriptCall | HourOmission | HourAbsence;

/** Paragraphe du script. */
export type HourScriptBlock = {
  /**
   * Titre latin du paragraphe (« Nocturnus I »), ou `null`. Le script le met en première ligne, « !Nocturnus I » : ne
   * pas le répéter dans le texte. Un titre déjà écrit dans le texte de la base (« !1 Pet 5:8-9 ») y reste.
   */
  readonly title: string | null;
  readonly items: readonly HourScriptItem[];
};

/** Partie du script. */
export type HourScriptPart = {
  readonly key: HourPartKey;
  /** Vide si la partie est omise. */
  readonly blocks: readonly HourScriptBlock[];
  readonly omission: HourOmission | null;
};

/** Ce qu'un fournisseur rend. */
export type HourSectionContent = {
  /** Parties, dans l'ordre où elles se disent. Jamais vide : une partie qui ne se dit pas est une omission. */
  readonly parts: readonly HourScriptPart[];
  /** Ce que la suite de l'heure doit savoir ; absent : rien ne change. */
  readonly progress?: Partial<HourProgress>;
};

/** Fournisseur d'une section : même contexte et même demande, même réponse. */
export type HourSectionProvider = (context: HourContext, request: HourSectionRequest) => HourSectionContent;

/** Fournisseurs d'un lot, par heure et par titre. Un même titre d'une même heure n'a qu'un fournisseur. */
export type HourProviders = Readonly<
  Partial<Record<OfficeHour, Readonly<Partial<Record<ProvidedSectionTitle, HourSectionProvider>>>>>
>;

/**
 * Partie dite, en un seul paragraphe sans titre.
 * @param key Partie.
 * @param items Morceaux du script, dans l'ordre.
 */
export function createPart(key: HourPartKey, items: readonly HourScriptItem[]): HourScriptPart {
  return { key, blocks: [{ title: null, items }], omission: null };
}

/**
 * Partie qui ne se dit pas, et c'est voulu.
 * @param key Partie.
 * @param reason Raison.
 * @param codeNumbers Numéros du Code ; vide si l'omission vient de DO seul.
 */
export function createOmittedPart(
  key: HourPartKey,
  reason: HourOmissionReason,
  codeNumbers: readonly string[] = [],
): HourScriptPart {
  const omission = { kind: 'omission', part: key, reason, codeNumbers, token: null, notice: null } as const;
  return { key, blocks: [], omission };
}

/**
 * Morceau du script lu dans la base, ou son absence.
 * @param found Texte lu (`readOfficeText`, `readFileText`…), ou `null`.
 * @param file Fichier cherché en dernier.
 * @param section Section cherchée en dernier.
 */
export function createScriptItem(
  found: OfficeText | null,
  file: FileId,
  section: string,
): HourScriptText | HourAbsence {
  if (found === null) return { kind: 'absence', file, section };
  return { kind: 'script', text: found.text, sources: found.sources };
}
