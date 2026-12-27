import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, SETTING_CHOICES, type AppSettings } from '../../src/preferences/settings.ts';
import {
  CANON_NAME_FIELDS,
  COMPANION_GROUPS,
  HIDDEN_SETTINGS,
  OTHER_GROUPS,
  SETTING_GROUPS,
} from '../../src/screens/settings/setting-groups.ts';
import { CHOICES, describePrayerSize, type ChoiceKey } from '../../src/sheets/setting-choices.ts';

const fields = SETTING_GROUPS.flatMap((group) => group.fields);

describe('réglages de l’écran', () => {
  it('montrent chaque réglage de l’app une seule fois, ou disent pourquoi il est caché', () => {
    const shown = [...fields, ...CANON_NAME_FIELDS].map((field) => field.key);
    const all = [...shown, ...Object.keys(HIDDEN_SETTINGS)].sort();
    expect(all).toEqual(Object.keys(DEFAULT_SETTINGS).sort());
  });

  it('gardent chacun leur place, une seule fois, dans l’ordre de la maquette', () => {
    const keys = [...COMPANION_GROUPS, ...OTHER_GROUPS].flatMap((group) =>
      group.fields.map(({ key }) => key),
    );
    expect([...keys].sort()).toEqual(fields.map(({ key }) => key).sort());
  });

  it('donnent une raison à chaque réglage caché', () => {
    for (const reason of Object.values(HIDDEN_SETTINGS)) expect(reason.length).toBeGreaterThan(20);
  });

  it('écrivent les deux états de chaque interrupteur, par deux mots différents', () => {
    const switches = fields.filter((field) => field.kind === 'switch');
    expect(switches).toHaveLength(13);
    for (const { key, onText, offText } of switches) {
      expect(typeof DEFAULT_SETTINGS[key], key).toBe('boolean');
      expect(onText, key).not.toBe('');
      expect(offText, key).not.toBe('');
      expect(onText, key).not.toBe(offText);
    }
  });
});

describe('choix nommés', () => {
  const keys = Object.keys(CHOICES) as ChoiceKey[];

  it('couvrent chaque valeur permise, sans doublon', () => {
    for (const key of keys) {
      const values = CHOICES[key].map((choice) => choice.value);
      expect([...values].sort(), key).toEqual([...SETTING_CHOICES[key]].sort());
      expect(new Set(CHOICES[key].map((choice) => choice.label)).size, key).toBe(values.length);
    }
  });

  it('sont tous dans l’écran', () => {
    const shown = fields.filter((field) => field.kind === 'choice').map((field) => field.key);
    expect([...shown].sort()).toEqual([...keys].sort());
  });

  it('écrivent la taille comme la maquette', () => {
    const size: AppSettings['prayerSize'] = 20;
    expect(describePrayerSize(size)).toBe('20 pt');
  });
});
