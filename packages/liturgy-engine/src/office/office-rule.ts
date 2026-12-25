// Mots de la [Rule] que lit l'office, d'après specmatins.pl, specials.pl, specials/psalmi.pl, specials/orationes.pl,
// specials/preces.pl, specials/specprima.pl, horascommon.pl, horas.pl et horasscripts.pl de Divinum Officium (motifs
// repris tels quels) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Lecture fermée d'une [Rule] (lot L3 ; ADR 0010, section 5.2 ; `docs/office.md`, section 11).
 *
 * Deux lectures de la même section, qui ne se remplacent pas :
 *
 * 1. **Les champs** : chaque mot est cherché comme DO le cherche, par le même motif, sur la section entière, avec la
 *    même casse. Les motifs de DO n'ont pas d'ancre. Là où il n'écrit pas `/i`, une autre casse n'est pas lue. Une
 *    exception, « Limit … Oratio », que DO cherche des deux façons : `isLimited` suit `/i`, et une autre casse va dans
 *    `unknownWords`.
 * 2. **Les mots inconnus** : chaque ligne doit être couverte d'un bout à l'autre par un mot de `RULE_WORDS`, lu ou
 *    ignoré avec sa raison. Une autre ligne va dans `unknownWords`, même si un motif de DO en reconnaît un morceau :
 *    rien ne se perd sans bruit.
 *
 * Aucun fichier n'est cherché ici : le lot L6 donne les lignes. Dans quelle règle un mot se cherche : `hour-rules.ts`.
 *
 * Lignes de Perl : `sm` specmatins.pl, `sp` specials.pl, `ps` specials/psalmi.pl, `or` specials/orationes.pl, `pc`
 * specials/preces.pl, `pp` specials/specprima.pl, `hc` horascommon.pl, `ho` horas.pl, `hs` horasscripts.pl, `pr`
 * missa/propers.pl ; relues au commit épinglé le 24 décembre 2026.
 */
import { matchesRule, type RuleLines } from '../data/rule-lines.ts';
import type {
  ChapterReplacement,
  FifthVespersPsalm,
  FirstLessonRule,
  MatinsRule,
  MinorHourAntiphons,
  MinorHourPsalms,
  NocturnLessonsSource,
  OfficeHour,
  OfficeRule,
  OrationRule,
  RuleOmission,
} from './office-types.ts';

/**
 * Ce que l'office de 1960 fait d'un mot.
 *
 * - `read` : un champ d'`OfficeRule` le dit.
 * - `commune` : nom du commun ; il vient de [Rank] (`readCommuneReference`). Deux champs en gardent un effet propre
 *   (`omitsPretiosa`, `usesConfessorHymn`).
 * - `precedence` : lu par l'occurrence et la concurrence, qui testent elles-mêmes la section.
 * - `not-ported` : DO le lit, le moteur pas encore, faute de réponse du propriétaire (ADR 0010, section 2).
 * - `other-versions` : lu par d'autres versions des rubriques, ou sans effet en 1960.
 * - `mass` : lu par la messe seule.
 * - `never-read` : aucun code de DO ne le lit ; fautes de frappe supposées comprises.
 */
export type RuleWordUse =
  'read' | 'commune' | 'precedence' | 'not-ported' | 'other-versions' | 'mass' | 'never-read';

/** Mot connu : motif de la **ligne entière**, et ce que l'office en fait. */
export type RuleWord = { readonly pattern: RegExp; readonly use: RuleWordUse };

/** Mots qu'une ligne « Omit » peut nommer. « finalis », « Officium », « Capituli » finissent un titre. */
const OMITTED_TITLES =
  '(?: (?:Incipit|Invitatorium|Hymnus|Capitulum|Lectio|Commemoratio|Antiphona|finalis|Preces|Suffragium|Conclusion|Martyrologium|De|Officium|Capituli))+';

