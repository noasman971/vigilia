// Parties que la règle ajoute à l'Ordo (`ordo.pl` l. 35-66) : [Prelude] avant, [Post Missam] après, et
// « Full text », où [Prelude] seule tient lieu de l'Ordo. Annonce au plan, explication, texte et sources
// de la composition, texte absent. Textes de remplissage, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { ADDED_MASS_PARTS, composeAddedPart, listAddedParts } from '../../src/mass/added-parts.ts';
import type { TextReader } from '../../src/text/text-resolution.ts';
import type { TestHeader } from '../support/calendar-data.ts';
import { composeTestMass, missaSections } from '../support/mass-texts.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

const FILE = 'Sancti/07-07';
const DATE = '2026-07-07';

/** Texte brut d'une partie : rubrique, « _ », jetons, parenthèses, Alléluia, nom du pape. */
const PRELUDE = '!Rubrica ficta\nv. Textus (Allelúja) ¶ fictus\n_\n&Gloria\n$Per Dominum\nPapa N.p fictus';
const POST_MISSAM = 'Textus ultimus\n_\n$Oremus';

/** Fête du 7 juillet, avec sa règle et ses sections de la messe. */
function feast(
  rule: string,
  sections: Readonly<Record<string, string>> = { Prelude: PRELUDE, 'Post Missam': POST_MISSAM },
  others: readonly TestHeader[] = [],
) {
  return {
    headers: [
      ...officeHeaders(FILE, 'S. Ficti;;Duplex;;3', rule),
      ...missaSections(FILE, sections),
      ...others,
    ],
    fixedEntries: [{ monthDay: '07-07', file: FILE }],
  };
}

const SECOND_FILE = 'Sancti/07-07m2';

/** Fête à deux messes : [Prelude] à la première, [Post Missam] à la seconde. */
const twoMasses = () =>
  feast('multiple2\nPrelude', { Prelude: 'Textus primæ' }, [
    ...officeHeaders(SECOND_FILE, 'S. Ficti;;Duplex;;3', 'Post Missam'),
    ...missaSections(SECOND_FILE, { 'Post Missam': 'Textus secundæ' }),
  ]);

const ownSource = (section: string) => ({ domain: 'missa', file: FILE, section, variantCondition: '' });

const PART_RULES = ['mass.full-text', 'mass.prelude', 'mass.post-missam'];

/** Étapes notées au plan pour les parties ajoutées d'une messe (la première par défaut). */
function listPartSteps(composed: ReturnType<typeof composeTestMass>, massNumber = 1) {
  const mass = composed.plan.masses.find((candidate) => candidate.massNumber === massNumber)!;
  return mass.explanation.steps.filter((step) => PART_RULES.includes(step.ruleId));
}

const listPartRules = (composed: ReturnType<typeof composeTestMass>) =>
  listPartSteps(composed).map((step) => step.ruleId);

describe('listAddedParts : règle du formulaire', () => {
  it.each([
    ['aucune des deux', 'Gloria\nCredo', []],
    ['Prelude', 'Prelude;', ['Prelude']],
    ['« prelude » en minuscules (messe chrismale)', 'Gloria\nprelude', ['Prelude']],
    ['Post Missam', 'Post Missam;', ['Post Missam']],
    ['« post missam » en minuscules', 'post missam', ['Post Missam']],
    ['les deux, dans l’ordre du rendu', 'Post Missam\nPrelude', ['Prelude', 'Post Missam']],
    ['« Post » seul', 'Post\nMissam', []],
  ])('%s', (_, rule, expected) => {
    expect(listAddedParts(parseRuleLines(rule), false)).toEqual(expected);
  });

  it('« Full text » : [Prelude] seule, même sans « Prelude » dans la règle, et jamais [Post Missam]', () => {
    expect(listAddedParts(parseRuleLines('Full text'), true)).toEqual(['Prelude']);
    expect(listAddedParts(parseRuleLines('Full text\nPost Missam'), true)).toEqual(['Prelude']);
  });

  it('ordre des parties : avant, puis après', () => {
    expect(ADDED_MASS_PARTS).toEqual(['Prelude', 'Post Missam']);
  });
});

describe('plan : parties annoncées et expliquées', () => {
  it.each([
    ['Gloria', [], []],
    ['Prelude', ['Prelude'], ['mass.prelude']],
    ['Post Missam', ['Post Missam'], ['mass.post-missam']],
    ['Post Missam\nPrelude', ['Prelude', 'Post Missam'], ['mass.prelude', 'mass.post-missam']],
    ['Full text\nPost Missam', ['Prelude'], ['mass.full-text']],
  ])('règle « %s »', (rule, parts, rules) => {
    const composed = composeTestMass(DATE, feast(rule));
    expect(composed.plan.masses[0]!.addedParts).toEqual(parts);
    expect(listPartRules(composed)).toEqual(rules);
  });

  it('chaque étape nomme la messe et son formulaire', () => {
    const steps = listPartSteps(composeTestMass(DATE, feast('Prelude\nPost Missam')));
    expect(steps.map((step) => step.parameters)).toEqual([
      { mass: 1, file: FILE },
      { mass: 1, file: FILE },
    ]);
  });

  it('messe 2 : son numéro et son formulaire, comme le Jeudi saint', () => {
    const composed = composeTestMass(DATE, twoMasses(), {}, 2);
    expect(listPartSteps(composed).map((step) => [step.ruleId, step.parameters])).toEqual([
      ['mass.prelude', { mass: 1, file: FILE }],
    ]);
    expect(listPartSteps(composed, 2).map((step) => [step.ruleId, step.parameters])).toEqual([
      ['mass.post-missam', { mass: 2, file: SECOND_FILE }],
    ]);
  });
});

