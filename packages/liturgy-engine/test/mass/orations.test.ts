// Oraisons de la messe (lot P13, port de `oratio`, `getcommemoratio`, `commemoratio`, `delconclusio`,
// `LectionesTemporum`, Mandatum) sur un contexte de composition écrit à la main. Textes de remplissage,
// aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import type { Commemoration } from '../../src/commemorations/commemoration.ts';
import { parseCivilDate, type DayOfWeek } from '../../src/dates/civil-date.ts';
import { countEmberLessons, composeEmberLessons } from '../../src/mass/ember-lessons.ts';
import { appendMandatum } from '../../src/mass/holy-week.ts';
import type { MassTexts } from '../../src/mass/mass-texts.ts';
import { replacePopeName, selectNameLine } from '../../src/text/oration-names.ts';
import { composeOration } from '../../src/mass/orations.ts';
import type { TestHeader } from '../support/calendar-data.ts';
import { createDecisionContext, createTestCalendarData } from '../support/calendar-data.ts';
import { officeHeaders } from '../support/liturgical-day.ts';
import { createTestTextLookup, missaSections, PRAYERS } from '../support/mass-texts.ts';

const WINNER = 'Sancti/07-07';
const DAY_ORATIONS = missaSections(WINNER, {
  Oratio: 'Oratio ficta.\n$Per Dominum',
  Secreta: 'Secreta ficta.\n$Per Dominum',
  Postcommunio: 'Postcommunio ficta.\n$Per Dominum',
});

/** Office commémoré : en-têtes et oraisons. */
function commemorated(file: string, title: string, rank = '1.1'): TestHeader[] {
  return [
    ...officeHeaders(file, `${title};;Simplex;;${rank}`),
    ...missaSections(file, {
      Oratio: `Oratio ${title}.\n$Per Dominum`,
      Secreta: `Secreta ${title}.\n$Per Dominum`,
    }),
  ];
}

const office = (file: string, id = file): Commemoration => ({
  id,
  file,
  origin: 'commemorated-office',
  key: '3300',
});

/** Mêmes mémoires aux trois oraisons, sans marque des textes absents (listes égales à la collecte). */
function sameForAll(items: readonly Commemoration[]): MassTexts['commemorations'] {
  const list = { items, isMissingShown: false };
  return { Oratio: list, Secreta: list, Postcommunio: list };
}

/** Réglages du contexte : `commemorations` donne la même liste aux trois oraisons. */
type TextsOverrides = Partial<Omit<MassTexts, 'commemorations'>> & {
  readonly commemorations?: readonly Commemoration[];
};

/** Contexte de composition : 7 juillet 2026, mardi, semaine `Pent05`, rang 3 par défaut. */
function buildTexts(headers: readonly TestHeader[], overrides: TextsOverrides = {}): MassTexts {
  const all = [...PRAYERS, ...headers];
  const data = createTestCalendarData({ headers: all });
  const date = parseCivilDate('2026-07-07');
  const decisions = createDecisionContext();
  const conditions = { subjects: {} };
  const reader = {
    data,
    texts: createTestTextLookup(all),
    domain: 'missa' as const,
    date,
    conditions,
    decisions,
    sources: [],
  };
  return {
    reader,
    headers: { data, domain: 'missa', date, conditions, decisions },
    massNumber: 1,
    winnerFile: WINNER,
    winner: { file: WINNER, overlay: null },
    commune: null,
    retained: null,
    week: 'Pent05',
    dayOfWeek: 2 as DayOfWeek,
    dayRank: 3,
    rule: '',
    communeRule: '',
    coronation: null,
    missionSundayCollect: null,
    showsRubrics: false,
    ...overrides,
    commemorations: sameForAll(overrides.commemorations ?? []),
  };
}

