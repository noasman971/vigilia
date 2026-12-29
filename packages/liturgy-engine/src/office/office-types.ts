/**
 * Types de l'office divin (phase 5, lot L1 ; ADR 0010, `docs/office.md`) : l'office d'une heure, ce que
 * disent les [Rule] qu'elle lit, les psaumes, et l'heure composée. Aucun calcul ici.
 *
 * Points de contrat (ADR 0010, section 3.2, qui en donne d'autres) :
 *
 * 1. Le côté (`OfficeSide`) a trois valeurs, pas deux.
 * 2. La férie est celle du **jour civil**, pour les psaumes et pour les conditions des textes : le samedi
 *    soir, elle reste le samedi, même quand l'office est celui du dimanche.
 * 3. Vêpres et Complies ont le même office, calculé une seule fois : seuls `hour` et `commemorations`
 *    (vide à Complies) diffèrent.
 * 4. Une section absente rend une absence (`HourAbsence`), jamais un texte « missing ».
 *
 * L'ordre des parties d'une heure et ses lignes fixes viennent des six gabarits de Divinum Officium
 * (`Ordinarium`, dans la base depuis le lot L0) : `composeHour` les lit, aucun type ne les suppose. Le script d'une
 * heure, d'avant l'affichage, et ses fournisseurs : `hour-provider.ts`.
 */
import type { FileId } from '@vigilia/content-schema';
import type { ColorAssignment } from '../color/liturgical-color.ts';
import type { RuleLines } from '../data/rule-lines.ts';
import type { CivilDate, DayOfWeek } from '../dates/civil-date.ts';
import type { LiturgicalSeason } from '../dates/liturgical-season.ts';
import type { LiturgicalWeek } from '../dates/liturgical-week.ts';
import type { MonthWeekReading } from '../dates/month-week.ts';
import type { ExplanationStep } from '../explanation/explanation-step.ts';
import type { CommuneReference } from '../precedence/precedence.ts';
import type { WinnerOrigin } from '../precedence/winner.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import type { EngineSettings } from '../settings.ts';
import type { TextReader, TextSource } from '../text/text-resolution.ts';
import type { CommemoratedOffice } from './texts/office-day.ts';
import type { OfficeTexts } from './texts/office-texts.ts';

/**
 * Heures de l'office, dans l'ordre du jour (CR n. 138, à vérifier). Dans DO (`$hora`) : `Matutinum`,
 * `Laudes`, `Prima`, `Tertia`, `Sexta`, `Nona`, `Vespera`, `Completorium`.
 */
export const OFFICE_HOURS = [
  'matins',
  'lauds',
  'prime',
  'terce',
  'sext',
  'none',
  'vespers',
  'compline',
] as const;

/** Heure de l'office. */
export type OfficeHour = (typeof OFFICE_HOURS)[number];

/** Tierce, Sexte et None : même structure. Prime a la sienne. */
export type MinorHour = Extract<OfficeHour, 'terce' | 'sext' | 'none'>;

/**
 * Côté de l'office, indice des sections de DO (`$vespera` ; `[Ant 1]`, `[Oratio 2]`, `[Versum 3]`).
 * `1` : premières Vêpres, et Complies qui les suivent. `2` : de Matines à None. `3` : secondes Vêpres, et
 * Complies qui les suivent.
 */
export type OfficeSide = 1 | 2 | 3;

/** Explication d'une heure : règles appliquées et décisions du registre, dans l'ordre. */
export type HourExplanation = {
  readonly steps: readonly ExplanationStep[];
  readonly decisions: readonly AppliedDecision[];
};

/**
 * [Rule] que lit une heure. DO n'en lit pas une seule (`docs/office.md`, section 11) : chaque mot a la ou les
 * siennes, et un mot cherché dans la mauvaise règle se perd sans bruit. `Rule` vaut `RuleLines` (lignes de la
 * base) ou `OfficeRule` (lecture fermée, lot L3).
 */
