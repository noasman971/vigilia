// Normalisation de la comparaison liturgique (ADR 0008, section 8.5). Textes de remplissage ; seules les
// lignes de structure viennent de l'oracle (« v. Orémus. » : section [Oremus] de Ordo/Prayers.txt).
import { describe, expect, it } from 'vitest';
import {
  computeTextFingerprint,
  mapDivinumOfficiumColor,
  normalizeFileName,
  normalizeLiturgyText,
  normalizeProperText,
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

// Formes de l'oracle réel (propers-2020.jsonl), textes remplacés par du remplissage : oraison avec une
// commémoraison (2020-01-11, messe 1) et leçon des Quatre-Temps (2020-03-07, messe 1).
const DO_ORATION_WITH_COMMEMORATION =
  'v. Orémus.\n\n\nTextus primus.\n$Qui tecum\n\n\n_\nv. Orémus.\n\n!Commemoratio Ficta\nv. Textus secundus.\n$Per Dominum\n';
const DO_EMBER_LESSON =
  'Textus.\n$Per Dominum\n\n\n_\n!!Oratio\n$Oremus\nV. Versus.\nR. Responsum.\n\nAlter.\n';

describe('normalizeProperText', () => {
  it('ramène « v. Orémus. » au jeton $Oremus dans une oraison, et normalise comme normalizeLiturgyText', () => {
    expect(normalizeProperText('Oratio', DO_ORATION_WITH_COMMEMORATION)).toBe(
      '$Oremus\n\nTextus primus.\n$Qui tecum\n\n_\n$Oremus\n\n!Commemoratio Ficta\nv. Textus secundus.\n$Per Dominum\n',
    );
    expect(normalizeProperText('Postcommunio', 'v. Orémus.\nTextus.')).toBe('$Oremus\nTextus.\n');
  });

  it('garde le jeton venu des données, « _ », et « V. Orémus. » (autre affichage)', () => {
    expect(normalizeProperText('Oratio', DO_EMBER_LESSON)).toBe(normalizeLiturgyText(DO_EMBER_LESSON));
    expect(normalizeProperText('Postcommunio', 'V. Orémus.\nTextus.\n')).toBe('V. Orémus.\nTextus.\n');
  });

  it('ne touche pas une section qui n’est pas une oraison, ni une ligne qui contient plus', () => {
    expect(normalizeProperText('Introitus', 'v. Orémus.\nTextus.\n')).toBe('v. Orémus.\nTextus.\n');
    expect(normalizeProperText('Oratio', 'v. Orémus. Textus.\n')).toBe('v. Orémus. Textus.\n');
  });
});

describe('removeBlankLines', () => {
  it('retire les lignes vides, et elles seules', () => {
    expect(removeBlankLines('Textus.\n\nAlter.\n')).toBe('Textus.\nAlter.\n');
    expect(removeBlankLines('$Oremus\n\nTextus.\n_\n\nAlter.\n')).toBe('$Oremus\nTextus.\n_\nAlter.\n');
    expect(removeBlankLines('\n')).toBe('');
  });
});

describe('computeTextFingerprint', () => {
  it('rend « sha256: » et 64 chiffres hexadécimaux', () => {
    expect(computeTextFingerprint('Textus.\n')).toMatch(/^sha256:[0-9a-f]{64}$/u);
    expect(computeTextFingerprint('a')).not.toBe(computeTextFingerprint('b'));
  });
});
