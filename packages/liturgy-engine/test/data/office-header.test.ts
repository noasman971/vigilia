// En-têtes d'un fichier (lot P09) : clé, variante gardée, conditions, renvois, rang après [Officium],
// [Rule] en lignes, domaine de lecture. Données en mémoire, valeurs de remplissage.
import { describe, expect, it } from 'vitest';
import {
  appendToRankTitle,
  createHeaderConditionContext,
  findHeaderReadingDomain,
  findLatinFileDomain,
  isLatinFile,
  makeCalendarHeadersKey,
  matchesRule,
  normalizeFileId,
  parseCivilDate,
  parseRankLine,
  parseRuleLines,
  readHeaderSection,
  readPerlNumber,
  readRankLine,
  replaceRankNumber,
  selectVariant,
} from '../../src/index.ts';
import { createTestCalendarData, type TestHeader } from '../support/calendar-data.ts';

const header = (
  file: string,
  section: string,
  text: string,
  extra: Partial<TestHeader> = {},
): TestHeader => ({
  domain: 'horas',
  file,
  section,
  text,
  ...extra,
});

describe('makeCalendarHeadersKey', () => {
  it('domaine et fichier séparés par « : »', () => {
    expect(makeCalendarHeadersKey('missa', 'Sancti/10-07')).toBe('missa:Sancti/10-07');
  });
});

describe('selectVariant', () => {
  const variants = [
    { variantCondition: '', text: 'prima', isDayDependent: false },
    { variantCondition: 'rubrica 1960', text: 'secunda', isDayDependent: false },
    { variantCondition: 'die Epiphaniæ', text: 'tertia', isDayDependent: false },
  ];

  it('la dernière variante vraie (1960 par défaut) ; une condition inconnue n’est pas vraie', () => {
    expect(selectVariant(variants, {})?.text).toBe('secunda');
    expect(selectVariant(variants, { rubricsVersion: 'Rubrics 1570' })?.text).toBe('prima');
    expect(selectVariant([], {})).toBeNull();
  });
});

describe('readHeaderSection', () => {
  const data = createTestCalendarData({
    headers: [
      header('Sancti/01-01', 'Rule', 'Gloria\n(sed feria 1) Credo\nPrefatio=Nat', { isDayDependent: true }),
      header('Sancti/01-02', 'Rank', '@Sancti/01-01:Rank'),
      header('Sancti/01-01', 'Rank', 'Titulus;;Duplex;;5;;ex C1'),
      header('Sancti/01-03', 'Rank', 'Titulus;;Feria;;1', { condition: 'rubrica 1570' }),
    ],
  });
  const sunday = createHeaderConditionContext(parseCivilDate('2026-01-04'), 'horas');
  const monday = createHeaderConditionContext(parseCivilDate('2026-01-05'), 'horas');

  it('conditions des lignes appliquées le jour donné', () => {
    expect(readHeaderSection(data, { domain: 'horas', file: 'Sancti/01-01', section: 'Rule' }, sunday)).toBe(
      'Credo\nPrefatio=Nat',
    );
    expect(readHeaderSection(data, { domain: 'horas', file: 'Sancti/01-01', section: 'Rule' }, monday)).toBe(
      'Gloria\nPrefatio=Nat',
    );
  });

  it('renvoi d’une ligne suivi dans le même domaine', () => {
    expect(readRankLine(data, 'horas', 'Sancti/01-02', sunday)).toBe('Titulus;;Duplex;;5;;ex C1');
  });

  it('section absente ce jour-là : null, même si le nom existe', () => {
    expect(readRankLine(data, 'horas', 'Sancti/01-03', sunday)).toBeNull();
    expect(readRankLine(data, 'horas', 'Sancti/09-09', sunday)).toBeNull();
  });

  it('lecteur de la messe : fichier absent de missa lu dans horas, renvoi suivi depuis missa', () => {
    const layered = createTestCalendarData({
      headers: [
        header('Sancti/10-DP', 'Rank', '@Sancti/10-07:Rank'),
        header('Sancti/10-07', 'Rank', 'Titulus;;Duplex;;3'),
        { domain: 'missa', file: 'Sancti/10-07', section: 'Rank', text: 'Titulus;;Duplex;;4' },
      ],
    });
    expect(readRankLine(layered, 'horas', 'Sancti/10-DP', {})).toBe('Titulus;;Duplex;;3');
    expect(readRankLine(layered, 'missa', 'Sancti/10-DP', {})).toBe('Titulus;;Duplex;;4');
    expect(readRankLine(data, 'missa', 'Sancti/01-01', sunday)).toBe('Titulus;;Duplex;;5;;ex C1');
  });
});

