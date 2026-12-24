// En-têtes de `day` et de `mass`, ligne par ligne, sans base (relecture de la fusion de P15 et P16) :
// chaque champ du jour et du plan reçoit une valeur à lui, donc deux champs échangés, une valeur en dur
// ou une ligne ôtée font échouer. Les valeurs absentes (`null`, vides) ont leur propre test : la ligne de
// commande n'en donne pas toutes (aucun jour de 2020-2030 sans couleur ni sans numéro, et `mass` n'a pas
// d'option `popeName`). Fichiers fictifs, aucun texte liturgique.
import { describe, expect, test } from 'vitest';
import {
  composeMass,
  computeLiturgicalDay,
  parseCivilDate,
  parseEngineSettings,
  planMass,
  type ColorAssignment,
  type Commemoration,
  type LiturgicalDay,
  type MassPlan,
  type PlannedMass,
} from '@vigilia/liturgy-engine';
import { renderDay } from '../src/render-day.ts';
import { renderStepPhrase } from '../src/render-explanation.ts';
import { renderMass } from '../src/render-mass.ts';
import { createMemoryEngineData, MEMORY_TEXTS } from './support/memory-content.ts';

const settings = parseEngineSettings({ policy: 'written-rubrics' });
const { data, texts } = createMemoryEngineData();
const date = parseCivilDate('2026-10-07');
const day = computeLiturgicalDay(date, data, settings);
const plan = planMass(date, data, settings);
const [plannedMass] = plan.masses;
if (plannedMass === undefined) throw new Error('Le jour fictif n’a pas de messe.');
const composed = composeMass(plan, plannedMass.massNumber, data, texts, settings);

const POLICY_LINE =
  'Politique : written-rubrics (lecture des rubriques écrites là où elle existe, Divinum Officium ailleurs).';

/** Une mémoire du fichier fictif ; `id` autre que le fichier : mémoire renommée ou texte inclus. */
const commemorate = (id: string, file = id): Commemoration => ({
  id,
  file,
  origin: 'commemorated-office',
  key: null,
});

/** Couleur avec une partie : la ligne doit la décrire en entier. */
const PURPLE_WITH_PARTS: ColorAssignment = {
  color: 'violet',
  permittedColor: null,
  ruleId: 'color.rose-sundays',
  parts: [{ part: 'mass', color: 'red', ruleId: 'color.rose-sundays' }],
};

/** Lignes d'en-tête de `mass`, jusqu'à la première section. */
function renderMassHeader(mass: Partial<PlannedMass>, day: Partial<MassPlan> = {}): string[] {
  const changed: MassPlan = { ...plan, ...day, masses: [{ ...plannedMass!, ...mass }] };
  const input = { plan: changed, composed: [composed], data, settings, explain: false, structure: true };
  const lines = renderMass(input);
  return lines.slice(0, lines.findIndex((line) => line === '[Introitus]' || line === '[Prelude]') - 1);
}

/** Lignes d'en-tête de `day`, jusqu'à la ligne vide. */
function renderDayHeader(changes: Partial<LiturgicalDay>): string[] {
  const lines = renderDay({ ...day, ...changes }, data, { explain: false, settings });
  return lines.slice(0, lines.indexOf(''));
}

