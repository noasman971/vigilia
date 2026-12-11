// Identifiants des commémoraisons côté Divinum Officium : cas du tableau de l'ADR 0008, section 8.4. Le
// moteur produit les siens dans la même grammaire, par construction (lot P11).
import { describe, expect, it } from 'vitest';
import {
  COMMEMORATION_ID_PATTERN as ENGINE_COMMEMORATION_ID_PATTERN,
  identifyCommemoratedOffice,
  identifyEmbeddedCommemoration,
  identifyVigil,
  LITANIAE_MAJORES_ID as ENGINE_LITANIAE_MAJORES_ID,
  PROPAGATION_ID as ENGINE_PROPAGATION_ID,
} from '@vigilia/liturgy-engine';
import {
  COMMEMORATION_ID_PATTERN,
  identifyMassCommemoration,
  identifyOfficeCommemoration,
  LITANIAE_MAJORES_ID,
  normalizeCommemoratedFile,
  PROPAGATION_ID,
} from '../../src/liturgy/commemoration-key.ts';

describe('identifyOfficeCommemoration', () => {
  it('office commémoré : « .txt » et dossier de langue ôtés', () => {
    expect(identifyOfficeCommemoration('getcommemoratio:Sancti/09-01.txt', 'Tempora/Pent14-2.txt')).toBe(
      'Sancti/09-01',
    );
    expect(identifyOfficeCommemoration('getcommemoratio:Latin/Sancti/09-01.txt', 'X/Y')).toBe('Sancti/09-01');
  });

  it('dimanche repris : PentEpi devient Epi', () => {
    expect(identifyOfficeCommemoration('getcommemoratio:Tempora/PentEpi4-0.txt', 'Sancti/11-01.txt')).toBe(
      'Tempora/Epi4-0',
    );
  });

  it('texte inclus : « #Commemoratio », ou alias ; « (winner) » vaut le gagnant', () => {
    expect(identifyOfficeCommemoration('embedded:Tempora/Quad5-5Feria.txt', 'X/Y')).toBe(
      'Tempora/Quad5-5Feria#Commemoratio',
    );
    expect(identifyOfficeCommemoration('embedded:(winner)', 'Tempora/Quad5-5Feria.txt')).toBe(
      'Tempora/Quad5-5Feria#Commemoratio',
    );
    expect(identifyOfficeCommemoration('embedded:Sancti/04-25.txt', 'X/Y')).toBe('litaniae-majores');
  });

  it('vigile : « #Vigilia »', () => {
    expect(identifyOfficeCommemoration('vigilia:Sancti/08-14.txt', 'X/Y')).toBe('Sancti/08-14#Vigilia');
  });

  it('refuse une origine inconnue', () => {
    expect(() => identifyOfficeCommemoration('Sancti/09-01.txt', 'X/Y')).toThrow(/inconnue/u);
  });
});

