// Composition des propres (lot P13) : dix sections d'une messe du plan, forme de `setupstring` de DO
// (section suivie d'une ligne vide), jetons gardés (`$Oremus`, `$Deo gratias`…), Alléluia selon le
// temps, graduel du temps pascal et trait du Carême, Évangile et Passion, oraison sur le peuple,
// préface propre, messe « Full text ». Textes de remplissage, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import {
  composeTestMass,
  missaSections,
  readComposedSection,
  type TestComposedMass,
} from '../support/mass-texts.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

const FEAST = 'S. Ficti;;Duplex;;3';

/** Fête du sanctoral au 7 juillet (mardi en 2026), ses sections de la messe. */
function feast(sections: Readonly<Record<string, string>>, rule?: string, monthDay = '07-07') {
  return {
    headers: [
      ...officeHeaders(`Sancti/${monthDay}`, FEAST, rule),
      ...missaSections(`Sancti/${monthDay}`, sections),
    ],
    fixedEntries: [{ monthDay, file: `Sancti/${monthDay}` }],
  };
}

const PROPERS = {
  Introitus: '!Ps 1:1\nv. Introitus fictus (Allelúja, allelúja.)',
  Oratio: 'Oratio ficta.\n$Per Dominum',
  Lectio: 'Lectio ficta',
  Graduale: 'Graduale fictum',
  GradualeP: 'Graduale paschale fictum',
  Tractus: 'Tractus fictus',
  Evangelium: 'Titulus evangelii\nEvangelium fictum ¶ (Rubrica ficta)',
  Offertorium: 'Offertorium fictum',
  Secreta: 'Secreta ficta.\n$Per Dominum',
  Communio: 'Communio ficta',
  Postcommunio: 'Postcommunio ficta.\n$Per Dominum',
};

/** Textes notés par le graduel : « fichier [section] ». */
const listGradualeSources = ({ mass }: TestComposedMass) =>
  mass.sections
    .filter(({ section }) => section === 'Graduale')
    .flatMap(({ sources }) => sources.map((source) => `${source.file} [${source.section}]`));

describe('composeMass : sections', () => {
  const composed = composeTestMass('2026-07-07', feast(PROPERS));

  it("dix sections, dans l'ordre de l'Ordo, avec leurs sources", () => {
    expect(composed.mass.sections.map((section) => section.section)).toEqual([
      'Introitus',
      'Oratio',
      'Lectio',
      'Graduale',
      'Evangelium',
      'Offertorium',
      'Secreta',
      'Prefatio',
      'Communio',
      'Postcommunio',
    ]);
    const introitus = composed.mass.sections[0]!;
    expect(introitus.sources).toEqual([
      { domain: 'missa', file: 'Sancti/07-07', section: 'Introitus', variantCondition: '' },
    ]);
  });

  it('aucune section ne cite la règle : elle choisit le texte, elle n’est pas dite', () => {
    const cited = composed.mass.sections.flatMap(({ sources }) => sources.map(({ section }) => section));
    expect(cited).not.toContain('Rule');
  });

  it('introït : Alléluia ôté hors du temps pascal, ligne vide de fin', () => {
    expect(readComposedSection(composed, 'Introitus')).toBe('!Ps 1:1\nv. Introitus fictus \n\n');
  });

  it('collecte, secrète, postcommunion : invitation, oraison, conclusion gardée', () => {
    expect(readComposedSection(composed, 'Oratio')).toBe('$Oremus\n\n\nOratio ficta.\n$Per Dominum\n\n\n');
    expect(readComposedSection(composed, 'Secreta')).toBe('\n\nSecreta ficta.\n$Per Dominum\n\n\n');
    expect(readComposedSection(composed, 'Postcommunio')).toBe(
      '$Oremus\n\n\nPostcommunio ficta.\n$Per Dominum\n\n\n',
    );
  });

  it('leçon et Évangile : répons, « ¶ » ôté, parenthèses en marques', () => {
    expect(readComposedSection(composed, 'Lectio')).toBe('Lectio ficta\n\n$Deo gratias\n');
    expect(readComposedSection(composed, 'Evangelium')).toBe(
      'v. Titulus evangelii\n$Gloria tibi\nEvangelium fictum <<Rubrica ficta>>\n\n$Laus tibi\n',
    );
  });

  it('graduel hors du Carême et du temps pascal, préface commune', () => {
    expect(readComposedSection(composed, 'Graduale')).toBe('Graduale fictum\n\n');
    expect(readComposedSection(composed, 'Prefatio')).toBe('Textus\n\n');
  });
});

