// Phrases de « Mes données » : tout ce qui part est nommé, et les rappels seulement s'il y en a.
import { describe, expect, test } from 'vitest';
import {
  DATA_TEXTS,
  describeBackup,
  describeBackupDay,
  describeErased,
  describeErasure,
  describeLeftAside,
  describeRefusal,
  describeReplacement,
} from '../../src/screens/settings/my-data-words.ts';

const BY_REMINDERS = [describeBackup, describeReplacement, describeErasure, describeErased];

describe('phrases de « Mes données »', () => {
  test('sans rappel gardé, aucune phrase n’en parle : aucun écran n’en propose', () => {
    for (const describeWith of BY_REMINDERS) {
      expect(describeWith(false)).not.toMatch(/rappel/i);
      expect(describeWith(true)).toMatch(/vos rappels/);
      expect(describeWith(false)).toMatch(/réglages/);
      expect(describeWith(false)).toMatch(/vos neuvaines/);
    }
  });

  test('avant la création, l’app dit ce que contient le fichier, et que rien ne le protège', () => {
    expect(describeBackup(false)).toMatch(
      /Il contient vos réglages, les noms saisis au canon et vos neuvaines\. .*pas protégé par un mot de passe/,
    );
  });

  test('l’effacement nomme les trois places', () => {
    for (const describeWith of [describeErasure, describeErased]) {
      expect(describeWith(false)).toMatch(/place dans la messe/);
      expect(describeWith(false)).toMatch(/l’office/);
      expect(describeWith(false)).toMatch(/chapelet/);
    }
  });

  test('le jour du fichier s’écrit en toutes lettres', () => {
    expect(describeBackupDay('2027-01-01')).toBe('Sauvegarde du vendredi 1er janvier 2027.');
  });

  test('ce qui n’a pas pu se lire est compté ; rien à dire si tout l’a été', () => {
    expect(describeLeftAside({ reminders: 0, novenas: 0, names: 0 })).toBeNull();
    expect(describeLeftAside({ reminders: 0, novenas: 1, names: 0 })).toBe(
      'Illisible dans ce fichier, et laissé de côté : 1 neuvaine.',
    );
    expect(describeLeftAside({ reminders: 2, novenas: 1, names: 2 })).toBe(
      'Illisible dans ce fichier, et laissé de côté : 2 rappels, 1 neuvaine et 2 noms saisis au canon.',
    );
  });

  test('chaque refus et chaque échec dit que rien n’a changé', () => {
    const refusals = (['not-a-backup', 'too-large', 'newer-version'] as const).map(describeRefusal);
    const { notRestored, notErased, notOpened } = DATA_TEXTS;
    for (const sentence of [...refusals, notRestored, notErased, notOpened]) {
      expect(sentence).toMatch(/rien n’a changé/i);
    }
  });
});