describe('identifyMassCommemoration', () => {
  it('variante de messe : suffixe « m1 » ôté, « r » gardé', () => {
    expect(identifyMassCommemoration('Sancti/12-25m2.txt')).toBe('Sancti/12-25');
    expect(identifyMassCommemoration('Sancti/05-01rm1.txt')).toBe('Sancti/05-01r');
  });

  it('dimanche repris : PentEpi devient Epi (même identifiant qu’à l’office)', () => {
    expect(identifyMassCommemoration('Tempora/PentEpi4-0.txt')).toBe('Tempora/Epi4-0');
  });

  it('octave de Noël : texte inclus de Sancti/12-26 à 12-28 vers Tempora/Nat26 à Nat28', () => {
    expect(identifyMassCommemoration('embedded:Sancti/12-26.txt')).toBe('Tempora/Nat26');
    expect(identifyMassCommemoration('embedded:Sancti/12-27.txt')).toBe('Tempora/Nat27');
    expect(identifyMassCommemoration('embedded:Sancti/12-28r.txt')).toBe('Tempora/Nat28');
  });

  it('texte inclus hors des alias : « #Commemoratio », suffixe de formulaire ôté (Noël, messe 2)', () => {
    expect(identifyMassCommemoration('embedded:Sancti/12-25m2.txt')).toBe('Sancti/12-25#Commemoratio');
    expect(identifyMassCommemoration('embedded:Tempora/Quad5-5Feria.txt')).toBe(
      'Tempora/Quad5-5Feria#Commemoratio',
    );
  });

  it('grandes litanies et Propagation', () => {
    expect(identifyMassCommemoration('embedded:Sancti/04-25.txt')).toBe('litaniae-majores');
    expect(identifyMassCommemoration('embedded:Tempora/10-DUP.txt')).toBe('pro-fidei-propagatione');
    expect(identifyMassCommemoration('Commune/Propaganda.txt')).toBe('pro-fidei-propagatione');
  });

  it('vigile transférée : le fichier noté par l’oracle ($transfervigil), suivi de « #Vigilia »', () => {
    expect(identifyMassCommemoration('vigilia:Sancti/08-14.txt')).toBe('Sancti/08-14#Vigilia');
  });

  it('refuse une origine nulle ou inconnue, dont une vigile sans fichier', () => {
    expect(() => identifyMassCommemoration(null)).toThrow(/inconnue/u);
    expect(() => identifyMassCommemoration('?')).toThrow(/inconnue/u);
    expect(() => identifyMassCommemoration('embedded:?')).toThrow(/inconnue/u);
    expect(() => identifyMassCommemoration('vigilia')).toThrow(/inconnue/u);
    expect(() => identifyMassCommemoration('vigilia:?')).toThrow(/inconnue/u);
  });
});

describe('grammaire des identifiants', () => {
  it('accepte les identifiants rendus, refuse le reste', () => {
    const valid = [
      'Sancti/09-01',
      'Tempora/Epi4-0',
      'Tempora/Quad5-5Feria#Commemoratio',
      'Sancti/08-14#Vigilia',
      'litaniae-majores',
      'pro-fidei-propagatione',
    ];
    for (const id of valid) expect(id).toMatch(COMMEMORATION_ID_PATTERN);
    for (const id of ['Sancti/09-01.txt#x', 'sancti/09-01', 'Sancti/09 01', 'Sancti/', '09-01']) {
      expect(id).not.toMatch(COMMEMORATION_ID_PATTERN);
    }
  });

  it('moteur : même grammaire, mêmes identifiants nommés, mêmes identifiants que l’oracle', () => {
    expect(ENGINE_COMMEMORATION_ID_PATTERN.source).toBe(COMMEMORATION_ID_PATTERN.source);
    expect([ENGINE_LITANIAE_MAJORES_ID, ENGINE_PROPAGATION_ID]).toEqual([
      LITANIAE_MAJORES_ID,
      PROPAGATION_ID,
    ]);
    expect(identifyCommemoratedOffice('Tempora/PentEpi4-0')).toBe(
      identifyMassCommemoration('Tempora/PentEpi4-0.txt'),
    );
    expect(identifyCommemoratedOffice('Commune/Propaganda')).toBe(
      identifyMassCommemoration('Commune/Propaganda.txt'),
    );
    expect(identifyEmbeddedCommemoration('Sancti/12-25m2')).toBe(
      identifyMassCommemoration('embedded:Sancti/12-25m2.txt'),
    );
    expect(identifyEmbeddedCommemoration('Sancti/04-25')).toBe(
      identifyMassCommemoration('embedded:Sancti/04-25.txt'),
    );
    expect(identifyVigil('Sancti/08-14')).toBe(
      identifyOfficeCommemoration('vigilia:Sancti/08-14.txt', 'Sancti/08-15.txt'),
    );
  });

  it('normalizeCommemoratedFile ne touche pas un dimanche après l’Épiphanie ordinaire', () => {
    expect(normalizeCommemoratedFile('Tempora/Epi4-0.txt')).toBe('Tempora/Epi4-0');
    expect(normalizeCommemoratedFile('Tempora/PentEpi4-0.txt')).toBe('Tempora/Epi4-0');
  });
});