/**
 * Nom d'un commun (`C4b-1`), avec sa majuscule, comme `sp` l. 302 et 539 la demandent, ou d'un office pris pour
 * commun (`Pasc0-0`, `Sancti/12-25`, `aliquibus locis/C4b-3`).
 */
const COMMUNE_NAME =
  '(?:C[0-9]+[A-Za-z]*(?:-[0-9]+[a-z]*)?|Pasc[0-9]-[0-9]|(?:[A-Za-z]+(?: locis)?/)+[A-Za-z0-9-]+)';

const words = (use: RuleWordUse, ...patterns: readonly RegExp[]): readonly RuleWord[] =>
  patterns.map((pattern) => ({ pattern, use }));

/**
 * Tous les mots connus. La casse suit DO : un mot qu'il cherche sans `/i` n'a pas de `/i` ici, et une autre casse
 * reste inconnue. Les motifs valent après `cleanLine` (point-virgule final et condition inerte ôtés).
 */
export const RULE_WORDS: readonly RuleWord[] = [
  // Matines (`docs/office.md`, 11.1).
  ...words(
    'read',
    /^9 lectiones(?: 1960)?$/i,
    /^Votive nocturn$/i,
    /^Ant Matutinum [0-9]+ special$/i,
    /^Invit2$/i,
    /^Quorum Festum$/,
    // Sans `/i`, quoique `sm` et `or` l. 159 en aient un : `sp` l. 260 n'en a pas. Une autre casse se signale.
    /^Limit Benedictiones Oratio$/,
    /^Special Lectio [0-9]+$/,
    /^Lectio1 (?:tempora|TempNat|OctNat|Quad|QT)$/i,
    /^in [123] Nocturno Lectiones ex (?:Commun[ei]|C\d+[a-z]*) in \d+ loco$/i,
    // 22 novembre, sans « in » : `sm` l. 980 ne s'y trouve pas, l. 968 si. Section simple du commun du jour.
    /^in [123] Nocturno Lectiones ex Commune 1 loco$/i,
    /^scriptura1960$/i,
    /^Responsory Feria$/i,
    /^Feria Te Deum$/i,
    /^no Te Deum$/,
    /^StJamesRule=(?:1 )?[a-z,|á]+$/i,
  ),
  // Psaumes et antiennes (11.2).
  ...words(
    'read',
    /^Psalmi(?: minores)? Dominica$/i,
    /^Antiphonas horas$/i,
    /^Minores sine Antiphona$/i,
    /^Horas1960 feria$/i,
    /^Prima=53$/i,
    /^Laudes 2$/i,
    /^Psalm5 Vespera3?=[0-9]+$/i,
    /^no Psalm5$/i,
  ),
  // Parties omises ou remplacées (11.3).
  ...words(
    'read',
    new RegExp(`^Omit ad Matutinum${OMITTED_TITLES}$`),
    new RegExp(`^Omit${OMITTED_TITLES}(?: mute)?$`, 'i'),
    /^Capitulum Versum 2(?: ad Laudes tantum| ad Laudes et Vesperas)?$/i,
    /^Special Conclusio$/i,
    /^Requiem gloria$/i,
    /^Ave only$/i,
    /^Preces feriales$/i,
    /^Laudes Litania$/i,
    /^Doxology=(?:Nat|Epi|Pasch|Asc|Corp|Heart)$/i,
  ),
  // Oraison et mémoires (11.4).
  ...words(
    'read',
    /^Oratio Dominica$/i,
    /^Infra octavam Epiphaniæ Domini$/i,
    /^Sub unica concl(?:usione)?$/i,
    /^no commemoration?$/i,
    /^nocomm1960$/i,
    /^No Sunday commemoratio$/i,
  ),
  // Commun, avec la marque « mtv » : en 1960, elle ne change plus rien (`sp` l. 539).
  ...words('commune', new RegExp(`^(?:ex|vide) ${COMMUNE_NAME}(?:;-1)?(?:; ?mtv)?$`), /^m\.t\.v\.$/i),
  // `hc` l. 400, 492-500, 1054, 1241-1342, 1808 ; 1790 ; 1044 ; 1143.
  ...words(
    'precedence',
    /^Festum Domini$/,
    /^Tempora none$/i,
    /^No prima vespera$/i,
    /^No secunda vesperas?$/i,
  ),
  // `sm` l. 1878-1879 : reports de l'Écriture. Un seul joue en 1960, le 12 janvier avant un dimanche 13, et le moteur
  // le connaît sans ce mot (`january12Scripture` ; `docs/office.md`, 5.5).
  ...words('not-ported', /^Initia cum Responsory$/i),
  ...words(
    'other-versions',
    // `sm` l. 398 (script affiché), 408 (trident).
    /^1 nocturn$/i,
    // `sm` l. 769, 1142, 1797 : avant 1960.
    /^1 et 2 lectiones$/i,
    // Monastique ; et sujet « 3 lectionum » des conditions (`SS` l. 249), lu par `text-conditions.ts`.
    /^3 lectiones$/i,
    // `sm` l. 224 : en 1960, vrai quoi qu'elle dise.
    /^Matins simplex$/,
    // `sm` l. 1091, 1125 : avant 1960.
    /^Contract8$/i,
    /^no93$/i,
    // `sp` l. 711 : l'office de 1960 n'a plus de suffrage.
    /^no suffragium$/i,
    // `ps` l. 387 : trident.
    /^Feria$/i,
  ),
  // `pr` l. 344-354, 420, 926-928, 1002-1018, 1050, 1094-1110, 1292-1303.
  ...words(
    'mass',
    /^(?:no )?Gloria$/i,
    /^(?:no )?Credo$/i,
    /^CredoDA$/i,
    /^Prefatio=\S.*$/i,
    /^Suffr(?:agium)?=\S.*$/i,
    /^Comkey=[0-9]+$/i,
    /^Sequentia$/i,
    /^Evangelium non appropriatum$/i,
  ),
  ...words(
    'never-read',
    /^Una Antiphona$/,
    /^Versum Feria$/,
    /^Special Benedictio$/,
    /^Symbolum Athanasium$/,
    /^Ipsa Virgo Virginum$/,
    /^BMV$/,
    /^[Pp]roper$/,
    /^proprium$/,
    /^Duplex$/,
    /^Domini$/,
    /^[Cc]ommemoratio3$/,
    /^Responsory9$/,
    /^Divinum auxilium$/,
    // 6 mars : la forme féminine de la bénédiction vient du titre et du commun (`cujus_q`, `sm` l. 480-499).
    /^Quarum festum$/,
    // Fautes de frappe supposées, que les motifs de DO ne lisent pas : 29 juin, 25 janvier, octave des Défunts.
    /^nor commemoratio$/,
    /^Psalm5Vespera=116$/,
    /^Vespera Defunctorum$/,
  ),
];

