// Clés lues dans le script d'une heure, côté Vigilia (lot L8) : même forme que l'oracle, et rien à comparer tant qu'une
// partie manque. Textes de remplissage.
import { describe, expect, test } from 'vitest';
import {
  createOmittedPart,
  createPart,
  type HourScript,
  type HourScriptSection,
} from '@vigilia/liturgy-engine';
import { findHourKey } from '../../src/liturgy/hours-keys.ts';
import { readHourScriptValue, readVersicleInPlaceOfChapter } from '../../src/liturgy/hours-script.ts';
import { createHour } from './hours-fixtures.ts';

const createScript = (...sections: readonly HourScriptSection[]): HourScript => ({
  sections,
  isWholeHour: false,
  progress: { hasPreces: false, hasLitany: false },
});

const said = createPart('hymn', [{ kind: 'script', text: 'Linea ficta.\n&voca\n\n', sources: [] }]);
const hymn: HourScriptSection = { title: 'Hymnus', label: 'Hymnus', parts: [{ ...said, isAssembled: true }] };
const empty: HourScriptSection = { title: 'Oratio', label: 'Oratio', parts: [] };

describe('readHourScriptValue', () => {
  test('la même valeur que l’oracle, section par section, étiquette vide comprise', () => {
    const [section] = createHour().sections;
    const oracle = createHour({
      sections: [
        { ...section!, label: 'Hymnus', script: 'Linea ficta.\n&voca' },
        { ...section!, label: 'Oratio', script: null, display: null },
      ],
    });
    const value = readHourScriptValue(createScript(hymn, empty));
    expect(value).toEqual(['#Hymnus\nLinea ficta.\n&voca\n', '#Oratio\n']);
    expect(value).toEqual(findHourKey('hours.lauds.script')!.definition.read(oracle));
  });

  test('une seule partie pas assemblée : `null`, l’heure ne se compare pas', () => {
    const missing = { ...hymn, parts: [{ ...said, blocks: [], isAssembled: false }] };
    expect(readHourScriptValue(createScript(empty, missing))).toBeNull();
  });
});

describe('readVersicleInPlaceOfChapter', () => {
  const versicle = createPart('versicle', [{ kind: 'script', text: 'V. Versus fictus.', sources: [] }]);
  const chapter = (reason: 'replaced' | 'rule'): HourScriptSection => ({
    title: 'Capitulum Responsorium Versus',
    label: 'Versus fictus',
    parts: [
      { ...versicle, isAssembled: true },
      { ...createOmittedPart('chapter', reason), isAssembled: true },
    ],
  });

  test('le verset qui remplace le capitule, sans son étiquette', () => {
    expect(readVersicleInPlaceOfChapter(createScript(hymn, chapter('replaced')))).toBe('V. Versus fictus.\n');
  });

  test('ni un capitule omis pour une autre raison, ni une heure sans capitule', () => {
    expect(readVersicleInPlaceOfChapter(createScript(hymn, chapter('rule')))).toBeNull();
    expect(readVersicleInPlaceOfChapter(createScript(hymn, empty))).toBeNull();
  });
});
