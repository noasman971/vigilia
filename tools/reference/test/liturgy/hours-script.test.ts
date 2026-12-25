// Clé `script` d'une heure, côté Vigilia (lot L8) : même forme que l'oracle, et rien à comparer tant qu'une partie
// manque. Textes de remplissage.
import { describe, expect, test } from 'vitest';
// Import par le chemin, le temps de la piste : ces types passent dans l'index du moteur à la fusion.
import { createPart } from '../../../../packages/liturgy-engine/src/office/hour-provider.ts';
import {
  markAssembled,
  type HourScriptSection,
} from '../../../../packages/liturgy-engine/src/office/hour-script-section.ts';
import type { HourScript } from '../../../../packages/liturgy-engine/src/office/hour-script.ts';
import { findHourKey } from '../../src/liturgy/hours-keys.ts';
import { readHourScriptValue } from '../../src/liturgy/hours-script.ts';
import { createHour } from './hours-fixtures.ts';

const createScript = (...sections: readonly HourScriptSection[]): HourScript => ({
  sections,
  isWholeHour: false,
  progress: { hasPreces: false, hasLitany: false },
});

const said = createPart('hymn', [{ kind: 'script', text: 'Linea ficta.\n&voca\n\n', sources: [] }]);
const hymn: HourScriptSection = { title: 'Hymnus', label: 'Hymnus', parts: [markAssembled(said)] };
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
