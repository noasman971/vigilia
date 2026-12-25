// Phrases du carnet : la liste entière, vraie, sans reproche ni promesse trop forte, et muette quand il est fermé.
import { describe, expect, test, vi } from 'vitest';
import * as words from '../../src/confession/notebook-words.ts';
import {
  canErase,
  CLOSED_SESSION,
  type Phone,
  type SessionStep,
  type VaultSession,
} from '../../src/confession/vault-session.ts';
import { ADR_WORDS, THREATS, VAULT_ROWS, WRITTEN_LIMITS } from './adr.ts';

vi.mock(
  '../../src/confession/owner-choices.ts',
  async () => (await import('./tested-choices.ts')).TESTED_CHOICES,
);

const ANDROID: Phone = { system: 'android', hasCode: true };
const IPHONE: Phone = { system: 'ios', hasCode: true };
const PHONES = [ANDROID, IPHONE, { ...ANDROID, hasCode: false }, { ...IPHONE, hasCode: false }];

/** Ce que le coffre dit des anciennes sauvegardes ; `null` : carnet fermé. */
const BACKUP_ANSWERS = [true, false, null];

const NOW = { awake: 0, clock: 0 };
const OPEN = { kind: 'open', mode: 'reading', lastActivityAt: NOW, isClosingSoon: false } as const;
/** Tout ce qui peut se dire, à la fois. */
const TROUBLED: VaultSession = {
  ...CLOSED_SESSION,
  step: { ...OPEN, isClosingSoon: true },
  isPhoneUnprotected: true,
  hasLostChange: true,
  changed: 2,
  sealed: 1,
  refused: 2,
};

const EVERY_LIMIT = PHONES.flatMap((phone) =>
  [true, false].flatMap((isLockOn) =>
    BACKUP_ANSWERS.flatMap((answer) => words.listProtectionLimits(phone, isLockOn, answer)),
  ),
);

/** Chaque phrase que le carnet peut montrer ou dire. Un export de plus dans le module entre ici. */
const SENTENCES: Readonly<Record<keyof typeof words, readonly string[]>> = {
  NOTEBOOK_TEXTS: Object.values(words.NOTEBOOK_TEXTS),
  FAILURE_WORDS: Object.values(words.FAILURE_WORDS).flatMap(({ text, choices }) => [text, ...choices]),
  listProtectionLimits: EVERY_LIMIT.map((limit) => limit.words),
  describeNotebookErasure: PHONES.flatMap((phone) =>
    BACKUP_ANSWERS.map((answer) => words.describeNotebookErasure(phone, answer)),
  ),
  listSessionNotices: words.listSessionNotices(TROUBLED),
  announceStep: ['Carnet ouvert', 'Carnet fermé'],
  describeOldNotes: [words.describeOldNotes() ?? ''],
  describeLastConfession: [words.describeLastConfession('2026-11-03')],
};
const ALL = Object.values(SENTENCES).flat();

describe('toutes les phrases', () => {
  test('la liste est entière, et aucune n’est vide', () => {
    expect(Object.keys(SENTENCES).sort()).toEqual(Object.keys(words).sort());
    expect(ALL.filter((sentence) => sentence.trim() === '')).toEqual([]);
  });

  test('ni reproche, ni félicitation, ni mot de doctrine, ni ordre', () => {
    const forbidden =
      /péch|faute|coupable|honte|scrupule|pardon|absou|absolution|pénitence|contrition|grâce|manqu|oubli|retard|néglig|dommage|bravo|félicit|réussi|bien joué|devriez|devez|il faut|enfin|déjà confess|trop/i;
    expect(ALL.filter((sentence) => forbidden.test(sentence))).toEqual([]);
  });

  test('aucune promesse que le carnet ne tient pas', () => {
    const tooStrong =
      /garanti|inviolable|incassable|100 ?%|totalement|parfaitement|absolument|aucun risque|sans risque|jamais|toujours|sécurisé|en sécurité|à l’abri|impossible|protégé/i;
    expect(ALL.filter((sentence) => tooStrong.test(sentence))).toEqual([]);
  });

  test('aucun nombre, sauf les jours de vieilles notes, une date et la version d’iOS', () => {
    const allowed = [...SENTENCES.describeOldNotes, ...SENTENCES.describeLastConfession];
    const numbered = ALL.filter((sentence) => /\d/.test(sentence) && !allowed.includes(sentence));
    expect([...new Set(numbered)]).toEqual([expect.stringMatching(/^[^\d]*iOS 16[^\d]*$/)]);
  });
});