export type HourRuleSet<Rule> = {
  /** Règle de l'office (`$rule`), avec les ajouts de DO le samedi de la Vierge (`hc` l. 1866-1870). */
  readonly office: Rule;
  /** Règle du commun, qu'il soit « ex » ou « vide » (`$commune{Rule}`) ; `null` : pas de commun. */
  readonly commune: Rule | null;
  /**
   * La même, mais seulement si la ligne de [Rank] dit « ex » (`$communerule`, `hc` l. 1872-1875) ; sinon
   * `null`. Ne se déduit pas de `HourOffice.commune.type` : le samedi de la Vierge, le commun est « vide » et la
   * ligne dit « ex C10… ».
   */
  readonly exCommune: Rule | null;
  /**
   * Règle de l'office commémoré du jour (`$commemoratio{Rule}`), ou `null`. Lue même à Prime, où aucune mémoire ne
   * se dit (`Doxology=` ; `pp` l. 119).
   */
  readonly commemoration: Rule | null;
  /** Règle du fichier de l'Écriture courante (`$scriptura{Rule}`), ou `null`. */
  readonly scripture: Rule | null;
};

/** Office qui concourt avec celui de l'heure, et sur lequel celui-ci l'emporte (`$cwinner`, `$cvespera`). */
export type ConcurrentOffice = {
  readonly file: FileId;
  /** Côté de ses Vêpres : `1`, celles du lendemain ; `3`, celles du jour. */
  readonly side: OfficeSide;
  readonly rank: number;
  /** Vrai : les Vêpres en font mémoire. Même valeur à Complies, qui n'a jamais de mémoire (`or` l. 259). */
  readonly isCommemoratedAtVespers: boolean;
};

/**
 * D'où vient une mémoire. `day` : office empêché du jour. `next-day` : office empêché du lendemain, aux
 * premières Vêpres. `concurrent` : l'autre office de la concurrence. `embedded` : texte écrit dans un office, celui
 * qui gagne ou celui d'une mémoire (`[Commemoratio 2]` ; saint Paul le jour de saint Pierre). `vigil` : vigile d'un
 * office empêché, à Laudes seulement (`vigilia_commemoratio`, `or` l. 833-889).
 */
export type HourCommemorationOrigin = 'day' | 'next-day' | 'concurrent' | 'embedded' | 'vigil';

/** Mémoire dite à Laudes ou à Vêpres, dans l'ordre. Son texte est composé avec l'oraison. */
export type HourCommemoration = {
  /** Identifiant normalisé, comme à la messe (`Commemoration.id`). */
  readonly id: string;
  readonly file: FileId;
  readonly origin: HourCommemorationOrigin;
  /** Côté dont viennent l'antienne, le verset et l'oraison. */
  readonly side: OfficeSide;
  /** Clé de tri de DO, en chaîne, ou `null`. */
  readonly key: string | null;
  /**
   * [Rule] de cet office (`embedded` : de l'office qui contient le texte). « Oratio Dominica » y change l'oraison de la
   * mémoire (`or` l. 730).
   */
  readonly ruleLines: RuleLines;
};

/** Schéma des psaumes de Laudes : `1` ordinaire, `2` de pénitence (CR n. 197, à vérifier). */
export type LaudsScheme = 1 | 2;

/** Ce que lit la composition de toute heure, qu'elle soit de l'office du jour ou du Petit Office. */
export type HourOfficeBase = {
  /** Jour **civil** où l'heure se dit. */
  readonly date: CivilDate;
  /**
   * Férie du jour **civil** (0 : dimanche). Elle donne les psaumes et la férie des conditions
   * (« (feria 7) » le samedi soir ; `SS` l. 28), jamais celle de l'office.
   */
  readonly dayOfWeek: DayOfWeek;
  readonly hour: OfficeHour;
  readonly side: OfficeSide;
  /** Fichier de l'office (`$winner`). */
  readonly file: FileId;
  /** Nombre de rang de DO (`$rank`). Il ne se lit pas comme une classe (ADR 0010, section 4.2). */
  readonly rank: number;
  readonly commune: CommuneReference | null;
  /**
   * Semaine telle que DO la nomme (`$dayname[0]`). Si `side` vaut 1, celle du lendemain (`Nat32` le
   * 31 décembre au soir), sauf au début de janvier : `Nat<jour civil>` (`Nat5` le 5 au soir ; `hc` l. 906).
   */
  readonly week: LiturgicalWeek;
  readonly laudsScheme: LaudsScheme;
  /** [Rule] que lit l'heure, telles que la base les donne. `HourContext.rules` en est la lecture. */
  readonly ruleLines: HourRuleSet<RuleLines>;
  readonly explanation: HourExplanation;
};

