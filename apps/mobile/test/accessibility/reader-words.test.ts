// Ce que l'app dit à VoiceOver : React Native écrit en anglais le rôle et l'état de plusieurs touches.
import { describe, expect, it } from 'vitest';
import { toReaderProps } from '../../src/accessibility/reader-words.ts';

describe('sur iPhone, VoiceOver ne lit pas de mot anglais', () => {
  it('un choix parmi d’autres devient une touche, sélectionnée ou non', () => {
    expect(
      toReaderProps('ios', { accessibilityRole: 'radio', accessibilityState: { checked: true } }),
    ).toEqual({
      accessibilityRole: 'button',
      accessibilityState: { selected: true },
    });
    expect(
      toReaderProps('ios', { accessibilityRole: 'radio', accessibilityState: { checked: false } }),
    ).toEqual({
      accessibilityRole: 'button',
      accessibilityState: { selected: false },
    });
  });

  it('une case à cocher devient un bouton à bascule, qu’iOS sait dire coché ou non', () => {
    expect(
      toReaderProps('ios', { accessibilityRole: 'checkbox', accessibilityState: { checked: false } }),
    ).toEqual({ accessibilityRole: 'switch', accessibilityState: { checked: false } });
  });

  it('un onglet devient une touche : iOS ne dit rien du rôle « tab »', () => {
    expect(
      toReaderProps('ios', { accessibilityRole: 'tab', accessibilityState: { selected: true } }),
    ).toEqual({
      accessibilityRole: 'button',
      accessibilityState: { selected: true },
    });
  });

  it('une ligne qui se déplie se dit ouverte ou fermée, sans perdre ses autres états', () => {
    expect(toReaderProps('ios', { accessibilityState: { expanded: true, selected: true } })).toEqual({
      accessibilityState: { selected: true },
      accessibilityValue: { text: 'ouvert' },
    });
    expect(toReaderProps('ios', { accessibilityState: { expanded: false } })).toEqual({
      accessibilityState: {},
      accessibilityValue: { text: 'fermé' },
    });
  });

  it('« busy » se tait, la valeur et le reste demeurent', () => {
    expect(
      toReaderProps('ios', {
        accessibilityState: { busy: true, disabled: true },
        accessibilityValue: { text: '12 %' },
      }),
    ).toEqual({ accessibilityState: { disabled: true }, accessibilityValue: { text: '12 %' } });
  });

  it('une touche ordinaire ne change pas', () => {
    const plain = { accessibilityRole: 'button', accessibilityState: { selected: false } } as const;
    expect(toReaderProps('ios', plain)).toEqual(plain);
    expect(toReaderProps('ios', {})).toEqual({});
  });
});

it('sur Android, rien ne change : TalkBack a ses propres mots', () => {
  const props = {
    accessibilityRole: 'radio',
    accessibilityState: { checked: true, expanded: true },
  } as const;
  expect(toReaderProps('android', props)).toBe(props);
});