describe('ce que le carnet ne protège pas', () => {
  const listThreats = (phone: Phone, isLockOn = true, isKeyInOldBackups: boolean | null = false) =>
    words.listProtectionLimits(phone, isLockOn, isKeyInOldBackups).flatMap(({ threats }) => threats);

  /** De quoi parle la phrase de chaque menace : un numéro collé à une autre phrase ne passe pas. */
  const SUBJECTS: Readonly<Record<number, RegExp>> = {
    2: /verrou est éteint.*peut lire/,
    3: /sans code laisse lire/,
    4: /peut déverrouiller.*peut ouvrir ce carnet/,
    5: /verrou est éteint.*peut lire/,
    6: /copie d’écran reste possible/,
    7: /iOS 16, un enregistrement de l’écran/,
    9: /près de vous peut lire l’écran/,
    12: /sauvegarde.*peut rendre des notes effacées/,
    14: /clavier.*dictée peuvent lire/,
    20: /accessibilité, peut tout lire/,
    21: /piraté.*peut tout lire/,
    22: /entendre le lecteur d’écran/,
    23: /vous force à ouvrir votre téléphone/,
  };

  test('chaque menace « pas protégé » de l’ADR a sa phrase, qui parle d’elle', () => {
    expect(THREATS).toHaveLength(24);
    const unprotected = THREATS.filter(({ isUnprotected }) => isUnprotected).map(({ number }) => number);
    // Témoin : la lecture du tableau trouve bien les verdicts.
    expect(unprotected).toEqual([3, 4, 6, 7, 9, 14, 20, 21, 23]);
    expect(listThreats(IPHONE)).toEqual(expect.arrayContaining(unprotected));
    // La copie et l'enregistrement de l'écran sont empêchés sur Android.
    expect(listThreats(ANDROID)).toEqual(
      expect.arrayContaining(unprotected.filter((number) => number !== 6 && number !== 7)),
    );
    expect(listThreats(ANDROID)).not.toContain(6);
    for (const { threats, words: sentence } of EVERY_LIMIT) {
      for (const number of threats) expect(sentence).toMatch(SUBJECTS[number] ?? /menace sans sujet/);
    }
  });

  test.each([
    ['Android', ANDROID, true, []],
    ['Android, verrou éteint', ANDROID, false, ['verrou éteint']],
    ['Android sans code', { ...ANDROID, hasCode: false }, true, []],
    ['iPhone', IPHONE, true, ['iPhone']],
    [
      'iPhone sans code, verrou éteint',
      { ...IPHONE, hasCode: false },
      false,
      ['verrou éteint', 'iPhone', 'iPhone sans code'],
    ],
  ] as const)('%s : les phrases de l’ADR, mot pour mot', (_, phone, isLockOn, cases: readonly string[]) => {
    const written = WRITTEN_LIMITS.filter(({ only }) => only === null || cases.includes(only)).map(
      ({ words: sentence }) =>
        phone.system === 'ios' ? sentence.replace(', surtout si vous l’avez ajouté,', '') : sentence,
    );
    expect(words.listProtectionLimits(phone, isLockOn, false).map(({ words: sentence }) => sentence)).toEqual(
      written,
    );
  });

  test('ce que l’app dit du chiffrement et de l’effacement est dans l’ADR, mot pour mot', () => {
    const { encrypted, noRecovery, notBackedUp, limits, missingTexts } = words.NOTEBOOK_TEXTS;
    for (const sentence of [`${encrypted} ${noRecovery}`, notBackedUp, limits, missingTexts]) {
      expect(ADR_WORDS).toContain(sentence);
    }
    expect(ADR_WORDS).toContain(words.describeNotebookErasure(ANDROID, null));
  });

  test.each([
    ['keyLost', 'Absente', 'Présente'],
    ['damaged', 'Lue', 'Ne s’ouvre pas, ou son contenu n’a pas la forme attendue'],
    ['unavailable', 'Erreur', 'Présente ou non'],
  ] as const)('« %s » : la phrase et les choix du tableau de la section 6', (failure, key, box) => {
    const { text, choices } = words.FAILURE_WORDS[failure];
    const row = VAULT_ROWS.find((cells) => cells[0] === key && cells[1] === box);
    expect(row?.at(-1)).toBe(`« ${text} » ${choices.map((choice) => `« ${choice} »`).join(', ')}`);
  });

  test('verrou éteint : l’app dit qui peut lire', () => {
    for (const phone of PHONES) {
      expect(listThreats(phone)).not.toContain(2);
      expect(listThreats(phone, false)).toEqual(expect.arrayContaining([2, 5, ...listThreats(phone)]));
    }
  });

  test('iPhone sans code : une sauvegarde peut rendre des notes effacées, et l’app ne promet pas le contraire', () => {
    const withoutCode = { ...IPHONE, hasCode: false };
    expect(listThreats(withoutCode)).toContain(12);
    expect(words.describeNotebookErasure(withoutCode, false)).toMatch(
      /sauvegarde de cet iPhone pourrait les rendre\.$/,
    );
    expect(ADR_WORDS).toContain('Restaurer une sauvegarde de cet iPhone pourrait les rendre.');
    for (const phone of [IPHONE, ANDROID, { ...ANDROID, hasCode: false }]) {
      expect(listThreats(phone)).not.toContain(12);
      expect(words.describeNotebookErasure(phone, false)).toMatch(/Personne ne pourra les retrouver\.$/);
    }
  });

  test('code posé après la première note, ou carnet fermé : l’app ne promet rien sur les anciennes sauvegardes', () => {
    for (const answer of [true, null]) {
      expect(listThreats(IPHONE, true, answer)).toContain(12);
      expect(words.describeNotebookErasure(IPHONE, answer)).toMatch(/pourrait les rendre\.$/);
      // Android ne sauvegarde pas le carnet : rien n'y change.
      expect(listThreats(ANDROID, true, answer)).not.toContain(12);
      expect(words.describeNotebookErasure(ANDROID, answer)).toMatch(/Personne ne pourra les retrouver\.$/);
    }
  });
});