describe('readRankLine', () => {
  it('titre pris dans [Officium], espaces de fin ôtés ; ligne sans « ;; » gardée', () => {
    const data = createTestCalendarData({
      headers: [
        header('Sancti/02-01', 'Rank', '\nTitulus vetus;;Simplex;;1.1;;vide C4'),
        header('Sancti/02-01', 'Officium', 'Titulus novus  '),
        header('Sancti/02-02', 'Rank', 'Sine separatore'),
        header('Sancti/02-02', 'Officium', 'Titulus'),
      ],
    });
    expect(readRankLine(data, 'horas', 'Sancti/02-01', {})).toBe('Titulus novus;;Simplex;;1.1;;vide C4');
    expect(readRankLine(data, 'horas', 'Sancti/02-02', {})).toBe('Sine separatore');
  });
});

describe('createHeaderConditionContext', () => {
  it('sujets du jour : férie, heure, messe, mois, année', () => {
    expect(createHeaderConditionContext(parseCivilDate('2024-02-25'), 'missa').subjects).toEqual({
      feria: '1',
      ad: 'missam',
      missa: '1',
      mense: '2',
      anno: 'bissextili',
    });
    expect(createHeaderConditionContext(parseCivilDate('2026-12-19'), 'horas').subjects).toMatchObject({
      feria: '7',
      ad: 'Laudes',
      missa: '',
      anno: 'communi',
    });
  });
});

describe('parseRankLine et ses retouches', () => {
  it('quatre champs ; nombre lu comme Perl', () => {
    expect(parseRankLine('Titulus;;Duplex I classis;;6.01;;ex C2')).toEqual({
      line: 'Titulus;;Duplex I classis;;6.01;;ex C2',
      title: 'Titulus',
      oldRank: 'Duplex I classis',
      rank: 6.01,
      commune: 'ex C2',
    });
    expect(parseRankLine('Titulus;;Feria;;').rank).toBe(0);
    expect(readPerlNumber(' 2.1 Adv')).toBe(2.1);
    expect(readPerlNumber('nihil')).toBe(0);
  });

  it('remplacement du premier « ;;2.1 » ; titre allongé, champs vides de fin ôtés', () => {
    const rank = parseRankLine('Feria III Adv;;Feria major;;2.1;;');
    expect(replaceRankNumber(rank, '2.1', '4.9').line).toBe('Feria III Adv;;Feria major;;4.9;;');
    expect(replaceRankNumber(rank, '5', '6')).toBe(rank);
    expect(appendToRankTitle(rank, ' III. Septembris').line).toBe(
      'Feria III Adv III. Septembris;;Feria major;;2.1',
    );
  });
});

describe('parseRuleLines', () => {
  it('lignes non vides ; motif cherché dans le texte', () => {
    const rule = parseRuleLines('  Gloria \n\nCredo');
    expect(rule.lines).toEqual(['Gloria', 'Credo']);
    expect(matchesRule(rule, /Credo/u)).toBe(true);
    expect(parseRuleLines(null)).toEqual({ text: '', lines: [] });
  });
});

describe('domaine de lecture (checklatinfile, setupstring)', () => {
  const data = createTestCalendarData({
    headers: [
      header('Sancti/07-16sab', 'Rank', 'Titulus;;Feria;;1.4'),
      header('Commune/C10', 'Rank', 'Titulus;;Simplex;;1.3'),
      { domain: 'missa', file: 'Commune/C10', section: 'Rank', text: 'Titulus;;Simplex;;1.3' },
      { domain: 'missa', file: 'Commune/Propaganda', section: 'Rank', text: 'Titulus;;Feria;;1' },
    ],
  });

  it('office : l’office seulement', () => {
    expect(findLatinFileDomain(data, 'horas', 'Sancti/07-16sab')).toBe('horas');
    expect(findLatinFileDomain(data, 'horas', 'Commune/Propaganda')).toBeNull();
  });

  it('messe : la messe, sinon l’office ; un commun « C1… » est lu dans l’office', () => {
    expect(findLatinFileDomain(data, 'missa', 'Sancti/07-16sab')).toBe('horas');
    expect(findLatinFileDomain(data, 'missa', 'Commune/Propaganda')).toBe('missa');
    expect(findLatinFileDomain(data, 'missa', 'Commune/C10')).toBe('horas');
    expect(findHeaderReadingDomain(data, 'missa', 'Commune/C10')).toBe('horas');
    expect(findHeaderReadingDomain(data, 'missa', 'Sancti/07-16sab')).toBe('horas');
    expect(findHeaderReadingDomain(data, 'missa', 'Sancti/99-99')).toBeNull();
  });

  it('« dossier/../ » ôté avant la recherche', () => {
    expect(normalizeFileId('Sancti/../Commune/Propaganda')).toBe('Commune/Propaganda');
    expect(normalizeFileId('Sancti/01-01')).toBe('Sancti/01-01');
    expect(isLatinFile(data, 'missa', 'Sancti/../Commune/Propaganda')).toBe(true);
    expect(isLatinFile(data, 'horas', 'Sancti/../Commune/Propaganda')).toBe(false);
  });
});