/**
 * Office du jour à une heure : qui est célébré, de quel côté, avec quelles mémoires. Complies reprend celui
 * des Vêpres, sans ses mémoires. Tout champ est calculé avant la lecture d'un texte.
 */
export type HourOffice = HourOfficeBase & {
  readonly kind: 'day';
  /** Jour de l'office : `date`, ou le lendemain si `side` vaut 1. */
  readonly officeDate: CivilDate;
  readonly origin: WinnerOrigin;
  /**
   * Semaine du mois, du Ier dimanche d'août à l'Avent (`$monthday`, « 102-0 »), ou `null`. Celle de
   * l'office : le samedi soir, celle du dimanche qui commence (CR n. 193, à vérifier).
   */
  readonly monthWeek: string | null;
  /**
   * Semaines omises en octobre et en novembre, telles que l'heure les lit (décision `monthWeeksOctoberNovember`) : ses
   * textes s'ouvrent avec la même lecture. Absent : lecture de DO.
   */
  readonly monthWeekReading?: MonthWeekReading | undefined;
  /** Temps du jour de l'office (`officeDate`). */
  readonly season: LiturgicalSeason;
  /** Couleur, ou `null` si aucune règle ne s'applique (aucun cas au calendrier de 1960). */
  readonly color: ColorAssignment | null;
  /**
   * Titre et rang ancien (`$dayname[1]` : « In Epiphania Domini Duplex I classis »), sans la ligne qui y nomme le
   * commun (« vide Commune … »), que l'app écrit d'après `commune`. Les conditions des textes le lisent.
   */
  readonly title: string;
  /**
   * Office commémoré (`$commemoratio`), que les textes lisent à toute heure, même si aucune mémoire ne s'y dit. Son
   * côté est celui dont DO **ouvre** le fichier (`$tvesp`), pas celui de ses Vêpres : `3` à Vêpres et à Complies,
   * même pour l'office du lendemain. `concurrent.side` dit l'autre.
   */
  readonly commemorated: CommemoratedOffice | null;
  /**
   * Texte de la mémoire chez DO (`$dayname[2]`), lu par des conditions ; vide à Complies. Il peut rester sans office
   * commémoré (« Commemoratio ad Laudes tantum : … », à Tierce) : ne pas l'afficher.
   */
  readonly commemorationTitle: string;
  /** Autre office de la concurrence, ou `null` : une autre heure, ou aucune concurrence. */
  readonly concurrent: ConcurrentOffice | null;
  /** Mémoires dites, dans l'ordre ; vide hors de Laudes et de Vêpres. */
  readonly commemorations: readonly HourCommemoration[];
  /** Fichier du temporal qui donne l'Écriture courante (`$scriptura`), ou `null`. */
  readonly scriptureFile: FileId | null;
};

/**
 * Petit Office de la Sainte Vierge à une heure (lot L16 ; `docs/office.md`, section 12). `file`, `rank`,
 * `commune` et `ruleLines` sont ceux de son formulaire (`C12…`), jamais ceux du jour. Il n'a ni mémoire du
 * jour, ni concurrence, ni Écriture courante : le type ne les offre pas. Du jour, `ruleLines.scripture` seule reste
 * (litanies des Rogations d'avril, `litany-days.ts`).
 */
export type LittleOffice = HourOfficeBase & { readonly kind: 'little-office' };

/**
 * Psaumes de Laudes et de Vêpres que demande la [Rule]. `season` : aucun mot, le psautier suit le temps et la
 * classe. `sunday` : « Psalmi Dominica » (`ps` l. 495-500).
 */
export type MajorHourPsalms = 'season' | 'sunday';

/**
 * Psaumes des petites heures et de Complies que demande la [Rule] (`ps` l. 98-137). `season` : aucun mot.
 * `sunday` : « Psalmi Dominica » ou « Psalmi minores Dominica ». `feria` : « Horas1960 feria », qui l'emporte
 * sur les deux autres.
 */
export type MinorHourPsalms = 'season' | 'sunday' | 'feria';

/** Cinquième psaume des Vêpres (« Psalm5 Vespera=116 », « Psalm5 Vespera3=138 », « no Psalm5 »). */
export type FifthVespersPsalm = {
  /** Psaume des premières Vêpres, et des secondes sans numéro propre. */
  readonly psalm: number | null;
  /** Psaume des secondes Vêpres, prioritaire. */
  readonly secondVespersPsalm: number | null;
  /** « no Psalm5 » : les deux numéros sont ignorés. */
  readonly isIgnored: boolean;
};