describe('en-tête de mass', () => {
  test('chaque champ à sa place', () => {
    const header = renderMassHeader(
      {
        choice: 'nomen fictum',
        color: PURPLE_WITH_PARTS,
        gloria: true,
        credo: false,
        addedParts: ['Prelude', 'Post Missam'],
        preface: 'PrefFicta',
        communicantes: 'CommFicta',
        hancIgitur: 'HancFictum',
        commemorations: [commemorate('Sancti/10-07'), commemorate('Sancti/11-17#Vigilia', 'Sancti/11-17')],
        coronation: null,
        propagation: 'commemoration',
        dismissal: 'benedicamus',
        lastGospel: 'Proprium',
      },
      { temporalKey: 'TempFictum' },
    );
    expect(header).toEqual([
      'Messe du jour : mercredi 7 octobre 2026 (2026-10-07)',
      'Temporal de la messe : TempFictum',
      'Messes du jour : 1 (montrée par défaut : messe 1)',
      POLICY_LINE,
      '',
      'Messe 1 : Festum fictum primum (Sancti/10-07)',
      '  Nom de la messe : nomen fictum',
      '  Couleur : violet (messe : rouge)',
      '  Gloria : oui. Credo : non.',
      "  Parties ajoutées : [Prelude] avant l'Ordo ; [Post Missam] après l'Ordo",
      '  Préface : PrefFicta. Communicantes : CommFicta. Hanc igitur : HancFictum.',
      '  Mémoires : Sancti/10-07 (Festum fictum primum) ; Sancti/11-17#Vigilia',
      "  Oraison de l'anniversaire du couronnement : omise",
      '  Oraison de la Propagation de la foi : commemoration',
      '  Renvoi : benedicamus. Dernier Évangile : Proprium.',
    ]);
  });

  test('champs absents : « aucun », « aucune règle », « ordinaire », lignes facultatives ôtées', () => {
    const header = renderMassHeader(
      {
        choice: null,
        rankLine: null,
        color: null,
        gloria: false,
        credo: true,
        preface: null,
        communicantes: null,
        hancIgitur: null,
        commemorations: [],
        propagation: null,
        dismissal: null,
        lastGospel: null,
      },
      { shownMassNumber: null },
    );
    expect(header[2]).toBe('Messes du jour : 1 (montrée par défaut : au choix)');
    expect(header.slice(5)).toEqual([
      'Messe 1 : Sancti/10-07',
      '  Couleur : aucune règle',
      '  Gloria : non. Credo : oui.',
      '  Préface : aucune. Communicantes : aucune. Hanc igitur : ordinaire.',
      '  Mémoires : aucune',
      "  Oraison de l'anniversaire du couronnement : omise",
      '  Renvoi : aucun. Dernier Évangile : aucun.',
    ]);
  });

  test('oraison du couronnement : dite, avec le nom du réglage à l’accusatif, ou « N. »', () => {
    const popeName = { accusative: 'Nomen fictum acc.', ablative: 'Nomen fictum abl.' };
    const line = "  Oraison de l'anniversaire du couronnement : dite";
    expect(renderMassHeader({ coronation: { popeName } })).toContain(
      `${line} (nom du pape : Nomen fictum acc.)`,
    );
    expect(renderMassHeader({ coronation: { popeName: null } })).toContain(
      `${line} (nom du pape : « N. », réglage popeName absent)`,
    );
  });

  test('parties ajoutées : chacune à sa place, seule ou non ; « Full text » : ni place, ni clés de l’Ordo', () => {
    const line = '  Parties ajoutées : ';
    expect(renderMassHeader({ addedParts: ['Prelude'] })).toContain(`${line}[Prelude] avant l'Ordo`);
    expect(renderMassHeader({ addedParts: ['Post Missam'] })).toContain(`${line}[Post Missam] après l'Ordo`);
    const fullText = { isFullText: true, addedParts: ['Prelude'], color: PURPLE_WITH_PARTS } as const;
    expect(renderMassHeader(fullText).slice(-2)).toEqual([
      '  Couleur : violet (messe : rouge)',
      "  Règle « Full text » : la section [Prelude] du formulaire tient lieu de l'Ordo. Gloria, Credo, préface, mémoires, renvoi et dernier Évangile ne sont pas calculés : s'il y en a, ils sont dans le texte de [Prelude].",
    ]);
  });

  test('Gloria et Credo : `null` n’est jamais « non »', () => {
    expect(renderMassHeader({ gloria: null, credo: false })).toContain(
      '  Gloria : non calculé. Credo : non.',
    );
    expect(renderMassHeader({ gloria: true, credo: null })).toContain('  Gloria : oui. Credo : non calculé.');
  });

  test('messe sans gagnant : « aucun gagnant »', () => {
    expect(renderMassHeader({ file: null })).toContain('Messe 1 : aucun gagnant');
  });

  test('section : chaque source, avec sa condition ; « aucune » sans source', () => {
    const [introitus, ...others] = composed.sections;
    const sources = [
      { domain: 'missa', file: 'Sancti/10-07', section: 'Introitus', variantCondition: 'rubrica ficta' },
      { domain: 'horas', file: 'Commune/C0', section: 'Introitus', variantCondition: '' },
    ] as const;
    const render = (own: typeof sources | readonly []) => {
      const sections = [{ ...introitus!, sources: own }, ...others];
      const input = { plan, data, settings, explain: false, structure: true };
      return renderMass({ ...input, composed: [{ ...composed, sections }] });
    };
    expect(render(sources)).toContain(
      'Sources : missa/Sancti/10-07 [Introitus] (rubrica ficta) ; horas/Commune/C0 [Introitus]',
    );
    const withoutSource = render([]);
    expect(withoutSource[withoutSource.indexOf('[Introitus]') + 1]).toBe('Sources : aucune');
  });

  test('parties ajoutées : [Prelude] avant la première section, [Post Missam] après la dernière', () => {
    const part = (section: 'Prelude' | 'Post Missam', file: string) => ({
      section,
      text: `Textus ${file}`,
      sources: [{ domain: 'missa' as const, file, section, variantCondition: '' }],
    });
    const prelude = part('Prelude', 'Sancti/10-07');
    const postMissam = part('Post Missam', 'Sancti/11-17');
    const input = { plan, data, settings, explain: false, structure: false };
    const render = (changes: Partial<typeof composed>) =>
      renderMass({ ...input, composed: [{ ...composed, sections: [], ...changes }] });
    const preludeLines = ['', '[Prelude]', 'Sources : missa/Sancti/10-07 [Prelude]', prelude.text];
    const postLines = ['', '[Post Missam]', 'Sources : missa/Sancti/11-17 [Post Missam]', postMissam.text];
    const readTexts = (lines: string[]) => {
      const last = lines.findIndex((line) => line.startsWith('  Renvoi : '));
      return lines.slice(last + 1, last + 1 + preludeLines.length + postLines.length);
    };
    expect(readTexts(render({ prelude, postMissam }))).toEqual([...preludeLines, ...postLines]);
    expect(readTexts(render({ prelude })).slice(0, 4)).toEqual(preludeLines);
    expect(readTexts(render({ postMissam })).slice(0, 4)).toEqual(postLines);
    const [introitus] = composed.sections;
    const between = render({ prelude, postMissam, sections: [introitus!] });
    expect(between.filter((line) => /^\[.*\]$/u.test(line))).toEqual([
      '[Prelude]',
      '[Introitus]',
      '[Post Missam]',
    ]);
  });

  test('--explain : étapes de la composition sous leur titre, à la suite de celles de la messe', () => {
    const [step] = plan.explanation.steps;
    const explained = { ...composed, explanation: { ...composed.explanation, steps: [step!] } };
    const input = { plan, data, settings, explain: true, structure: true };
    const lines = renderMass({ ...input, composed: [explained] });
    const title = lines.indexOf('Explication (propres de la messe 1) :');
    expect(title).toBeGreaterThan(lines.indexOf('Explication (messe 1) :'));
    expect(lines[title + 1]).toBe(`  1. ${renderStepPhrase(step!)}`);
  });

  test('messe composée absente du plan : refusée', () => {
    const input = { plan, data, settings, explain: false, structure: true };
    expect(() => renderMass({ ...input, composed: [{ ...composed, massNumber: 7 }] })).toThrow(
      "Le plan du jour n'a pas de messe 7.",
    );
  });
});

