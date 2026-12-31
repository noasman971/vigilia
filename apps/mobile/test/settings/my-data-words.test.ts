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
  describeSecretsLeft,
  describeUntouched,
} from '../../src/screens/settings/my-data-words.ts';

const NOTHING_LEFT_ASIDE = {
  ...{ reminders: 0, novenas: 0, names: 0 },
  ...{ favourites: 0, intentions: 0, prayedDays: 0, marks: 0 },
  ...{ bookMarks: 0, lectio: 0, faults: 0, notes: 0 },
};
/** Ce que l'écran « Moi » et la Bible gardent, dans les mots de l'app. */
const PERSONAL = ['votre prénom', 'votre image', 'vos favoris', 'vos intentions', 'vos jours de prière'];
const BIBLE = ['vos versets', 'leurs notes'];
const BOOKS = ['vos passages des livres et leurs notes'];
/** Lectio divina, église et rappel : gardés dans les préférences. */
const DIARY = [
  ...['votre lectio divina', 'le commentaire choisi', 'votre rappel de confession'],
  'le lieu d’où vous cherchez une église',
];
/** Gardés dans le coffre chiffré. */
const SECRETS = ['votre examen', 'la date de votre dernière confession', 'votre cahier'];
const WHOLE = {
  hasPersonal: true,
  hasBibleNotes: true,
  hasBookNotes: true,
  hasDiary: true,
  hasSecrets: true,
};

const BY_REMINDERS = [describeBackup, describeReplacement, describeErasure, describeErased];

describe('phrases de « Mes données »', () => {
  test('sans rappel de prière gardé, aucune phrase n’en parle : aucun écran n’en propose', () => {
    for (const describeWith of BY_REMINDERS) {
      expect(describeWith(false)).not.toMatch(/vos rappels/);
      expect(describeWith(true)).toMatch(/vos rappels/);
      expect(describeWith(false)).toMatch(/réglages/);
      expect(describeWith(false)).toMatch(/vos neuvaines/);
    }
  });

  test('avant la création, l’app dit ce que contient le fichier, et que rien ne le protège', () => {
    expect(describeBackup(false)).toMatch(
      /Il contient vos réglages, votre diocèse, les noms saisis au canon, vos neuvaines, .*\. .*pas protégé par un mot de passe/,
    );
  });

  test('« Moi », la Bible et la lectio sont nommés partout où ils partent, reviennent ou s’effacent', () => {
    for (const describeWith of BY_REMINDERS) {
      for (const words of [...PERSONAL, ...BIBLE, ...BOOKS, ...DIARY]) {
        expect(describeWith(false).toLowerCase(), words).toContain(words);
      }
    }
  });

  test('l’examen et le cahier : dits dehors, ou dedans si la personne les y met', () => {
    const [left = '', kept = ''] = [describeBackup(false), describeBackup(false, true)];
    expect(left).toContain(
      'Votre examen, la date de votre dernière confession et votre cahier n’y sont pas. Ce fichier',
    );
    expect(kept).not.toContain('n’y sont pas');
    const [, content = ''] = kept.split('Il contient ');
    for (const words of SECRETS) {
      expect(content, words).toContain(words);
      expect(left.split('Votre examen')[0], words).not.toContain(words);
      expect(describeReplacement(false), words).not.toContain(words);
      expect(describeReplacement(false, WHOLE), words).toContain(words);
      expect(DATA_TEXTS.secretsWarning, words).toContain(words);
    }
    expect(DATA_TEXTS.secretsWarning).toMatch(/Aucun mot de passe/);
    expect(describeSecretsLeft({ ...WHOLE, hasSecrets: false })).toMatch(/restent tels qu’ils sont/);
    expect(describeSecretsLeft(WHOLE)).toBeNull();
  });

  test('un fichier plus ancien dit ce qu’il n’a pas, et n’annonce pas le remplacer', () => {
    const older = {
      ...{ hasPersonal: false, hasBibleNotes: false, hasBookNotes: false },
      ...{ hasDiary: false, hasSecrets: false },
    };
    for (const words of [...PERSONAL, ...BIBLE, ...BOOKS, ...DIARY]) {
      expect(describeReplacement(false, older)).not.toContain(words);
      expect(describeUntouched(older)).toContain(words);
    }
    expect(describeReplacement(false, older)).toMatch(/vos réglages, .* et vos neuvaines\./);
    expect(describeUntouched({ ...WHOLE, hasSecrets: false })).toBeNull();
    // Un fichier d'hier, qui a « Moi » et la Bible, mais pas encore la lectio.
    expect(describeUntouched({ ...WHOLE, hasDiary: false })).toMatch(/plus ancien : votre lectio divina, /);
    // Un fichier d'avant les marques des livres.
    expect(describeUntouched({ ...WHOLE, hasBookNotes: false })).toMatch(
      /plus ancien : vos passages des livres et leurs notes n’y sont pas/,
    );
  });

  test('l’effacement nomme les cinq places, les noms du canon, l’examen et le cahier', () => {
    for (const describeWith of [describeErasure, describeErased]) {
      const sentence = describeWith(false).toLowerCase();
      expect(sentence).toMatch(
        /votre place dans la messe, dans la bible, dans l’office, dans le chapelet et dans vos livres/,
      );
      for (const words of [...SECRETS, 'votre diocèse', 'les noms saisis au canon'])
        expect(sentence, words).toContain(words);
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
    const mine = { favourites: 1, intentions: 2, prayedDays: 3, marks: 1, bookMarks: 2 };
    expect(describeLeftAside({ ...NOTHING_LEFT_ASIDE, ...mine })).toMatch(
      /: 1 favori, 2 intentions, 3 jours de prière, 1 marque de la Bible et 2 marques des livres\.$/,
    );
    expect(describeLeftAside({ ...NOTHING_LEFT_ASIDE, lectio: 2, faults: 1, notes: 1 })).toMatch(
      /: 2 éléments de la lectio divina, 1 point de l’examen et 1 note du cahier\.$/,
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