/**
 * Ligne sans ce qui ne compte pas : points-virgules et espaces de la fin, et condition collée à la fin
 * (« Limit Benedictiones Oratio(rubrica 1955 aut rubrica 196) »). DO n'évalue une condition qu'en tête de ligne
 * (`SS`, `process_conditional_lines`) : celle-là reste du texte, sans effet, et le mot qui la précède est lu.
 */
function cleanLine(line: string): string {
  return line.replace(/\(rubrica [^()]*\)$/, '').replace(/[;\s]+$/, '');
}

/** Mot connu qui couvre la ligne entière, ou `null`. */
export function findRuleWord(line: string): RuleWord | null {
  const cleaned = cleanLine(line);
  return RULE_WORDS.find(({ pattern }) => pattern.test(cleaned)) ?? null;
}

/** Nombre que capture le motif dans la section, ou `null`. */
function readNumber(rule: RuleLines, pattern: RegExp): number | null {
  const match = pattern.exec(rule.text);
  return match === null ? null : Number(match[1]);
}

/** « Horas1960 feria » remet la férie après « Psalmi (minores) Dominica » (`ps` l. 98-110). */
function readMinorHourPsalms(rule: RuleLines): MinorHourPsalms {
  if (matchesRule(rule, /horas1960 feria/i)) return 'feria';
  return matchesRule(rule, /Psalmi\s*(?:minores)*\s*Dominica/i) ? 'sunday' : 'season';
}