test('titre d’une mémoire : lu à la messe pour mass, à l’office pour day', () => {
  const rankOf = (domain: 'horas' | 'missa', title: string) =>
    ({ domain, file: 'Sancti/11-30', section: 'Rank', text: `${title};;Simplex;;1;;` }) as const;
  const opened = createMemoryEngineData([
    ...MEMORY_TEXTS,
    rankOf('horas', 'Titulus fictus officii'),
    rankOf('missa', 'Titulus fictus missae'),
  ]);
  const commemorations = [commemorate('Sancti/11-30')];
  const changed = { ...plan, masses: [{ ...plannedMass, commemorations }] };
  const input = { plan: changed, composed: [composed], settings, explain: false, structure: true };
  expect(renderMass({ ...input, data: opened.data })).toContain(
    '  Mémoires : Sancti/11-30 (Titulus fictus missae)',
  );
  const office = { ...day, laudesCommemorations: commemorations };
  expect(renderDay(office, opened.data, { explain: false, settings })).toContain(
    'Mémoires de Laudes : Sancti/11-30 (Titulus fictus officii)',
  );
});

describe('en-tête de day', () => {
  test('chaque champ à sa place', () => {
    const { office } = day;
    const header = renderDayHeader({
      season: { season: 'lent', period: 'holy-week' },
      temporalKey: 'TempFictum',
      office: { ...office, liturgicalClass: { ...office.liturgicalClass, label: 'Classis ficta' } },
      precedenceEntry: { ...day.precedenceEntry!, number: 28, label: 'Étiquette fictive' },
      color: PURPLE_WITH_PARTS,
      laudesCommemorations: [commemorate('Sancti/11-17'), commemorate('memoria-ficta', 'Sancti/10-07')],
    });
    expect(header).toEqual([
      'Jour : mercredi 7 octobre 2026 (2026-10-07)',
      'Temps liturgique : Carême (Semaine sainte)',
      'Temporal : TempFictum',
      'Office : Festum fictum primum (Sancti/10-07)',
      'Classe : Classis ficta',
      'Tableau des préséances (CR n. 91) : n° 28, Étiquette fictive (rattachement supposé, étiquette seulement).',
      "Couleur de l'office : violet (messe : rouge)",
      'Mémoires de Laudes : Sancti/11-17 (Festum fictum alterum) ; memoria-ficta',
      POLICY_LINE,
    ]);
  });

  test('champs absents : « sans libellé », « sans numéro », « aucune règle », « aucun gagnant »', () => {
    const { office } = day;
    const header = renderDayHeader({
      office: {
        ...office,
        precedence: { ...office.precedence, winnerFile: null, rankLine: null },
        liturgicalClass: { ...office.liturgicalClass, label: '' },
      },
      precedenceEntry: null,
      color: null,
      laudesCommemorations: [],
    });
    expect(header.slice(3, 8)).toEqual([
      'Office : aucun gagnant',
      'Classe : sans libellé',
      'Tableau des préséances (CR n. 91) : sans numéro.',
      "Couleur de l'office : aucune règle",
      'Mémoires de Laudes : aucune',
    ]);
  });

  test('titre du temporal, lu dans son en-tête', () => {
    const rank = 'Feria ficta temporis;;Feria;;1;;';
    const opened = createMemoryEngineData([
      ...MEMORY_TEXTS,
      { domain: 'horas', file: 'Tempora/Pent19-3', section: 'Rank', text: rank },
    ]);
    const withTemporal = computeLiturgicalDay(date, opened.data, settings);
    const lines = renderDay(withTemporal, opened.data, { explain: false, settings });
    expect(lines[2]).toBe('Temporal : Pent19-3 (Feria ficta temporis)');
  });
});
