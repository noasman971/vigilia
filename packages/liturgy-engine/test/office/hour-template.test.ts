// Gabarit d'une heure (lot L8), sans base : l'ordre des sections et leurs lignes fixes. Les vrais gabarits sont gardés par
// `liturgy-cli/test-content/hour-templates.test.ts`.
import { describe, expect, it } from 'vitest';
import { readHourTemplate, readTitleLine } from '../../src/office/hour-template.ts';
import type { TestHeader } from '../support/calendar-data.ts';
import { createTestOfficeTexts, officeSections } from '../support/office-texts.ts';

const minor = (text: string): readonly TestHeader[] =>
  officeSections('Ordinarium/Minor', { __preamble: text });

const read = (text: string) => readHourTemplate(createTestOfficeTexts(minor(text)), 'terce');

describe('readHourTemplate', () => {
  it('met « Prelude » en tête, puis chaque titre avec ses lignes, vides comprises', () => {
    const { sections, sources } = read('#Incipit\n$Ficta  \n\n#Hymnus\n\n#Oratio\n&voca\n\n');
    expect(sections).toEqual([
      { title: 'Prelude', lines: [] },
      { title: 'Incipit', lines: ['$Ficta', ''] },
      { title: 'Hymnus', lines: [''] },
      // Les lignes vides de la fin du fichier ne comptent pas.
      { title: 'Oratio', lines: ['&voca'] },
    ]);
    expect(sources).toMatchObject([{ file: 'Ordinarium/Minor', section: '__preamble' }]);
  });

  it('Tierce, Sexte et None ont le même fichier ; les autres heures, le leur', () => {
    const texts = createTestOfficeTexts([
      ...minor('#Hymnus'),
      ...officeSections('Ordinarium/Vespera', { __preamble: '#Psalmi' }),
    ]);
    for (const hour of ['terce', 'sext', 'none'] as const) {
      expect(readHourTemplate(texts, hour).sections[1]?.title).toBe('Hymnus');
    }
    expect(readHourTemplate(texts, 'vespers').sections[1]?.title).toBe('Psalmi');
  });

  it('applique les conditions du jour : un titre sous condition fausse disparaît avec ses lignes', () => {
    const text = '#Incipit\n(sed rubrica Monastica)\n#Regula\n\n#Hymnus';
    expect(read(text).sections.map(({ title }) => title)).toEqual(['Prelude', 'Incipit', 'Hymnus']);
  });

  it('arrête le calcul si le gabarit manque, est vide, ou a un titre inconnu', () => {
    const texts = createTestOfficeTexts(minor('\n\n'));
    expect(() => readHourTemplate(texts, 'terce')).toThrow('Gabarit absent ou vide : Ordinarium/Minor.');
    expect(() => readHourTemplate(texts, 'prime')).toThrow('Gabarit absent ou vide : Ordinarium/Prima.');
    expect(() => read('#Incipit\n#Regula')).toThrow('Titre inconnu dans Ordinarium/Minor : « Regula ».');
  });
});

describe('readTitleLine', () => {
  it('ne reconnaît qu’une ligne qui commence par « # »', () => {
    expect(readTitleLine('#Canticum: Benedictus ')).toBe('Canticum: Benedictus');
    expect(readTitleLine('  #Oratio')).toBe('Oratio');
    expect(readTitleLine("&special('#Martyrologium', 'Latin')")).toBeNull();
    expect(readTitleLine('')).toBeNull();
  });
});
