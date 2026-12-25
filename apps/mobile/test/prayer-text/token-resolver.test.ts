// Appel « $Nom » : lu dans le fichier de prières demandé, sinon sans réponse. Aucun texte prié ici.
import { createMemoryTextLookup } from '@vigilia/content-reader';
import { describe, expect, test } from 'vitest';
import { createCommonPrayerResolver } from '../../src/prayer-text/token-resolver.ts';

const MASS = { domain: 'missa', file: 'Ordo/Prayers' } as const;
const OFFICE = { domain: 'horas', file: 'Psalterium/Common/Prayers' } as const;

const texts = createMemoryTextLookup([
  { ...MASS, section: 'Conclusio', text: 'Lorem ipsum.' },
  { ...OFFICE, section: 'Conclusio', text: 'Lorem, ipsum.' },
  { ...OFFICE, section: 'Bis', text: 'Dolor.' },
  { ...OFFICE, section: 'Bis', text: 'Sit.', variantCondition: 'rubrica 1960' },
  { ...OFFICE, section: 'Mobilis', text: 'Amet.', isDayDependent: true },
]);

const call = (name: string, sigil: '$' | '&' = '$') => ({ sigil, name, args: null });

describe('createCommonPrayerResolver', () => {
  test('lit la prière dans le domaine et le fichier donnés', () => {
    expect(createCommonPrayerResolver(texts, MASS)(call('Conclusio'))).toBe('Lorem ipsum.');
    expect(createCommonPrayerResolver(texts, OFFICE)(call('Conclusio'))).toBe('Lorem, ipsum.');
  });

  test('reste sans réponse : section absente, deux variantes, texte qui dépend du jour, autre appel', () => {
    const resolve = createCommonPrayerResolver(texts, OFFICE);
    expect(resolve(call('Nihil'))).toBeNull();
    expect(resolve(call('Bis'))).toBeNull();
    expect(resolve(call('Mobilis'))).toBeNull();
    expect(resolve(call('Conclusio', '&'))).toBeNull();
  });
});
