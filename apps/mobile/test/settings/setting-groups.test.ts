import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, SETTING_CHOICES, type AppSettings } from '../../src/preferences/settings.ts';
import {
  CANON_NAME_FIELDS,
  FIRST_GROUPS,
  HIDDEN_SETTINGS,
  listActiveFields,
  OTHER_GROUPS,
} from '../../src/screens/settings/setting-groups.ts';
import { CHOICES, describePrayerSize, type ChoiceKey } from '../../src/sheets/setting-choices.ts';

const GROUPS = [...FIRST_GROUPS, ...OTHER_GROUPS];
const fields = GROUPS.flatMap((group) => group.fields);

describe('réglages de l’écran', () => {
  it('montrent chaque réglage de l’app une seule fois, ou disent pourquoi il est caché', () => {
    const shown = [...fields, ...CANON_NAME_FIELDS].map((field) => field.key);
    const all = [...shown, ...Object.keys(HIDDEN_SETTINGS)].sort();
    expect(all).toEqual(Object.keys(DEFAULT_SETTINGS).sort());
  });

  it('ceux qui n’agissent pas avec les textes de cette app se masquent, eux seuls', () => {
    const listHidden = (
      hasFrench: boolean,
      hasMassNotes: boolean,
      hasRosaryForms: boolean,
      hasAllNotes = hasMassNotes,
    ) => {
      const kinds = { hasMassGestures: hasAllNotes, hasServerCues: hasAllNotes };
      const texts = { hasFrench, hasMassNotes, hasRosaryForms, ...kinds };
      const shown = new Set(GROUPS.flatMap((group) => listActiveFields(group, texts)));
      return fields.filter((field) => !shown.has(field)).map(({ key }) => key);
    };
    const notes = ['massForm', 'showGestures', 'showExplanations', 'showServerCues'];
    expect(listHidden(true, true, true)).toEqual([]);
    expect(listHidden(true, true, false)).toEqual(['rosaryForm']);
    expect(listHidden(true, false, false)).toEqual([...notes, 'rosaryForm']);
    // Des explications seules, comme dans l'app publique.
    expect(listHidden(true, true, true, false)).toEqual(['showGestures', 'showServerCues']);
    expect(listHidden(false, false, false)).toEqual(['language', ...notes, 'rosaryForm']);
  });

  it('la lumière d’abord, puis la taille et l’interligne ; aucune police à choisir', () => {
    expect(FIRST_GROUPS[0]?.fields.map(({ key }) => key)).toEqual(['theme', 'prayerSize', 'leading']);
    expect(fields.map(({ label }) => label)).not.toContain('Lettre');
    expect(DEFAULT_SETTINGS).not.toHaveProperty('letter');
  });

  it('les mystères lumineux sont au chapelet, éteints au départ', () => {
    const rosary = OTHER_GROUPS.find(({ id }) => id === 'rosary');
    expect(rosary?.fields).toContainEqual({
      ...{ kind: 'switch', key: 'showLuminousMysteries', label: 'Mystères lumineux' },
      ...{ onText: 'Oui', offText: 'Non' },
    });
    expect(DEFAULT_SETTINGS.showLuminousMysteries).toBe(false);
  });

  it('donnent une raison à chaque réglage caché', () => {
    for (const reason of Object.values(HIDDEN_SETTINGS)) expect(reason.length).toBeGreaterThan(20);
  });

  it('écrivent les deux états de chaque interrupteur, par deux mots différents', () => {
    const switches = fields.filter((field) => field.kind === 'switch');
    expect(switches).toHaveLength(15);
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
