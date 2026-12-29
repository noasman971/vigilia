// Noms du pape et de l'évêque : complets, ils passent au moteur ; sinon le texte garde « N. ».
import { describe, expect, test } from 'vitest';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { selectEngineSettings } from '../../src/liturgy/engine.ts';

const EMPTY = { accusative: '', ablative: '' };
const NAME = { accusative: ' Nomen ', ablative: 'Nomine' };

describe('selectEngineSettings', () => {
  test('sans nom : réglages par défaut du moteur', () => {
    expect(selectEngineSettings({ popeName: EMPTY, bishopName: EMPTY })).toEqual(DEFAULT_ENGINE_SETTINGS);
  });

  test('chaque nom complet passe, sans ses espaces de bord', () => {
    expect(selectEngineSettings({ popeName: NAME, bishopName: EMPTY })).toEqual({
      ...DEFAULT_ENGINE_SETTINGS,
      popeName: { accusative: 'Nomen', ablative: 'Nomine' },
    });
    expect(selectEngineSettings({ popeName: EMPTY, bishopName: NAME })).toHaveProperty('bishopName');
  });

  test.each([
    ['à moitié saisi', { accusative: 'Nomen', ablative: '' }],
    ['fait d’espaces', { accusative: '  ', ablative: '  ' }],
    ['sur deux lignes', { accusative: 'No\nmen', ablative: 'Nomine' }],
  ])('un nom %s est ignoré, sans erreur', (_label, name) => {
    expect(selectEngineSettings({ popeName: name, bishopName: name })).toEqual(DEFAULT_ENGINE_SETTINGS);
  });
});