describe('carnet fermé, rien ne laisse voir qu’il a servi', () => {
  const steps: readonly SessionStep[] = [
    { kind: 'closed' },
    { kind: 'asking', isAway: false },
    { kind: 'returning', agreedAt: NOW },
    { kind: 'loading', lastActivityAt: NOW },
    { kind: 'stuck', failure: 'keyLost', lastActivityAt: NOW },
    { kind: 'closing', since: NOW },
  ];

  test.each(steps)('étape « $kind » : aucun avis, même s’il y en a à dire', (step) => {
    expect(words.listSessionNotices({ ...TROUBLED, step })).toEqual([]);
  });

  test('ouvert, chaque avis se dit seul quand il est seul', () => {
    expect(words.listSessionNotices(TROUBLED)).toHaveLength(4);
    const quiet: VaultSession = { ...CLOSED_SESSION, step: OPEN };
    expect(words.listSessionNotices(quiet)).toEqual([]);
    const alone = [
      [{ ...quiet, isPhoneUnprotected: true }, /pas de code/],
      // Des mots ajoutés, ou ôtés : la phrase ne dit pas lesquels.
      [{ ...quiet, hasLostChange: true }, /^La dernière fois, votre dernière modification n’a pas pu/],
      [{ ...quiet, changed: 1, refused: 1 }, /n’a pas gardé votre dernière modification\. L’app réessaiera/],
      [{ ...quiet, step: { ...OPEN, isClosingSoon: true } }, /^Le carnet va se fermer\.$/],
    ] as const;
    for (const [session, sentence] of alone) {
      expect(words.listSessionNotices(session)).toEqual([expect.stringMatching(sentence)]);
    }
  });

  test('effacer : la même phrase, qu’il y ait des notes ou non', () => {
    for (const phone of PHONES) {
      expect(words.describeNotebookErasure(phone, null)).toMatch(/s’il y en a\./);
    }
  });

  test('le lecteur d’écran dit l’ouverture et la fermeture, une fois', () => {
    const closing: SessionStep = { kind: 'closing', since: NOW };
    expect(words.announceStep({ kind: 'loading', lastActivityAt: NOW }, OPEN)).toBe('Carnet ouvert');
    expect(words.announceStep(OPEN, { kind: 'closed' })).toBe('Carnet fermé');
    expect(words.announceStep(OPEN, closing)).toBe('Carnet fermé');
    expect(words.announceStep(closing, { kind: 'closed' })).toBeNull();
    // Le système a déjà dit le refus.
    expect(words.announceStep({ kind: 'asking', isAway: true }, { kind: 'closed' })).toBeNull();
    expect(words.announceStep(OPEN, { ...OPEN, isClosingSoon: true })).toBeNull();
  });
});

test('une panne dit que rien n’est effacé ; seul un carnet qui ne s’ouvrira plus propose d’effacer', () => {
  const [retry, restart, later] = ['Réessayer', 'Effacer et recommencer', 'Plus tard'];
  expect(words.FAILURE_WORDS.unavailable.choices).toEqual([retry, later]);
  expect(words.FAILURE_WORDS.keyLost.choices).toEqual([retry, restart, later]);
  expect(words.FAILURE_WORDS.damaged.choices).toEqual([retry, restart, later]);
  for (const failure of ['damaged', 'unavailable'] as const) {
    expect(words.FAILURE_WORDS[failure].text).toMatch(/Rien n’est effacé/);
  }
  // Ce que l'écran propose, l'app l'accepte.
  for (const failure of ['keyLost', 'damaged', 'unavailable'] as const) {
    const stuck: VaultSession = { ...CLOSED_SESSION, step: { kind: 'stuck', failure, lastActivityAt: NOW } };
    expect(canErase(stuck)).toBe(words.FAILURE_WORDS[failure].choices.includes(restart));
  }
});

test('dit les jours en français', () => {
  expect(words.describeLastConfession('2026-11-03')).toBe('Dernière confession : mardi 3 novembre 2026.');
  expect(words.describeOldNotes()).toContain('plus de 30 jours');
});