describe('composeOration : mémoires', () => {
  const headers = [
    ...DAY_ORATIONS,
    ...commemorated('Sancti/07-08', 'S. Primi'),
    ...commemorated('Sancti/07-09', 'S. Secundi'),
  ];

  it("mémoire d'un office : « _ », invitation, titre, conclusions ôtées puis la dernière remise", () => {
    const texts = buildTexts(headers, { commemorations: [office('Sancti/07-08')] });
    expect(composeOration(texts, 'Oratio')).toBe(
      '$Oremus\n\n\nOratio ficta.\n$Per Dominum\n\n\n_\n$Oremus\n\n!Commemoratio S. Primi\nv. Oratio S. Primi.\n$Per Dominum\n',
    );
  });

  it('secrète : ni invitation ni « _ » avant les mémoires', () => {
    const texts = buildTexts(headers, { commemorations: [office('Sancti/07-08')] });
    expect(composeOration(texts, 'Secreta')).toBe(
      '\nSecreta ficta.\n$Per Dominum\n\n\n!Commemoratio S. Primi\nv. Secreta S. Primi.\n$Per Dominum\n',
    );
  });

  it('jour de IIe classe : une seule mémoire composée (compte de DO)', () => {
    const list = [office('Sancti/07-08'), office('Sancti/07-09')];
    const texts = buildTexts(headers, { commemorations: list, dayRank: 5 });
    expect(composeOration(texts, 'Oratio')).not.toContain('S. Secundi');
    expect(composeOration(buildTexts(headers, { commemorations: list }), 'Oratio')).toContain('S. Secundi');
  });

  it('règle « omit … commemoratio » : aucune mémoire', () => {
    const texts = buildTexts(headers, {
      commemorations: [office('Sancti/07-08')],
      rule: 'omit ad commemoratio',
    });
    expect(composeOration(texts, 'Oratio')).toBe('$Oremus\n\n\nOratio ficta.\n$Per Dominum\n\n\n');
  });

  it('férie de rang inférieur à 2 : pas composée', () => {
    const feria = [
      ...officeHeaders('Tempora/Pent05-2', 'Feria;;Feria;;1'),
      ...missaSections('Tempora/Pent05-2', { Oratio: 'Oratio feriae.' }),
    ];
    const texts = buildTexts([...headers, ...feria], { commemorations: [office('Tempora/Pent05-2')] });
    expect(composeOration(texts, 'Oratio')).toBe('$Oremus\n\n\nOratio ficta.\n$Per Dominum\n\n\n');
  });

  it('texte inclus [Commemoratio Oratio] : « N. » en marque, titre gardé', () => {
    const embedded = missaSections('Sancti/07-10', {
      'Commemoratio Oratio': '!Commemoratio inclusa\nv. Oratio pro N. ficta.\n$Per Dominum',
    });
    const item: Commemoration = { id: 'x', file: 'Sancti/07-10', origin: 'embedded', key: '9900' };
    const texts = buildTexts([...headers, ...embedded], { commemorations: [item] });
    expect(composeOration(texts, 'Oratio')).toContain(
      '!Commemoratio inclusa\nv. Oratio pro <<N.>> ficta.\n$Per Dominum\n',
    );
  });
});

describe('composeOration : conclusion unique, Missions, couronnement', () => {
  const propagation = missaSections('Tempora/10-DUP', {
    'Commemoratio Oratio': '!Pro propagatione ficta\nOratio propagationis.\n$Per Dominum',
  });

  it("« Sub unica concl » : conclusion de l'oraison du jour ôtée", () => {
    const texts = buildTexts(DAY_ORATIONS, { rule: 'Sub unica concl' });
    expect(composeOration(texts, 'Oratio')).toBe('$Oremus\n\n\nOratio ficta.\n\n\n');
  });

  it('dimanche des Missions, option `sub-unica` : Propagation jointe sous une conclusion', () => {
    const texts = buildTexts([...DAY_ORATIONS, ...propagation], { missionSundayCollect: 'sub-unica' });
    expect(composeOration(texts, 'Oratio')).toBe(
      '$Oremus\n\n\nOratio ficta.\n\n\n!Pro propagatione ficta\nOratio propagationis.\n$Per Dominum\n\n',
    );
  });

  it('dimanche des Missions, option `commemoration` : conclusion ôtée, mémoire à part (liste du plan)', () => {
    const texts = buildTexts([...DAY_ORATIONS, ...propagation], { missionSundayCollect: 'commemoration' });
    expect(composeOration(texts, 'Oratio')).toBe('$Oremus\n\n\nOratio ficta.\n\n\n');
  });

  it('couronnement : conclusions ôtées, « $Papa », oraison du commun, accusatif du réglage tel quel', () => {
    const coronatio = missaSections('Commune/Coronatio', { Oratio: 'Oratio pro N.p ficta.\n$Per Dominum' });
    const popeName = { accusative: 'Leonem', ablative: 'Leone' };
    const texts = buildTexts([...DAY_ORATIONS, ...coronatio], { coronation: { popeName } });
    expect(composeOration(texts, 'Oratio')).toBe(
      '$Oremus\n\n\nOratio ficta.\n\n\n_\n$Papa\nOratio pro Leonem ficta.\n$Per Dominum\n\n',
    );
    // Nom composé : mis tel quel (la règle de DO, « Ioanne Paulo » vers « Ioanne Paulum », n'est pas reprise).
    expect(replacePopeName('pro N.p ficta', 'Ioannem Paulum')).toBe('pro Ioannem Paulum ficta');
    expect(replacePopeName('N.p', 'Leo')).toBe('Leo');
    expect(replacePopeName('N.p', null)).toBe('N.');
  });

  // Couronnement dit un dimanche des Missions sous `sub-unica` (relecture de P13, second tour) : le plan
  // décide la forme de la Propagation (`coronationOnMissionSunday`) ; la composition ne joint jamais
  // trois oraisons sous une conclusion. Une seule oraison jointe : celle du pape.
  const coronatio = missaSections('Commune/Coronatio', { Oratio: 'Oratio pro N.p ficta.\n$Per Dominum' });
  const propagationItem: Commemoration = {
    id: 'pro-fidei-propagatione',
    file: 'Tempora/10-DUP',
    origin: 'embedded',
    key: '9900',
  };

  it('couronnement un dimanche des Missions, option do : oraison du pape jointe, Propagation en mémoire', () => {
    const texts = buildTexts([...DAY_ORATIONS, ...propagation, ...coronatio], {
      missionSundayCollect: 'commemoration',
      coronation: { popeName: null },
      commemorations: [propagationItem],
      dayRank: 5,
    });
    expect(composeOration(texts, 'Oratio')).toBe(
      '$Oremus\n\n\nOratio ficta.\n\n\n_\n$Papa\nOratio pro N. ficta.\n$Per Dominum\n\n_\n$Oremus\n\n!Pro propagatione ficta\nOratio propagationis.\n$Per Dominum\n',
    );
  });

  it('couronnement un dimanche des Missions, option coronation-only : oraison du pape jointe, Propagation omise', () => {
    const texts = buildTexts([...DAY_ORATIONS, ...propagation, ...coronatio], {
      missionSundayCollect: 'omitted',
      coronation: { popeName: null },
      dayRank: 5,
    });
    expect(composeOration(texts, 'Oratio')).toBe(
      '$Oremus\n\n\nOratio ficta.\n\n\n_\n$Papa\nOratio pro N. ficta.\n$Per Dominum\n\n',
    );
  });
});