/** Antiennes des petites heures. `none` : « Minores sine Antiphona ». `lauds` : « Antiphonas horas ». */
export type MinorHourAntiphons = 'season' | 'lauds' | 'none';

/**
 * Mots de la [Rule] sur les parties omises (« Omit … », « Omit ad Matutinum … »). DO les compare au premier mot
 * du titre d'une partie, sans la casse et par le début seulement : « Conclusion » omet `#Conclusio`. Lire par
 * `omitsSection` (`office-rule.ts`), jamais par une égalité.
 */
export type RuleOmission = {
  /** Mot de DO, tel que la règle le donne (`Incipit`, `Hymnus`, `Preces`, `Conclusion`). */
  readonly section: string;
  /** Vrai : à Matines seulement (Épiphanie). */
  readonly isMatinsOnly: boolean;
};

/**
 * Heures où un verset remplace le capitule et ce qui le suit (« Capitulum Versum 2 », seul, « ad Laudes
 * tantum » ou « ad Laudes et Vesperas »).
 */
export type ChapterReplacement = 'never' | 'all-hours' | 'lauds' | 'lauds-and-vespers';

/** Leçons d'un nocturne prises à un commun (« in 3 Nocturno Lectiones ex Commune in 2 loco » ; `sm` l. 968-985). */
export type NocturnLessonsSource = {
  readonly nocturn: 1 | 2 | 3;
  /** `null` : le commun du jour (« ex Commune »). Sinon le commun nommé, tel que la règle le donne (`C8`). */
  readonly commune: string | null;
  /**
   * Série demandée : `2` donne la section `[Lectio7 in 2 loco]`. `null` : la section simple (`[Lectio7]`), que
   * DO lit aussi pour « in 1 loco ».
   */
  readonly place: number | null;
};

/**
 * D'où viennent les leçons du Ier nocturne quand la règle le dit : « Lectio1 tempora », « Lectio1 TempNat »,
 * « Lectio1 OctNat » (`sm` l. 818, 822). `null` dans `MatinsRule` : la règle n'en dit rien.
 */
export type FirstLessonRule = 'tempora' | 'christmas-season' | 'christmas-octave';

/** Ce que la [Rule] dit de Matines. */
export type MatinsRule = {
  /** « 9 lectiones ». Trois nocturnes seulement si le type de 1960 le permet (`docs/office.md`, 5.1). */
  readonly hasNineLessons: boolean;
  /** « 9 lectiones 1960 » : trois nocturnes dans tous les cas. */
  readonly forcesNineLessons: boolean;
  /** « Votive nocturn » : un seul nocturne, choisi par la férie (Petit Office). */
  readonly isVotiveNocturn: boolean;
  /**
   * « Ant Matutinum 12 special » : numéro que la règle écrit (12), donc nom de la section qui remplace une
   * antienne (`[Ant Matutinum 12]`) ; `null` : aucune. Ce n'est pas toujours la ligne remplacée : au temps
   * pascal, 12 remplace la ligne 10, première antienne du IIIe nocturne (`sm` l. 297-309).
   */
  readonly specialAntiphonNumber: number | null;
  /** « Invit2 » : seconde forme de l'invitatoire. */
  readonly hasSecondInvitatoryForm: boolean;
  /** « Quorum Festum » : bénédiction de plusieurs saints. */
  readonly hasPluralBlessing: boolean;
  /** « Limit Benedictio » : ni absolution, ni bénédictions, ni « Tu autem » (triduum, défunts). */
  readonly hasNoBlessings: boolean;
  readonly firstLesson: FirstLessonRule | null;
  /**
   * « Lectio1 Quad », « Lectio1 QT » : les leçons propres du Ier nocturne, et la ligne « in 1 Nocturno … loco », ne
   * valent qu'en Carême ou aux Quatre-Temps. Hors de là, DO les ôte et cherche plus loin (Écriture courante). Lu à
   * part de `firstLesson`, comme dans DO (`sm` l. 916-924).
   */
  readonly firstNocturnOnlyIn: 'lent' | 'ember-days' | null;
  /**
   * « scriptura1960 » : Écriture courante, et ses répons, malgré des leçons propres. Lu à trois endroits (`sm`
   * l. 869, 1353, 1954), donc à part de `firstLesson`, qui l'emporte pour les leçons (`sm` l. 818-869).
   */
  readonly usesOccurringScripture: boolean;
  readonly lessonsFromCommune: readonly NocturnLessonsSource[];
  /**
   * « StJamesRule=Jas » : livres d'un apôtre, tels que la règle les écrit ; vide : aucun. À la fête de l'apôtre, l'Écriture
   * du jour se lit si elle est d'un de ces livres. Un dimanche, DO saute le début du premier s'il est au fichier de la
   * veille (`sm` l. 905-913, 1892-1942 ; `docs/office.md`, 5.5).
   */
  readonly apostleBooks: readonly string[];
  /**
   * « Special Lectio 3 » : leçon du mois, à la place de la leçon de ce numéro (samedi de la Vierge) ; `null` :
   * aucune. DO ne lit ce mot que dans la règle du commun (`HourRules.commune` ; `sm` l. 1078).
   */
  readonly specialLesson: number | null;
  /** « Responsory Feria » : répons de la férie. */
  readonly hasFerialResponsories: boolean;
  /** `forced` : « Feria Te Deum ». `omitted` : « no Te Deum ». `season` : aucun mot. */
  readonly teDeum: 'season' | 'forced' | 'omitted';
};

