// Normalisation de la comparaison liturgique (ADR 0008, section 8.5). Textes de remplissage seulement.
import { describe, expect, it } from 'vitest';
import {
  computeTextFingerprint,
  mapDivinumOfficiumColor,
  normalizeFileName,
  normalizeLiturgyText,
  readClassNumber,
  removeBlankLines,
} from '../../src/liturgy/normalize-liturgy.ts';

describe('normalizeFileName', () => {
  it('ôte « .txt », le dossier de langue et les « ../ »', () => {
    expect(normalizeFileName('Sancti/09-01.txt')).toBe('Sancti/09-01');
    expect(normalizeFileName('Latin/Tempora/Pent01-0.txt')).toBe('Tempora/Pent01-0');
    expect(normalizeFileName('Sancti/../Commune/C10.txt')).toBe('Commune/C10');
    expect(normalizeFileName('Tempora/Nat1-0')).toBe('Tempora/Nat1-0');
  });
});

describe('mapDivinumOfficiumColor', () => {
  it('suit la correspondance de la section 6.5', () => {
    expect(mapDivinumOfficiumColor('black')).toBe('white');
    expect(mapDivinumOfficiumColor('blue')).toBe('white');
    expect(mapDivinumOfficiumColor('grey')).toBe('black');
    expect(mapDivinumOfficiumColor('deeppink')).toBe('rose');
    expect(mapDivinumOfficiumColor('purple')).toBe('violet');
    expect(mapDivinumOfficiumColor('red')).toBe('red');
    expect(mapDivinumOfficiumColor('green')).toBe('green');
  });

  it('refuse une couleur inconnue', () => {
    expect(() => mapDivinumOfficiumColor('gold')).toThrow(/inconnue/u);
  });
});

describe('readClassNumber', () => {
  it('lit le numéro de la classe à la fin du libellé', () => {
    expect(readClassNumber('I. classis')).toBe(1);
    expect(readClassNumber('Duplex II. classis')).toBe(2);
    expect(readClassNumber('III. classis')).toBe(3);
    expect(readClassNumber('IV. classis')).toBe(4);
  });

  it('rend null sans libellé ou sans classe', () => {
    expect(readClassNumber(null)).toBeNull();
    expect(readClassNumber('Feria')).toBeNull();
    expect(readClassNumber('XII. classis')).toBeNull();
  });
});

describe('normalizeLiturgyText', () => {
  it('ôte les espaces de fin, les lignes vides en tête et en fin, réduit les suites', () => {
    expect(normalizeLiturgyText('\r\n\nTextus primus.  \r\n\r\n\r\nTextus secundus.\t\n\n')).toBe(
      'Textus primus.\n\nTextus secundus.\n',
    );
  });

  it('garde les jetons et les marques tels quels', () => {
    expect(normalizeLiturgyText('$Oremus\n&Gloria\n<<marca>>')).toBe('$Oremus\n&Gloria\n<<marca>>\n');
  });

  it('rend une chaîne vide pour un texte vide', () => {
    expect(normalizeLiturgyText('\n \n')).toBe('');
  });
});

describe('removeBlankLines', () => {
  it('retire les lignes vides', () => {
    expect(removeBlankLines('Textus.\n\nAlter.\n', false)).toBe('Textus.\nAlter.\n');
  });

  it('retire aussi « _ » et « $Oremus » d’une oraison seulement', () => {
    expect(removeBlankLines('$Oremus\nTextus.\n_\nAlter.\n', true)).toBe('Textus.\nAlter.\n');
    expect(removeBlankLines('$Oremus\nTextus.\n_\n', false)).toBe('$Oremus\nTextus.\n_\n');
  });
});

describe('computeTextFingerprint', () => {
  it('rend « sha256: » et 64 chiffres hexadécimaux', () => {
    expect(computeTextFingerprint('Textus.\n')).toMatch(/^sha256:[0-9a-f]{64}$/u);
    expect(computeTextFingerprint('a')).not.toBe(computeTextFingerprint('b'));
  });
});