describe('composeMass : temps et règles', () => {
  it('temps pascal : GradualeP, Alléluia gardé sans parenthèses', () => {
    const composed = composeTestMass('2026-04-14', feast(PROPERS, undefined, '04-14'));
    expect(readComposedSection(composed, 'Graduale')).toBe('Graduale paschale fictum\n\n');
    expect(readComposedSection(composed, 'Introitus')).toBe(
      '!Ps 1:1\nv. Introitus fictus Allelúja, allelúja.\n\n',
    );
  });

  it('Carême : trait à la place du graduel', () => {
    const composed = composeTestMass('2026-03-10', feast(PROPERS, undefined, '03-10'));
    expect(readComposedSection(composed, 'Graduale')).toBe('Tractus fictus\n\n');
  });

  it.each([
    ['2026-07-07', 'Graduale'],
    ['2026-04-14', 'GradualeP'],
    ['2026-03-10', 'Tractus'],
  ])('%s : le graduel ne note que la section rendue, [%s]', (date, section) => {
    const monthDay = date.slice(5);
    const file = `Sancti/${monthDay}`;
    const own = composeTestMass(date, feast(PROPERS, undefined, monthDay));
    expect(listGradualeSources(own)).toEqual([`${file} [${section}]`]);
    // Le même choix dans le commun, quand le formulaire n'a pas de graduel.
    const { Graduale, GradualeP, Tractus } = PROPERS;
    const commune = Object.entries({ Graduale, GradualeP, Tractus }).map(
      ([name, text]) => ({ domain: 'horas', file: 'Commune/C5', section: name, text }) as const,
    );
    const borrowed = composeTestMass(date, {
      headers: [...officeHeaders(file, `${FEAST};;ex C5`), ...commune],
      fixedEntries: [{ monthDay, file }],
    });
    expect(listGradualeSources(borrowed)).toEqual([`Commune/C5 [${section}]`]);
  });

  it('Passion : ni « Gloria tibi » ni « Laus tibi »', () => {
    const composed = composeTestMass('2026-07-07', feast(PROPERS, 'Passio'));
    expect(readComposedSection(composed, 'Evangelium')).toBe(
      'v. Titulus evangelii\nEvangelium fictum <<Rubrica ficta>>\n\n',
    );
  });

  it('oraison sur le peuple (règle « Super populum »)', () => {
    const sections = { ...PROPERS, 'Super populum': 'Oratio super populum ficta.' };
    const composed = composeTestMass('2026-07-07', feast(sections, 'Super populum'));
    expect(readComposedSection(composed, 'Postcommunio')).toBe(
      '$Oremus\n\n\nPostcommunio ficta.\n$Per Dominum\n\n\n_\n_\nOratio super populum ficta.\n\n',
    );
  });

  it('section absente : marque « manquant », jamais un texte inventé', () => {
    const sections = Object.fromEntries(Object.entries(PROPERS).filter(([name]) => name !== 'Offertorium'));
    const composed = composeTestMass('2026-07-07', feast(sections));
    expect(readComposedSection(composed, 'Offertorium')).toBe('⟦manquant Sancti/07-07:Offertorium⟧\n');
  });

  it('« Full text » : aucune section composée', () => {
    const composed = composeTestMass('2026-07-07', feast(PROPERS, 'Full text'));
    expect(composed.mass.isFullText).toBe(true);
    expect(composed.mass.sections).toEqual([]);
  });

  it("refuse une messe que le plan n'a pas", () => {
    expect(() => composeTestMass('2026-07-07', feast(PROPERS), {}, 2)).toThrow(RangeError);
  });
});