/** Ce que la [Rule] dit de l'oraison et des mémoires. */
export type OrationRule = {
  /** « Oratio Dominica » : oraison du dimanche qui précède. */
  readonly hasSundayCollect: boolean;
  /**
   * « Infra octavam Epiphaniæ Domini » : après le dimanche, vaut « Oratio Dominica » (`or` l. 49). Dans la règle de
   * l'office concurrent, change aussi la clé de sa mémoire (`or` l. 386).
   */
  readonly isWithinEpiphanyOctave: boolean;
  /** « Sub unica conc » : l'oraison jointe sous une seule conclusion (CR n. 110a, à vérifier). */
  readonly hasSingleConclusion: boolean;
  /**
   * « Limit … Oratio » : oraison sans salut ni conclusion chantée (`or` l. 159), même à Prime et à Complies (`sp`
   * l. 260). La première lecture ignore la casse, la seconde non ; aucune règle de la base n'a une autre casse.
   */
  readonly isLimited: boolean;
  /** « omit … commemoratio » : l'heure s'arrête après l'oraison, sans aucune mémoire (`or` l. 248). */
  readonly omitsAllCommemorations: boolean;
  /**
   * « no commemoratio » : aucune mémoire d'un autre office, sauf aux secondes Vêpres celle du lendemain
   * (`or` l. 399, 510, 661-666).
   */
  readonly hasNoCommemoration: boolean;
  /**
   * « nocomm1960 » : la mémoire écrite dans le fichier même qui porte ce mot ne se dit pas, qu'il gagne ou soit
   * commémoré (`or` l. 273, 400, 511). Les autres mémoires restent.
   */
  readonly ignoresOwnCommemoration: boolean;
  /** « No Sunday commemoratio ». */
  readonly hasNoSundayCommemoration: boolean;
};

/**
 * Lecture fermée d'une [Rule], quel que soit son fichier (lot L3) : chaque mot que l'office de 1960 lit a son
 * champ, un autre va dans `unknownWords`. Un test avec la base échoue tant qu'un mot inconnu n'est pas classé.
 * Dans quelle règle un mot se cherche : `HourRules`, et `docs/office.md`, section 11.
 * Les mots des seules autres versions ou de la seule messe sont reconnus et ôtés. Ceux de l'occurrence et de
 * la concurrence (« Festum Domini », « No prima vespera »…) aussi : la préséance les lit elle-même
 * (`docs/office.md`, section 11).
 */