describe('composeMass : texte et sources des parties ajoutées', () => {
  it('règle qui ne les demande pas : null, même si le formulaire a les sections', () => {
    const { mass } = composeTestMass(DATE, feast('Gloria'));
    expect([mass.prelude, mass.postMissam]).toEqual([null, null]);
    expect(mass.sections).toHaveLength(10);
  });

  it('[Prelude] telle quelle (ni « getitem », ni Alléluia, ni nom du pape), à part des dix sections', () => {
    const { mass } = composeTestMass(DATE, feast('Prelude'));
    expect(mass.prelude).toEqual({
      section: 'Prelude',
      text: `${PRELUDE}\n\n`,
      sources: [ownSource('Prelude')],
    });
    expect(mass.postMissam).toBeNull();
    expect(mass.sections).toHaveLength(10);
    expect(mass.sections.flatMap((section) => section.sources)).not.toContainEqual(ownSource('Prelude'));
  });

  it('[Post Missam] après l’Ordo', () => {
    const { mass } = composeTestMass(DATE, feast('Post Missam'));
    expect(mass.prelude).toBeNull();
    expect(mass.postMissam).toEqual({
      section: 'Post Missam',
      text: `${POST_MISSAM}\n\n`,
      sources: [ownSource('Post Missam')],
    });
  });

  it('les deux parties : chacune a ses seules sources', () => {
    const { mass } = composeTestMass(DATE, feast('Prelude\nPost Missam'));
    expect(mass.prelude?.sources).toEqual([ownSource('Prelude')]);
    expect(mass.postMissam?.sources).toEqual([ownSource('Post Missam')]);
  });

  it('« Full text » : [Prelude] seule, aucune section, [Post Missam] non lue', () => {
    const { mass } = composeTestMass(DATE, feast('Full text\nPost Missam'));
    expect(mass.isFullText).toBe(true);
    expect(mass.sections).toEqual([]);
    expect(mass.prelude?.text).toBe(`${PRELUDE}\n\n`);
    expect(mass.postMissam).toBeNull();
  });

  it('texte demandé et absent : dit absent, sans source, jamais remplacé', () => {
    const { mass } = composeTestMass(DATE, feast('Prelude\nPost Missam', {}));
    expect(mass.prelude).toEqual({
      section: 'Prelude',
      text: `⟦manquant ${FILE}:Prelude⟧\n`,
      sources: [],
    });
    expect(mass.postMissam).toEqual({
      section: 'Post Missam',
      text: `⟦manquant ${FILE}:Post Missam⟧\n`,
      sources: [],
    });
    expect(composeTestMass(DATE, feast('Full text', {})).mass.prelude?.text).toBe(
      `⟦manquant ${FILE}:Prelude⟧\n`,
    );
  });

  it('messe sans formulaire : marque, sans lecture', () => {
    const reader = { sources: [] } as unknown as TextReader;
    expect(composeAddedPart(reader, null, 'Prelude')).toEqual({
      section: 'Prelude',
      text: '⟦manquant :Prelude⟧\n',
      sources: [],
    });
  });

  it('même voie que les propres : variante du jour, conditions, renvoi gardé, chacun dans les sources', () => {
    const variants: TestHeader[] = [
      { domain: 'missa', file: FILE, section: 'Prelude', text: 'Textus aliorum librorum' },
      {
        domain: 'missa',
        file: FILE,
        section: 'Prelude',
        text: 'Textus feriæ tertiæ\n@Commune/Fictum:Prelude\n(sed feria 1)\nAlius',
        condition: 'feria 3',
        isDayDependent: true,
      },
      { domain: 'missa', file: 'Commune/Fictum', section: 'Prelude', text: 'Textus communis' },
    ];
    const { mass } = composeTestMass(DATE, feast('Prelude', {}, variants));
    expect(mass.prelude?.text).toBe('Textus feriæ tertiæ\nTextus communis\n\n');
    expect(mass.prelude?.sources).toEqual([
      { ...ownSource('Prelude'), variantCondition: 'feria 3' },
      { domain: 'missa', file: 'Commune/Fictum', section: 'Prelude', variantCondition: '' },
    ]);
  });

  it('chaque messe du jour a ses parties : celles de sa propre règle', () => {
    const read = (massNumber: number) => {
      const { mass } = composeTestMass(DATE, twoMasses(), {}, massNumber);
      return [mass.file, mass.prelude?.text ?? null, mass.postMissam?.text ?? null];
    };
    const first = read(1);
    const other = read(2);
    expect([first[1], first[2]]).toEqual(['Textus primæ\n\n', null]);
    expect(other).toEqual([SECOND_FILE, null, 'Textus secundæ\n\n']);
  });
});
