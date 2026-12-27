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
  describeUntouched,
} from '../../src/screens/settings/my-data-words.ts';

const NOTHING_LEFT_ASIDE = {
  ...{ reminders: 0, novenas: 0, names: 0 },
  ...{ favourites: 0, intentions: 0, prayedDays: 0, marks: 0 },
};
/** Ce que l'écran « Moi » et la Bible gardent, dans les mots de l'app. */
const PERSONAL = ['votre prénom', 'votre image', 'vos favoris', 'vos intentions', 'vos jours de prière'];
const BIBLE = ['vos versets', 'leurs notes'];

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
      /Il contient vos réglages, les noms saisis au canon, vos neuvaines, .*\. .*pas protégé par un mot de passe/,
    );
  });

  test('« Moi » et la Bible sont nommés partout où ils partent, reviennent ou s’effacent', () => {
    for (const describeWith of [describeBackup, describeReplacement, describeErasure]) {
      for (const words of [...PERSONAL, ...BIBLE]) {
        expect(describeWith(false).toLowerCase(), words).toContain(words);
      }
    }
    for (const words of [...PERSONAL, 'vos versets']) expect(describeErased(false)).toContain(words);
  });

  test('un fichier plus ancien dit ce qu’il n’a pas, et n’annonce pas le remplacer', () => {
    const older = { hasPersonal: false, hasBibleNotes: false };
    for (const words of [...PERSONAL, ...BIBLE]) {
      expect(describeReplacement(false, older)).not.toContain(words);
      expect(describeUntouched(older)).toContain(words);
    }
    expect(describeReplacement(false, older)).toMatch(/vos réglages, .* et vos neuvaines\./);
    expect(describeUntouched({ hasPersonal: true, hasBibleNotes: true })).toBeNull();
  });

  test('l’effacement nomme les trois places', () => {
    for (const describeWith of [describeErasure, describeErased]) {
      expect(describeWith(false)).toMatch(/place dans la messe/);
      expect(describeWith(false)).toMatch(/l’office/);
      expect(describeWith(false)).toMatch(/chapelet/);
    }
  });

  test('avec l’examen et le cahier, l’effacement les nomme ; sans eux, il n’en dit rien', () => {
    for (const describeWith of [describeErasure, describeErased]) {
      expect(describeWith(false, true)).toMatch(/votre examen, .*votre rappel, votre cahier/);
      expect(describeWith(false)).not.toMatch(/examen|cahier/);
    }
  });

  test('le jour du fichier s’écrit en toutes lettres', () => {
    expect(describeBackupDay('2027-01-01')).toBe('Sauvegarde du vendredi 1er janvier 2027.');
  });

  test('ce qui n’a pas pu se lire est compté ; rien à dire si tout l’a été', () => {
    expect(describeLeftAside(NOTHING_LEFT_ASIDE)).toBeNull();
    expect(describeLeftAside({ ...NOTHING_LEFT_ASIDE, novenas: 1 })).toBe(
      'Illisible dans ce fichier, et laissé de côté : 1 neuvaine.',
    );
    expect(describeLeftAside({ ...NOTHING_LEFT_ASIDE, reminders: 2, novenas: 1, names: 2 })).toBe(
      'Illisible dans ce fichier, et laissé de côté : 2 rappels, 1 neuvaine et 2 noms saisis au canon.',
    );
    const mine = { favourites: 1, intentions: 2, prayedDays: 3, marks: 1 };
    expect(describeLeftAside({ ...NOTHING_LEFT_ASIDE, ...mine })).toMatch(
      /: 1 favori, 2 intentions, 3 jours de prière et 1 marque de la Bible\.$/,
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