export type OfficeRule = {
  /**
   * Laudes et Vêpres d'un côté, petites heures et Complies de l'autre : deux mots d'une même règle peuvent
   * jouer ensemble. Les 2 et 24 octobre, « Psalmi Dominica » donne les psaumes du dimanche à Laudes et à
   * Vêpres, et « Horas1960 feria » ceux de la férie aux petites heures.
   */
  readonly majorHourPsalms: MajorHourPsalms;
  readonly minorHourPsalms: MinorHourPsalms;
  /** « Prima=53 » : psaume 53 au lieu du 117. */
  readonly hasPsalm53AtPrime: boolean;
  /** « Laudes 2 ». */
  readonly hasSecondLaudsScheme: boolean;
  readonly fifthVespersPsalm: FifthVespersPsalm;
  readonly minorHourAntiphons: MinorHourAntiphons;
  readonly omissions: readonly RuleOmission[];
  readonly chapterReplacement: ChapterReplacement;
  /** « Requiem gloria » : « Réquiem » au lieu de « Glória Patri » (CR n. 201, à vérifier). */
  readonly hasRequiemInsteadOfGloria: boolean;
  /** « Ave only » : « Ave María » seul avant l'heure (Petit Office). */
  readonly hasOnlyAveAtOpening: boolean;
  /** « Special Conclusio » : la section `[Conclusio]` remplace la fin de l'heure. */
  readonly hasSpecialConclusion: boolean;
  /** « ex C9 » : pas de « Pretiósa » après le martyrologe (`sp` l. 302). */
  readonly omitsPretiosa: boolean;
  /**
   * La règle nomme un commun de confesseurs (`C4…`, `C5…`) : à Matines et à Vêpres, DO lit en 1960 la section
   * `[Hymnus1 …]`, où le vers de l'hymne est changé, « mtv » ou non (`checkmtv`, `sp` l. 535-540 ; `hy` l. 72,
   * `sm` l. 158). Lu dans la règle de l'office seule.
   */
  readonly usesConfessorHymn: boolean;
  /** « Preces feriales ». Faux si la règle les omet (« Omit … Preces ») : DO le regarde d'abord (`pc` l. 17, 27). */
  readonly allowsFerialPreces: boolean;
  /** « Laudes Litania ». Dans la règle d'un saint, DO l'oublie hors du 25 du mois (`sp` l. 351). */
  readonly hasLitanyAtLauds: boolean;
  /**
   * « Doxology=Nat » : temps du verset du répons bref de Prime (`Nat`, `Epi`, `Pasch`, `Asc`, `Corp`, `Heart` ;
   * `pp` l. 118), ou `null`. La règle propose seulement : en 1960, DO écarte `Corp` et `Heart`, impose `Adv` en
   * décembre, et préfère toujours `[Versum Prima]` (`docs/office.md`, section 9).
   */
  readonly doxology: string | null;
  readonly matins: MatinsRule;
  readonly oration: OrationRule;
  /** Lignes de la [Rule] qu'aucune règle ne connaît, telles quelles. */
  readonly unknownWords: readonly string[];
};

/** Règles d'une heure, après la lecture fermée du lot L3. */
export type HourRules = HourRuleSet<OfficeRule>;

/**
 * Tout ce que lit la composition d'une heure. Immuable : aucune partie n'y écrit (dans DO, une trentaine de
 * variables globales). Chaque partie rend ce qu'une autre doit savoir (preces dites, litanies dites :
 * `HourProgress`). Se construit par `createHourContext`.
 */
export type HourContext = {
  readonly office: HourOffice | LittleOffice;
  readonly rules: HourRules;
  readonly settings: EngineSettings;
  /**
   * Textes de l'heure : le seul accès à la base (lot L8). `readOfficeText`, `readCommuneText`, `readFileText`,
   * `findProperText` et `findAntiphonOrVersicle` le lisent ; chaque texte rendu a ses sources.
   */
  readonly texts: OfficeTexts;
  /** Le lecteur de `texts`, le même objet : ce que demandent les psaumes et les prières (`PrayerContext`). */
  readonly reader: TextReader;
  /** Récitant prêtre ou diacre : « Dóminus vobíscum » (CR n. 247, à vérifier). */
  readonly isPriest: boolean;
};

/**
 * D'où vient un texte, pour le lecteur : propre du temps, propre des saints, commun, psautier, ordinaire
 * (gabarits et prières communes). Déduit de la source, jamais du commentaire de DO (`setcomment`).
 */
export type HourTextProvenance = 'proper-of-time' | 'proper-of-saints' | 'common' | 'psalter' | 'ordinary';