describe('composeOration : oraison du jour', () => {
  it('« N. » remplacé par la ligne `<type>=` de [Name]', () => {
    const sections = missaSections(WINNER, {
      Oratio: 'Oratio pro N. ficta.\n$Per Dominum',
      Name: 'Oratio=Primo\nSecreta=Secundo',
    });
    expect(composeOration(buildTexts(sections), 'Oratio')).toContain('Oratio pro Primo ficta.');
    expect(selectNameLine('Fictus\n', 'Oratio')).toBe('Fictus');
  });

  it('`OratioW` en semaine ; commun à défaut du formulaire (un nom « C<n> » se lit dans l\x27office)', () => {
    const weekday = missaSections(WINNER, { Oratio: 'Dominicalis.', OratioW: 'Ferialis.' });
    expect(composeOration(buildTexts(weekday), 'Oratio')).toContain('Ferialis.');
    const commune: TestHeader[] = [
      { domain: 'horas', file: 'Commune/C9', section: 'Oratio', text: 'Oratio communis.' },
    ];
    const texts = buildTexts(commune, { commune: { file: 'Commune/C9', overlay: null } });
    expect(composeOration(texts, 'Oratio')).toContain('Oratio communis.');
  });

  it('absente : marque « manquant »', () => {
    expect(composeOration(buildTexts([]), 'Oratio')).toBe(
      '$Oremus\n\n\n⟦manquant Sancti/07-07:Oratio⟧\n\n\n',
    );
  });
});

describe('Quatre-Temps et Jeudi saint', () => {
  const ember = missaSections(WINNER, {
    Oratio: 'Oratio ficta.\n$Per Dominum',
    LectioL1: 'Lectio prima (rubrica).',
    GradualeL1: 'Graduale primum.',
    OratioL1: 'Oratio prima.\n$Per Dominum',
    LectioL2: 'Lectio secunda.',
    OratioL2: 'Oratio secunda.\n$Per Dominum',
  });

  it('leçons : titres, Flectamus avant les premières, Dominus vobiscum avant la dernière', () => {
    expect(countEmberLessons('LectioL2')).toBe(2);
    const texts = buildTexts(ember, { rule: 'LectioL2' });
    expect(composeEmberLessons(texts)).toBe(
      '\n_\n!!Lectio\nLectio prima <<rubrica>>.\n\n\n_\n\n!!Graduale\nGraduale primum.\n\n\n_\n!!Oratio\n$Oremus\n' +
        'V. Flectamus fictum.\nR. Levate fictum.\n\nOratio prima.\n$Per Dominum\n\n\n_\n_\n' +
        '\n_\n!!Lectio\nLectio secunda.\n\n\n_\n!!Oratio\nV. Dominus fictus.\nR. Et cum fictus.\n\n$Oremus\n' +
        'Oratio secunda.\n$Per Dominum\n\n\n_\n_\n',
    );
    expect(composeOration(texts, 'Oratio')).toMatch(
      /^\$Oremus\n\nV\. Flectamus fictum\.\nR\. Levate fictum\.\n\n\nOratio ficta\./u,
    );
  });

  it('Mandatum (règle `Maundi`) : rubriques simples et parenthèses ôtées', () => {
    const maundi = missaSections(WINNER, {
      Maundi: '!Rubrica simplex\n!!Titulus\nAntiphona (rubrica) ficta.',
    });
    expect(appendMandatum(buildTexts(maundi), 'Evangelium.\n')).toBe('Evangelium.\n');
    expect(appendMandatum(buildTexts(maundi, { rule: 'Maundi' }), 'Evangelium.\n')).toBe(
      'Evangelium.\n_\n_\n!!Titulus\nAntiphona  ficta.\n\n',
    );
  });
});
