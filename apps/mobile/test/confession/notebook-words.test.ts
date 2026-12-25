// Phrases du carnet : la liste entière, vraie, sans reproche ni promesse trop forte, et muette quand il est fermé.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { OLD_NOTES_AFTER_DAYS } from '../../src/confession/owner-choices.ts';
import * as words from '../../src/confession/notebook-words.ts';
import {
  CLOSED_SESSION,
  type SessionStep,
  type VaultFailure,
  type VaultSession,
} from '../../src/confession/vault-session.ts';

const SYSTEMS = ['android', 'ios'] as const;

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

const EVERY_LIMIT = SYSTEMS.flatMap((system) =>
  [true, false].flatMap((isLockOn) => words.listProtectionLimits(system, isLockOn)),
);

/** Chaque phrase que le carnet peut montrer ou dire. Un export de plus dans le module entre ici. */
const SENTENCES: Readonly<Record<keyof typeof words, readonly string[]>> = {
  NOTEBOOK_TEXTS: Object.values(words.NOTEBOOK_TEXTS),
  FAILURE_WORDS: Object.values(words.FAILURE_WORDS).flatMap(({ text, choices }) => [text, ...choices]),
  listProtectionLimits: EVERY_LIMIT.map((limit) => limit.words),
  describeNotebookErasure: SYSTEMS.map(words.describeNotebookErasure),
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
  /** Tableau de la section 4 : numéro et verdict de chaque menace. */
  const adr = readFileSync(
    fileURLToPath(new URL('../../../../docs/decisions/0013-carnet-de-confession.md', import.meta.url)),
    'utf8',
  );
  const table = adr.split('\n## 4. Menaces\n')[1]?.split('\n### ')[0] ?? '';
  const threats = [...table.matchAll(/^\| (\d+) \|.*\| ([^|]+) \|$/gmu)].map(([, number, verdict]) => ({
    number: Number(number),
    isUnprotected: /pas protégé/iu.test(verdict ?? ''),
  }));
  const covered = (system: (typeof SYSTEMS)[number], isLockOn: boolean) =>
    words.listProtectionLimits(system, isLockOn).flatMap((limit) => limit.threats);

  test('chaque menace « pas protégé » de l’ADR a sa phrase', () => {
    expect(threats).toHaveLength(24);
    const unprotected = threats.filter(({ isUnprotected }) => isUnprotected).map(({ number }) => number);
    // Témoin : la lecture du tableau trouve bien les verdicts.
    expect(unprotected).toEqual([3, 4, 6, 7, 9, 14, 20, 21, 23]);
    expect(covered('ios', true)).toEqual(expect.arrayContaining(unprotected));
    // La copie et l'enregistrement de l'écran sont empêchés sur Android.
    expect(covered('android', true)).toEqual(
      expect.arrayContaining(unprotected.filter((number) => number !== 6 && number !== 7)),
    );
    expect(covered('android', true)).not.toContain(6);
  });

  test('verrou éteint : l’app dit qui peut lire', () => {
    for (const system of SYSTEMS) {
      expect(covered(system, true)).not.toContain(2);
      expect(covered(system, false)).toEqual(expect.arrayContaining([2, 5, ...covered(system, true)]));
    }
  });
});

describe('carnet fermé, rien ne laisse voir qu’il a servi', () => {
  const steps: readonly SessionStep[] = [
    { kind: 'closed' },
    { kind: 'asking', isAway: false },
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
      [{ ...quiet, hasLostChange: true }, /^La dernière fois/],
      [{ ...quiet, changed: 1, refused: 1 }, /L’app réessaiera/],
      [{ ...quiet, step: { ...OPEN, isClosingSoon: true } }, /^Le carnet va se fermer\.$/],
    ] as const;
    for (const [session, sentence] of alone) {
      expect(words.listSessionNotices(session)).toEqual([expect.stringMatching(sentence)]);
    }
  });

  test('effacer : la même phrase, qu’il y ait des notes ou non', () => {
    for (const system of SYSTEMS) expect(words.describeNotebookErasure(system)).toMatch(/s’il y en a\./);
  });

  test('le lecteur d’écran dit l’ouverture et la fermeture, une fois', () => {
    expect(words.announceStep({ kind: 'loading', lastActivityAt: NOW }, OPEN)).toBe('Carnet ouvert');
    expect(words.announceStep(OPEN, { kind: 'closed' })).toBe('Carnet fermé');
    expect(words.announceStep(OPEN, { kind: 'closing', since: NOW })).toBe('Carnet fermé');
    expect(words.announceStep({ kind: 'closing', since: NOW }, { kind: 'closed' })).toBeNull();
    // Le système a déjà dit le refus.
    expect(words.announceStep({ kind: 'asking', isAway: true }, { kind: 'closed' })).toBeNull();
    expect(words.announceStep(OPEN, { ...OPEN, isClosingSoon: true })).toBeNull();
  });
});

test('une panne dit que rien n’est effacé, et ne propose pas d’effacer', () => {
  const failures: readonly VaultFailure[] = ['damaged', 'unavailable'];
  for (const failure of failures) {
    expect(words.FAILURE_WORDS[failure].text).toMatch(/Rien n’est effacé/);
    expect(words.FAILURE_WORDS[failure].choices.join()).not.toMatch(/effacer/i);
  }
  expect(words.FAILURE_WORDS.keyLost.choices).toEqual(['Réessayer', 'Effacer et recommencer', 'Plus tard']);
});

test('dit les jours en français', () => {
  expect(words.describeLastConfession('2026-11-03')).toBe('Dernière confession : mardi 3 novembre 2026.');
  expect(words.describeOldNotes()).toContain(`plus de ${OLD_NOTES_AFTER_DAYS} jours`);
});
