// Types de l'office divin (lot L1 ; ADR 0010, section 3). Aucun calcul n'existe encore : ce fichier garde ce
// que les types doivent savoir dire, sur des jours relevés dans Divinum Officium. Un type trop pauvre ne
// compile plus ici, et `npm run typecheck` échoue (il couvre les tests).
import { describe, expect, it } from 'vitest';
import {
  parseRuleLines,
  type ComposedHour,
  type HourOffice,
  type HourRules,
  type HourRuleSet,
  type LittleOffice,
  type MatinsRule,
  type OfficeRule,
  type RuleLines,
} from '../../src/index.ts';

const EMPTY_MATINS: MatinsRule = {
  hasNineLessons: false,
  forcesNineLessons: false,
  isVotiveNocturn: false,
  specialAntiphonNumber: null,
  hasSecondInvitatoryForm: false,
  hasPluralBlessing: false,
  hasNoBlessings: false,
  firstLesson: null,
  firstNocturnOnlyIn: null,
  usesOccurringScripture: false,
  lessonsFromCommune: [],
  apostleBooks: [],
  specialLesson: null,
  hasFerialResponsories: false,
  teDeum: 'season',
};

/** Règle sans aucun mot connu : chaque exemple n'écrit que ce que dit la sienne. */
const EMPTY_RULE: OfficeRule = {
  majorHourPsalms: 'season',
  minorHourPsalms: 'season',
  hasPsalm53AtPrime: false,
  hasSecondLaudsScheme: false,
  fifthVespersPsalm: { psalm: null, secondVespersPsalm: null, isIgnored: false },
  minorHourAntiphons: 'season',
  omissions: [],
  chapterReplacement: 'never',
  hasRequiemInsteadOfGloria: false,
  hasOnlyAveAtOpening: false,
  hasSpecialConclusion: false,
  omitsPretiosa: false,
  usesConfessorHymn: false,
  allowsFerialPreces: false,
  hasLitanyAtLauds: false,
  doxology: null,
  matins: EMPTY_MATINS,
  oration: {
    hasSundayCollect: false,
    isWithinEpiphanyOctave: false,
    hasSingleConclusion: false,
    isLimited: false,
    omitsAllCommemorations: false,
    hasNoCommemoration: false,
    ignoresOwnCommemoration: false,
    hasNoSundayCommemoration: false,
  },
  unknownWords: [],
};

describe('types de l’office : ce qu’ils savent dire', () => {
  it('2 octobre : « Psalmi Dominica » et « Horas1960 feria » dans la même règle', () => {
    // DO, 2026-10-02 (vendredi) : Laudes 92, 99, 62, 210, 148, du dimanche ; Tierce 79 et 81, du vendredi.
    const guardianAngels: OfficeRule = {
      ...EMPTY_RULE,
      majorHourPsalms: 'sunday',
      minorHourPsalms: 'feria',
      minorHourAntiphons: 'lauds',
      fifthVespersPsalm: { psalm: 116, secondVespersPsalm: 137, isIgnored: false },
      matins: { ...EMPTY_MATINS, hasNineLessons: true },
    };
    expect([guardianAngels.majorHourPsalms, guardianAngels.minorHourPsalms]).toEqual(['sunday', 'feria']);
    // Triduum : « Psalmi minores Dominica » ne touche que les petites heures et Complies.
    const triduum: OfficeRule = { ...EMPTY_RULE, minorHourPsalms: 'sunday' };
    expect([triduum.majorHourPsalms, triduum.minorHourPsalms]).toEqual(['season', 'sunday']);
  });

  it('16 août : le cinquième psaume des Vêpres vient de la règle du commun, pas de celle du saint', () => {
    // DO, 2027-08-16, Vêpres : 109, 110, 111, 112, 116. Seul `Commune/C5` dit « Psalm5 Vespera=116 ».
    const confessorCommune: OfficeRule = {
      ...EMPTY_RULE,
      majorHourPsalms: 'sunday',
      minorHourPsalms: 'sunday',
      minorHourAntiphons: 'lauds',
      fifthVespersPsalm: { psalm: 116, secondVespersPsalm: null, isIgnored: false },
    };
    const rules: HourRules = {
      office: { ...EMPTY_RULE, matins: { ...EMPTY_MATINS, hasNineLessons: true } },
      commune: confessorCommune,
      exCommune: confessorCommune,
      commemoration: null,
      scripture: null,
    };
    expect(rules.office.fifthVespersPsalm.psalm).toBeNull();
    expect(rules.commune?.fifthVespersPsalm.psalm).toBe(116);
  });

  it('samedi de la Vierge : le commun est « vide », la ligne de rang dit « ex » : deux faits distincts', () => {
    // DO, 2026-01-03, None : `$communetype` « vide », ligne de [Rank] « …;;ex C10b ».
    const lines: HourRuleSet<RuleLines> = {
      office: parseRuleLines('vide C10\nSpecial Lectio 3\nex C10b'),
      commune: parseRuleLines('vide C10\nSpecial Lectio 3'),
      exCommune: parseRuleLines('vide C10\nSpecial Lectio 3'),
      commemoration: null,
      scripture: null,
    };
    const saturday: Pick<HourOffice, 'commune' | 'ruleLines'> = {
      commune: { type: 'vide', name: 'Commune/C10b' },
      ruleLines: lines,
    };
    expect(saturday.commune?.type).toBe('vide');
    expect(saturday.ruleLines.exCommune).not.toBeNull();
  });

  it('Petit Office : ni mémoire, ni office concurrent, ni Écriture du jour', () => {
    // Si `LittleOffice` offrait l'un de ces champs, sa directive deviendrait inutile, et le typecheck échouerait.
    const readsOfTheDay = [
      // @ts-expect-error -- aucune mémoire du jour.
      (office: LittleOffice) => office.commemorations,
      // @ts-expect-error -- aucune concurrence.
      (office: LittleOffice) => office.concurrent,
      // @ts-expect-error -- aucune Écriture courante.
      (office: LittleOffice) => office.scriptureFile,
    ];
    expect(readsOfTheDay).toHaveLength(3);
    // Une partie qui lit les mémoires doit d'abord regarder `kind`.
    const listCommemorations = (office: ComposedHour['office']) =>
      office.kind === 'day' ? office.commemorations : [];
    expect(listCommemorations({ kind: 'little-office' } as LittleOffice)).toEqual([]);
  });
});