/**
 * Texte lu pour un morceau. `lines` : lignes lues dans la section, comptées depuis 1, ou `null` : la section
 * entière, ou une part que le moteur ne compte pas (même sens que `PieceSource` à la messe).
 */
export type HourTextSource = TextSource & {
  readonly lines: readonly [first: number, last: number] | null;
  readonly provenance: HourTextProvenance;
};

/** Verset d'un psaume, avec sa lettre s'il est coupé (« 8a », « 8b »). */
export type PsalmVerseReference = { readonly verse: number; readonly letter: string | null };

/** Psaume ou cantique, entier ou par versets (« 9(2-11) », « 118(1-16) », « 143(1-8) »). */
export type PsalmReference = {
  /** Numéro de DO : psaume de la Vulgate jusqu'à 150 ; au-delà, cantique (« 231 » : *Benedíctus*). */
  readonly number: number;
  /** Premier verset dit, ou `null` : dès le début. */
  readonly from: PsalmVerseReference | null;
  /** Dernier verset dit, ou `null` : jusqu'à la fin. */
  readonly to: PsalmVerseReference | null;
};

/**
 * Antienne d'un ou de plusieurs psaumes. `said` : un texte. `none` : aucune antienne, et c'est voulu, avec sa
 * raison. Une antienne que la base devrait donner et ne donne pas est une `HourAbsence`.
 */
export type PsalmAntiphon =
  | { readonly kind: 'said'; readonly text: string; readonly sources: readonly HourTextSource[] }
  | { readonly kind: 'none'; readonly reason: HourOmissionReason }
  | HourAbsence;

/** Psaumes dits sous une même antienne, dans l'ordre. */
export type PsalmAssignment = {
  readonly antiphon: PsalmAntiphon;
  readonly psalms: readonly PsalmReference[];
  /** Où la liste des psaumes a été lue ; elle peut différer de la source de l'antienne. */
  readonly psalmSources: readonly HourTextSource[];
};

/** Un nocturne de Matines : ses psaumes, puis son verset (« V. … », « R. … »). */
export type NocturnPsalmody = {
  readonly nocturn: 1 | 2 | 3;
  readonly assignments: readonly PsalmAssignment[];
  readonly versicle: { readonly text: string; readonly sources: readonly HourTextSource[] } | HourAbsence;
};

/**
 * Parties d'une heure. L'ordre de cette liste n'est **pas** celui de la prière : il vient des gabarits
 * (`docs/office.md`, 2.1). `special` : heure écrite en entier par l'office (`[Special …]` : triduum, défunts).
 * `chapter-office` : « De Officio Capituli », à Prime. `chapter` : le capitule, ou le verset qui en tient lieu.
 */
export type HourPartKey =
  | 'opening'
  | 'prelude'
  | 'invitatory'
  | 'hymn'
  | 'psalmody'
  | 'nocturns'
  | 'chapter'
  | 'short-responsory'
  | 'versicle'
  | 'gospel-canticle'
  | 'preces'
  | 'oration'
  | 'commemorations'
  | 'martyrology'
  | 'chapter-office'
  | 'short-lesson'
  | 'litany'
  | 'conclusion'
  | 'marian-antiphon'
  | 'special';

/** Morceau de texte d'une heure. */
export type HourTextPiece = {
  readonly kind: 'text';
  /** Une ou plusieurs lignes de la base, jamais réécrites, marques comprises. Le rendu est à l'app. */
  readonly text: string;
  /** Jeton qui l'a donné (« $Per Dominum », « &Gloria »), ou `null`. */
  readonly token: string | null;
  /** Sens de « (…) » : rubrique, ou parenthèse dite (comme `MassTextPiece`). */
  readonly parentheses: 'said' | 'rubric';
  readonly sources: readonly HourTextSource[];
};

/** Titre d'un cantique et son lieu dans l'Écriture : « Canticum Zachariæ », « Luc. 1:68-79 ». */
export type CanticleHeading = {
  readonly title: string;
  /** Lieu tel que la base l'écrit ; pour un cantique coupé, les versets dits (`hs` l. 611). */
  readonly place: string;
};