/**
 * « Minores sine Antiphona » ôte l'antienne en dernier (`ps` l. 261-264), quoi que « Antiphonas horas » ait choisi
 * (`sp` l. 550) : au triduum, la règle porte les deux.
 */
function readMinorHourAntiphons(rule: RuleLines): MinorHourAntiphons {
  if (matchesRule(rule, /Minores sine Antiphona/i)) return 'none';
  return matchesRule(rule, /Antiphonas horas/i) ? 'lauds' : 'season';
}

/** Cinquième psaume des Vêpres (`ps` l. 577-585) : « Psalm5Vespera=116 », sans espace, n'est pas lu. */
function readFifthVespersPsalm(rule: RuleLines): FifthVespersPsalm {
  return {
    psalm: readNumber(rule, /Psalm5 Vespera=([0-9]+)/i),
    secondVespersPsalm: readNumber(rule, /Psalm5 Vespera3=([0-9]+)/i),
    isIgnored: matchesRule(rule, /no Psalm5/i),
  };
}

/** Mots d'une ligne « Omit » qui ne nomment pas une partie. `mute` n'ôte qu'un commentaire (`sp` l. 106). */
const OMIT_DIRECTIVES: ReadonlySet<string> = new Set(['ad', 'Matutinum', 'mute']);

/**
 * Parties omises (`sp` l. 89-95). DO cherche « Omit », puis, sur la même ligne, une espace suivie du titre. « Omit ad
 * Matutinum », avec cette casse, se cherche dans toute la section : il borne alors **chaque** ligne « Omit ».
 */
function readOmissions(rule: RuleLines): readonly RuleOmission[] {
  const isMatinsOnly = matchesRule(rule, /Omit ad Matutinum/);
  return rule.text.split('\n').flatMap((line) => {
    const match = /Omit(.*)$/i.exec(line);
    if (match === null) return [];
    return match[1]!
      .split(/[\s;]+/)
      .filter((word) => word !== '' && !OMIT_DIRECTIVES.has(word))
      .map((section) => ({ section, isMatinsOnly }));
  });
}

/** Verset à la place du capitule (`sp` l. 61-72) : le premier « Capitulum Versum 2 » donne ses heures. */
function readChapterReplacement(rule: RuleLines): ChapterReplacement {
  const match = /Capitulum Versum 2(.*)$/im.exec(rule.text);
  if (match === null) return 'never';
  if (/ad Laudes tantum/i.test(match[1]!)) return 'lauds';
  return /ad Laudes et Vesperas/i.test(match[1]!) ? 'lauds-and-vespers' : 'all-hours';
}

/** Leçons du Ier nocturne : la première branche vraie l'emporte (`sm` l. 818-822). */
function readFirstLesson(rule: RuleLines): FirstLessonRule | null {
  const christmas = /Lectio1 (Oct|Temp)Nat/i.exec(rule.text);
  if (christmas !== null) return /oct/i.test(christmas[1]!) ? 'christmas-octave' : 'christmas-season';
  return matchesRule(rule, /Lectio1 tempora/i) ? 'tempora' : null;
}

/** « Lectio1 Quad », « Lectio1 QT » (`sm` l. 916-917). */
function readFirstNocturnRestriction(rule: RuleLines): MatinsRule['firstNocturnOnlyIn'] {
  if (matchesRule(rule, /Lectio1 Quad/i)) return 'lent';
  return matchesRule(rule, /Lectio1 QT/i) ? 'ember-days' : null;
}

