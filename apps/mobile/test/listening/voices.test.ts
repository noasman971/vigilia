import { describe, expect, it } from 'vitest';
import { chooseVoice, type PhoneVoice } from '../../src/listening/voices.ts';

const voice = (id: string, language: string, isEnhanced = false): PhoneVoice => ({
  ...{ id, name: id, language, isEnhanced },
});
const choose = (voices: readonly PhoneVoice[], language: 'fr' | 'la' = 'fr') =>
  chooseVoice(voices, language)?.id ?? null;

describe('Android', () => {
  it('ne prend jamais une voix en ligne, même meilleure', () => {
    const online = voice('fr-fr-x-aaa-network', 'fr-FR', true);
    expect(choose([online])).toBeNull();
    expect(choose([online, voice('fr-ca-x-bbb-local', 'fr-CA')])).toBe('fr-ca-x-bbb-local');
  });

  it('préfère une voix que son nom dit installée', () => {
    expect(choose([voice('fr-FR-language', 'fr-FR'), voice('fr-fr-x-bbb-local', 'fr-FR')])).toBe(
      'fr-fr-x-bbb-local',
    );
  });

  it('prend sinon une voix dont le nom ne dit rien', () => {
    expect(choose([voice('fr-FR-SMTf00', 'fr-FR')])).toBe('fr-FR-SMTf00');
  });
});

describe('iPhone', () => {
  const compact = voice('com.apple.voice.compact.fr-FR.Aude', 'fr-FR');
  it('préfère la meilleure voix téléchargée, et le français de France', () => {
    const premium = voice('com.apple.voice.premium.fr-FR.Aude', 'fr-FR');
    const enhanced = voice('com.apple.voice.enhanced.fr-FR.Aude', 'fr-FR', true);
    expect(choose([compact, enhanced, premium])).toBe(premium.id);
    expect(choose([voice('com.apple.voice.enhanced.fr-CA.Lea', 'fr-CA', true), compact])).toBe(compact.id);
  });

  it('ne prend une voix mécanique que faute de mieux', () => {
    const robot = voice('com.apple.eloquence.fr-FR.Grandma', 'fr-FR');
    expect(choose([robot, compact])).toBe(compact.id);
    expect(choose([robot])).toBe(robot.id);
  });
});

describe('la langue', () => {
  it('le latin n’a que des voix latines', () => {
    const others = [voice('fr', 'fr-FR'), voice('it', 'it-IT'), voice('lv', 'lv-LV'), voice('lao', 'lao')];
    expect(choose(others, 'la')).toBeNull();
    expect(choose([...others, voice('latin', 'la')], 'la')).toBe('latin');
    expect(choose([voice('latin', 'lat-VAT')], 'la')).toBe('latin');
  });

  it('lit les trois façons d’écrire le français', () => {
    for (const language of ['fr', 'fr_FR', 'fra-FRA']) expect(choose([voice('v', language)])).toBe('v');
    expect(choose([voice('v', 'en-US'), voice('w', 'frisian')])).toBeNull();
  });
});