/** Psaume ou cantique dit, avec son texte. */
export type HourPsalmPiece = {
  readonly kind: 'psalm';
  readonly psalm: PsalmReference;
  /** Versets de la base, l'intonation reprise de l'antienne marquée comme DO (« ‡ » ; CR n. 198). */
  readonly text: string;
  /** Fin du psaume. `none` : triduum, et cantique des trois enfants (CR n. 201, à vérifier). */
  readonly doxology: 'gloria' | 'requiem' | 'none';
  readonly sources: readonly HourTextSource[];
  /** Titre et lieu d'un cantique ; `null` pour un psaume. */
  readonly heading: CanticleHeading | null;
  /**
   * Vrai si le psaume commence par les mots de son antienne : la marque est dans son texte, et DO la met aussi à
   * la fin de l'antienne dite avant lui (`ANTIPHON_RESUMPTION_MARK`), pas à celle d'après.
   */
  readonly resumesAntiphon: boolean;
};

/**
 * Raison d'une omission. `rule` : [Rule] de l'office. `season` : temps liturgique. `office` : nature de
 * l'office (défunts, triduum, samedi de la Vierge, Petit Office). `class` : classe du jour. `replaced` : une autre partie en
 * tient lieu. `follows` : la partie est dite par l'heure ou la prière qui suit. `empty-text` : la base a ce texte, mais
 * ses conditions n'en laissent rien ce jour-là, ou un titre n'a rien sous lui.
 */
export type HourOmissionReason =
  'rule' | 'season' | 'office' | 'class' | 'replaced' | 'follows' | 'empty-text';

/** Partie ou appel qui ne se dit pas, et c'est voulu. Noté à sa place. */
export type HourOmission = {
  readonly kind: 'omission';
  readonly part: HourPartKey;
  readonly reason: HourOmissionReason;
  /** Numéros du Code (« 201 »), à vérifier ; vide si l'omission vient de DO seul. */
  readonly codeNumbers: readonly string[];
  /** Appel omis (« &Gloria »), ou `null` : une partie entière. */
  readonly token: string | null;
  /** Avis que DO affiche à la place (« Gloria omittitur »), tel que la base l'écrit, ou `null`. */
  readonly notice: string | null;
};

/**
 * Texte que l'heure attend et que la base ne donne pas. Il s'affiche absent : jamais de texte de
 * remplacement, jamais « missing ».
 */
export type HourAbsence = {
  readonly kind: 'absence';
  /** Fichier et section cherchés en dernier. */
  readonly file: FileId;
  readonly section: string;
};

/** Contenu d'un paragraphe d'une heure. */
export type HourItem = HourTextPiece | HourPsalmPiece | HourOmission | HourAbsence;

/** Paragraphe d'une heure. */
export type HourBlock = {
  /** Titre latin de la source (« Ad Nocturnum », « Lectio 1 »), ou `null`. Jamais fabriqué. */
  readonly title: string | null;
  readonly items: readonly HourItem[];
};

/** Partie d'une heure. */
export type HourPart = {
  readonly key: HourPartKey;
  /**
   * Titre de la section, tel que la base l'écrit (« Capitulum Hymnus Versus »), sur la première partie de cette section ;
   * `null` pour les suivantes (l'hymne, après le capitule) et pour ce qui n'a pas de titre (prélude). Dans une heure
   * écrite en entier, pas de gabarit : le titre est celui que le texte ouvre par « #… » (« Oratio »), et `null` avant le
   * premier.
   */
  readonly title: string | null;
  /** Vide si la partie est omise, ou si aucun fournisseur ne la compose. */
  readonly blocks: readonly HourBlock[];
  /** Partie entière omise, ou `null` si elle est dite. */
  readonly omission: HourOmission | null;
  /**
   * Faux : aucun fournisseur ne compose cette partie, ou un de ses morceaux (`HourScriptCall` : une leçon de Matines). Ni
   * un texte, ni une omission, ni une lacune de la base : l'app dit qu'elle manque. Vrai partout depuis la réunion des
   * huit heures, et au Petit Office (L16) : le champ ne sert plus qu'à un fournisseur qu'on écrirait à moitié.
   */
  readonly isAssembled: boolean;
};

/** Heure composée, dans l'ordre où elle se dit. */
export type ComposedHour = {
  readonly office: HourOffice | LittleOffice;
  /** Parties, dans l'ordre du gabarit (`docs/office.md`, 2.1). */
  readonly parts: readonly HourPart[];
  /** Explication des textes, à la suite de celle du choix de l'office (`office.explanation`). */
  readonly explanation: HourExplanation;
};