/**
 * Leçons prises à un commun (`sm` l. 968-985). La ligne compte dès qu'elle dit « in 1 Nocturno Lectiones ex » ; le
 * nom et la série ne se lisent que sous la forme entière « … in 2 loco », et une série 1 est la section simple.
 */
function readLessonsFromCommune(rule: RuleLines): readonly NocturnLessonsSource[] {
  return ([1, 2, 3] as const).flatMap((nocturn) => {
    if (!new RegExp(`in ${nocturn} Nocturno Lectiones ex`, 'i').test(rule.text)) return [];
    const source = new RegExp(
      `in ${nocturn} Nocturno Lectiones ex (Commun[ei]|C\\d+[a-z]*) in (\\d+) loco`,
      'i',
    ).exec(rule.text);
    if (source === null) return [{ nocturn, commune: null, place: null }];
    const place = Number(source[2]);
    return [
      {
        nocturn,
        commune: /^Commun[ei]$/i.test(source[1]!) ? null : source[1]!,
        place: place > 1 ? place : null,
      },
    ];
  });
}

/** Livres d'un apôtre (`sm` l. 905). DO finit le nom à une espace ou à la fin de la ligne. */
function readApostleBooks(rule: RuleLines): readonly string[] {
  return /StJamesRule=((?:1 )?[a-z,|á]+)(?=\s|$)/i.exec(rule.text)?.[1]!.split(/[,|]/) ?? [];
}

/** *Te Deum* : « no Te Deum », avec cette casse, l'emporte (`sm` l. 1515, 1521). */
function readTeDeum(rule: RuleLines): MatinsRule['teDeum'] {
  if (matchesRule(rule, /no Te Deum/)) return 'omitted';
  return matchesRule(rule, /Feria Te Deum/i) ? 'forced' : 'season';
}

/** Mots de Matines (`docs/office.md`, 11.1). */
function readMatinsRule(rule: RuleLines): MatinsRule {
  return {
    hasNineLessons: matchesRule(rule, /9 lectiones/i), // sm 334, 511, 1503, 1507
    forcesNineLessons: matchesRule(rule, /9 lectiones 1960/i), // sm 1571
    isVotiveNocturn: matchesRule(rule, /votive nocturn/i), // sm 451
    specialAntiphonNumber: readNumber(rule, /Ant Matutinum ([0-9]+) special/i), // sm 297
    hasSecondInvitatoryForm: matchesRule(rule, /Invit2/i), // sm 101
    hasPluralBlessing: matchesRule(rule, /Quorum Festum/), // sm 481, avec cette casse
    hasNoBlessings: matchesRule(rule, /Limit.*?Benedictio/i), // sm 673, 689, 1312, 1429
    firstLesson: readFirstLesson(rule),
    firstNocturnOnlyIn: readFirstNocturnRestriction(rule),
    usesOccurringScripture: matchesRule(rule, /scriptura1960/i), // sm 869, 1353, 1954
    lessonsFromCommune: readLessonsFromCommune(rule),
    apostleBooks: readApostleBooks(rule),
    specialLesson: readNumber(rule, /Special Lectio ([0-9]+)/), // sm 1078, avec cette casse
    hasFerialResponsories: matchesRule(rule, /Responsory Feria/i), // sm 1352
    teDeum: readTeDeum(rule),
  };
}

/** Mots de l'oraison et des mémoires (`docs/office.md`, 11.4). */
function readOrationRule(rule: RuleLines): OrationRule {
  return {
    hasSundayCollect: matchesRule(rule, /Oratio Dominica/i), // or 55, 730
    isWithinEpiphanyOctave: matchesRule(rule, /Infra octavam Epiphaniæ Domini/i), // or 49, 386
    hasSingleConclusion: matchesRule(rule, /Sub unica conc/i), // or 220
    // or 159. DO relit ce mot avec sa casse pour Prime et Complies (sp 260) : une autre casse y serait sans effet.
    isLimited: matchesRule(rule, /Limit.*?Oratio/i),
    omitsAllCommemorations: matchesRule(rule, /omit .*? commemoratio/i), // or 248
    hasNoCommemoration: matchesRule(rule, /no commemoratio/i), // or 399, 510, 661
    ignoresOwnCommemoration: matchesRule(rule, /nocomm1960/i), // or 273, 400, 511
    hasNoSundayCommemoration: matchesRule(rule, /No Sunday commemoratio/i), // hc 1799
  };
}

/** Temps que propose « Doxology= », tel qu'il est écrit : DO en fait un nom de section (`pp` l. 118-138). */
function readDoxology(rule: RuleLines): string | null {
  return /Doxology=(Nat|Epi|Pasch|Asc|Corp|Heart)/i.exec(rule.text)?.[1] ?? null;
}

/**
 * Lit la [Rule] d'un fichier de l'office, quel qu'il soit : gagnant, commun, office commémoré, Écriture courante.
 * @param rule Section après conditions et renvois (`parseRuleLines`), avec les ajouts de DO le samedi de la Vierge.
 * @returns Un champ par mot lu ; dans `unknownWords`, les lignes de `rule.lines` qu'aucun mot de `RULE_WORDS` ne
 *   couvre, telles quelles.
 */
export function readOfficeRule(rule: RuleLines): OfficeRule {
  return {
    majorHourPsalms: matchesRule(rule, /Psalmi Dominica/i) ? 'sunday' : 'season', // ps 495, 497
    minorHourPsalms: readMinorHourPsalms(rule),
    hasPsalm53AtPrime: matchesRule(rule, /Prima=53/i), // ps 122
    hasSecondLaudsScheme: matchesRule(rule, /Laudes 2/i), // hc 1982
    fifthVespersPsalm: readFifthVespersPsalm(rule),
    minorHourAntiphons: readMinorHourAntiphons(rule),
    omissions: readOmissions(rule),
    chapterReplacement: readChapterReplacement(rule),
    hasRequiemInsteadOfGloria: matchesRule(rule, /Requiem gloria/i), // ho 306 ; hs 92, 106 ; sm 1587
    hasOnlyAveAtOpening: matchesRule(rule, /Ave only/i), // sp 131
    hasSpecialConclusion: matchesRule(rule, /Special Conclusio/i), // sp 380
    omitsPretiosa: matchesRule(rule, /ex C9/), // sp 302, avec cette casse
    usesConfessorHymn: matchesRule(rule, /C[45]/), // sp 539, avec cette casse
    allowsFerialPreces: matchesRule(rule, /Preces/i) && !matchesRule(rule, /Omit.*? Preces/i), // pc 17, 27
    hasLitanyAtLauds: matchesRule(rule, /Laudes Litania/i), // sp 362-364
    doxology: readDoxology(rule),
    matins: readMatinsRule(rule),
    oration: readOrationRule(rule),
    unknownWords: rule.lines.filter((line) => findRuleWord(line) === null),
  };
}

/**
 * Vrai si la règle omet une partie à cette heure (`sp` l. 89-95). DO compare le premier mot du titre sans la casse et
 * par le début : `Conclusio` est omis par « Conclusion ». « Capitulum Versum 2 » passe avant (`sp` l. 58-79) et garde
 * le capitule de Laudes (l. 90-94) : à l'appelant de lire `chapterReplacement` d'abord.
 * @param rule Règle de l'office.
 * @param titleWord Premier mot du titre dans le gabarit, sans « # » (`Capitulum` de `#Capitulum Hymnus Versus`).
 * @param hour Heure composée.
 */
export function omitsSection(rule: OfficeRule, titleWord: string, hour: OfficeHour): boolean {
  const title = titleWord.toLowerCase();
  return rule.omissions.some(
    ({ section, isMatinsOnly }) =>
      section.toLowerCase().startsWith(title) && (!isMatinsOnly || hour === 'matins'),
  );
}
