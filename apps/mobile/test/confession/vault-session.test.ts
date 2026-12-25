// Ouverture et fermeture du carnet : chaque état, chaque réponse du téléphone, et tout ce qui doit le fermer.
import { describe, expect, test } from 'vitest';
import {
  advanceSession,
  canErase,
  CLOSED_SESSION,
  countMillisecondsToNextTick,
  findVaultState,
  isLastSealRefused,
  isUnsealed,
  judgePhoneAnswer,
  keepsScreenAwake,
  mustAskPhone,
  RETURN_LIMIT_MS,
  type SessionEvent,
  type VaultSession,
  type VaultState,
} from '../../src/confession/vault-session.ts';
import { IDLE_LIMIT_MS, IDLE_WARNING_MS } from '../../src/confession/owner-choices.ts';

/** Instant quelconque : l'horloge du téléphone ne part pas de zéro. */
const START = 5_000_000;
const MINUTE = 60_000;

const ASK: SessionEvent = { kind: 'openAsked', lock: 'on', hasPhoneCode: true };
const agree = (attempt: number): SessionEvent => ({ kind: 'phoneAnswered', attempt, verdict: 'open' });
const read = (attempt: number, state: VaultState = 'readable'): SessionEvent => ({
  kind: 'vaultRead',
  attempt,
  state,
});
const move = (to: 'active' | 'inactive' | 'background'): SessionEvent => ({ kind: 'appMoved', to });

/** Suit des événements, tous au même instant. */
const follow = (session: VaultSession, events: readonly SessionEvent[], now = START): VaultSession =>
  events.reduce((current, event) => advanceSession(current, event, now), session);

const ASKING = follow(CLOSED_SESSION, [ASK]);
const LOADING = follow(ASKING, [agree(1)]);
const OPEN = follow(LOADING, [read(2)]);
const STUCK = follow(LOADING, [read(2, 'keyLost')]);
const WRITTEN = follow(OPEN, [{ kind: 'changed' }]);
const CLOSING = follow(WRITTEN, [{ kind: 'left' }]);

const EVERY_STEP = {
  closed: CLOSED_SESSION,
  asking: ASKING,
  loading: LOADING,
  stuck: STUCK,
  open: OPEN,
  closing: CLOSING,
};

test('les étapes de ces essais sont les bonnes', () => {
  for (const [kind, session] of Object.entries(EVERY_STEP)) expect(session.step.kind).toBe(kind);
});

describe('clé et base (section 6)', () => {
  test.each([
    ['read', 'present', 'readable'],
    ['absent', 'absent', 'empty'],
    ['read', 'absent', 'empty'],
    ['absent', 'present', 'keyLost'],
    ['failed', 'present', 'unavailable'],
    ['failed', 'absent', 'unavailable'],
    ['read', 'refused', 'damaged'],
    ['absent', 'refused', 'keyLost'],
    ['failed', 'refused', 'unavailable'],
    ['read', 'failed', 'unavailable'],
    ['absent', 'failed', 'unavailable'],
    ['failed', 'failed', 'unavailable'],
  ] as const)('clé « %s », base « %s » : %s', (key, box, state) => {
    expect(findVaultState(key, box)).toBe(state);
  });

  test.each([
    ['keyLost', true],
    ['unavailable', false],
    ['damaged', false],
  ] as const)('%s : effacer proposé, %s', (failure, isOffered) => {
    const stuck = follow(LOADING, [read(2, failure)]);
    expect(stuck.step).toEqual({ kind: 'stuck', failure });
    expect(canErase(stuck)).toBe(isOffered);
  });

  test('« Réessayer » relit, sans nouvelle demande au téléphone', () => {
    const retried = follow(STUCK, [{ kind: 'retried' }]);
    expect(retried.step.kind).toBe('loading');
    expect(follow(retried, [read(retried.attempt)]).step.kind).toBe('open');
  });
});

describe('verrou (section 7)', () => {
  test('seul un verrou éteint par la personne dispense de la demande', () => {
    expect((['on', 'off', 'unset', 'unreadable'] as const).map(mustAskPhone)).toEqual([
      true,
      false,
      true,
      true,
    ]);
  });

  test.each([
    // Système, code sur le téléphone, réponse, carnet.
    ['android', true, null, 'open'],
    ['ios', true, null, 'open'],
    ['android', false, 'not_enrolled', 'openWithoutCode'],
    ['ios', false, 'passcode_not_set', 'openWithoutCode'],
    // Un seul des deux signes ne suffit pas.
    ['android', true, 'not_enrolled', 'stayClosed'],
    ['ios', true, 'passcode_not_set', 'stayClosed'],
    ['android', false, 'user_cancel', 'stayClosed'],
    ['ios', false, 'user_cancel', 'stayClosed'],
    // Le mot d'un système ne vaut rien sur l'autre : sur iPhone, « not_enrolled » n'exclut pas un code.
    ['ios', false, 'not_enrolled', 'stayClosed'],
    ['ios', true, 'not_enrolled', 'stayClosed'],
    ['android', false, 'passcode_not_set', 'stayClosed'],
    ['android', true, 'lockout', 'stayClosed'],
    ['ios', true, 'réponse inconnue', 'stayClosed'],
  ] as const)('%s, code %s, réponse « %s » : %s', (system, hasPhoneCode, error, verdict) => {
    const answer = error === null ? { success: true as const } : { success: false as const, error };
    expect(judgePhoneAnswer(system, hasPhoneCode, answer)).toBe(verdict);
  });

  test('un refus laisse le carnet fermé ; un accord l’ouvre, en lecture', () => {
    expect(follow(ASKING, [{ kind: 'phoneAnswered', attempt: 1, verdict: 'stayClosed' }]).step.kind).toBe(
      'closed',
    );
    expect(OPEN.step).toMatchObject({ kind: 'open', mode: 'reading', isClosingSoon: false });
    expect(OPEN.isPhoneUnprotected).toBe(false);
  });

  test('un carnet encore vide s’ouvre comme un autre', () => {
    expect(follow(LOADING, [read(2, 'empty')]).step.kind).toBe('open');
  });

  test('téléphone sans code : ouvert, et l’app le retient pour le dire, verrou allumé ou éteint', () => {
    const asked = follow(ASKING, [{ kind: 'phoneAnswered', attempt: 1, verdict: 'openWithoutCode' }]);
    const unlocked = follow(CLOSED_SESSION, [{ kind: 'openAsked', lock: 'off', hasPhoneCode: false }]);
    for (const session of [asked, unlocked]) {
      expect(session.step.kind).toBe('loading');
      const open = follow(session, [read(session.attempt)]);
      expect(open.isPhoneUnprotected).toBe(true);
      expect(follow(open, [{ kind: 'left' }]).isPhoneUnprotected).toBe(false);
    }
  });

  test('une seule demande par ouverture : toucher encore ne change rien', () => {
    for (const session of [ASKING, LOADING, STUCK, OPEN, CLOSING])
      expect(follow(session, [ASK])).toBe(session);
  });

  test('une réponse en retard, d’une ouverture passée, ne compte pas', () => {
    const askedAgain = follow(ASKING, [{ kind: 'left' }, ASK]);
    expect(follow(askedAgain, [agree(1)])).toBe(askedAgain);
    expect(follow(askedAgain, [{ kind: 'phoneAnswered', attempt: 1, verdict: 'stayClosed' }])).toBe(
      askedAgain,
    );
    const loadingAgain = follow(LOADING, [{ kind: 'left' }, ASK, agree(3)]);
    expect(follow(loadingAgain, [read(2)])).toBe(loadingAgain);
    expect(follow(CLOSED_SESSION, [agree(0), read(0)])).toBe(CLOSED_SESSION);
  });
});

describe('la demande d’empreinte met l’app en retrait : ce n’est pas un départ', () => {
  test.each(['inactive', 'background'] as const)('« %s » pendant la demande, puis retour', (away) => {
    const back = follow(ASKING, [move(away), agree(1), read(2), move('active')]);
    expect(back.step.kind).toBe('open');
    // Revenue : un vrai départ ferme.
    expect(follow(back, [move('background')]).step.kind).toBe('closed');
  });

  test('retour avant la réponse du téléphone', () => {
    const open = follow(ASKING, [move('inactive'), move('active'), agree(1), read(2)]);
    expect(open.returnsBefore).toBeNull();
    expect(countMillisecondsToNextTick(LOADING, START)).toBeNull();
  });

  test('l’écran éteint juste après l’accord : l’app ne revient pas à temps, le carnet se ferme', () => {
    const away = follow(ASKING, [move('background'), agree(1), read(2)]);
    expect(away.step.kind).toBe('open');
    expect(countMillisecondsToNextTick(away, START)).toBe(RETURN_LIMIT_MS);
    const [inTime, late] = [START + RETURN_LIMIT_MS - 1, START + RETURN_LIMIT_MS];
    expect(follow(away, [{ kind: 'ticked' }], inTime)).toBe(away);
    expect(follow(away, [move('active')], inTime)).toMatchObject({
      step: { kind: 'open' },
      returnsBefore: null,
    });
    // Encore en retrait : le délai court toujours.
    expect(follow(away, [move('inactive')], inTime)).toBe(away);
    // Le minuteur a pu dormir avec le téléphone : le retour ferme aussi.
    for (const event of [{ kind: 'ticked' }, move('active')] as const) {
      expect(follow(away, [event], late).step.kind).toBe('closed');
    }
  });

  test('l’accueil touché juste après l’accord est un départ', () => {
    const away = follow(ASKING, [move('inactive'), agree(1), move('inactive')]);
    expect(away.step.kind).toBe('loading');
    expect(follow(away, [move('background')]).step.kind).toBe('closed');
  });
});

describe('fermer', () => {
  test.each(['asking', 'loading', 'stuck', 'open'] as const)(
    '« Fermer » ou « Retour », étape « %s »',
    (kind) => {
      expect(follow(EVERY_STEP[kind], [{ kind: 'left' }]).step.kind).toBe('closed');
    },
  );

  test.each(['loading', 'stuck', 'open'] as const)('arrière-plan ou écran éteint, étape « %s »', (kind) => {
    expect(follow(EVERY_STEP[kind], [move('background')]).step.kind).toBe('closed');
    // Un appel, le centre de contrôle : le cache suffit.
    expect(follow(EVERY_STEP[kind], [move('inactive'), move('active')])).toEqual(EVERY_STEP[kind]);
  });

  test('fermé, plus rien ne l’ouvre sans demande', () => {
    const events: readonly SessionEvent[] = [
      agree(1),
      read(2),
      { kind: 'retried' },
      { kind: 'modeChosen', mode: 'writing' },
      { kind: 'touched' },
      { kind: 'changed' },
      { kind: 'ticked' },
      move('active'),
      { kind: 'left' },
    ];
    const closed = follow(OPEN, [{ kind: 'left' }]);
    expect(follow(closed, events)).toEqual(closed);
  });
});

describe('sans activité (point 15)', () => {
  const at = (elapsed: number, session = OPEN, event: SessionEvent = { kind: 'ticked' }) =>
    follow(session, [event], START + elapsed);

  test('prévient une minute avant, ferme à dix minutes', () => {
    expect([IDLE_LIMIT_MS, IDLE_WARNING_MS]).toEqual([10 * MINUTE, MINUTE]);
    expect(at(9 * MINUTE - 1)).toBe(OPEN);
    const warned = at(9 * MINUTE);
    expect(warned.step).toMatchObject({ kind: 'open', isClosingSoon: true });
    expect(at(10 * MINUTE - 1, warned)).toBe(warned);
    expect(at(10 * MINUTE, warned).step.kind).toBe('closed');
  });

  test.each([{ kind: 'touched' }, { kind: 'changed' }, { kind: 'modeChosen', mode: 'writing' }] as const)(
    'l’activité « $kind » relance les dix minutes',
    (event) => {
      const kept = at(9.5 * MINUTE, at(9 * MINUTE), event);
      expect(kept.step).toMatchObject({ kind: 'open', isClosingSoon: false });
      expect(at(18 * MINUTE, kept).step).toMatchObject({ isClosingSoon: false });
      expect(at(18.5 * MINUTE, kept).step).toMatchObject({ isClosingSoon: true });
    },
  );

  test('un minuteur en retard ne garde pas le carnet ouvert : toucher après le délai le ferme', () => {
    expect(at(10 * MINUTE, OPEN, { kind: 'touched' }).step.kind).toBe('closed');
    expect(at(10 * MINUTE, OPEN, { kind: 'modeChosen', mode: 'writing' }).step.kind).toBe('closed');
    expect(at(10 * MINUTE, OPEN, move('active')).step.kind).toBe('closed');
    // Le dernier mot, lui, se scelle.
    const late = at(10 * MINUTE, OPEN, { kind: 'changed' });
    expect([late.step.kind, isUnsealed(late)]).toEqual(['closing', true]);
  });

  test('donne la durée du prochain minuteur', () => {
    expect(countMillisecondsToNextTick(OPEN, START)).toBe(9 * MINUTE);
    expect(countMillisecondsToNextTick(at(9 * MINUTE), START + 9 * MINUTE)).toBe(MINUTE);
    expect(countMillisecondsToNextTick(OPEN, START + 20 * MINUTE)).toBe(0);
    for (const session of [CLOSED_SESSION, ASKING, STUCK, CLOSING]) {
      expect(countMillisecondsToNextTick(session, START)).toBeNull();
    }
  });

  test('l’écran reste allumé en lecture seulement', () => {
    expect(keepsScreenAwake(OPEN)).toBe(true);
    expect(keepsScreenAwake(follow(OPEN, [{ kind: 'modeChosen', mode: 'writing' }]))).toBe(false);
    for (const session of [CLOSED_SESSION, ASKING, LOADING, STUCK, CLOSING]) {
      expect(keepsScreenAwake(session)).toBe(false);
    }
  });
});

describe('écrire avant de fermer', () => {
  const sealed = (change: number): SessionEvent => ({ kind: 'sealed', change });
  const refused = (change: number): SessionEvent => ({ kind: 'sealFailed', change });

  test.each([
    ['« Fermer »', { kind: 'left' }, START],
    ['l’arrière-plan', move('background'), START],
    ['le délai', { kind: 'ticked' }, START + IDLE_LIMIT_MS],
  ] as const)('%s attend la dernière écriture', (_, event, now) => {
    const closing = follow(WRITTEN, [event], now);
    expect(closing.step.kind).toBe('closing');
    expect(follow(closing, [move('background'), { kind: 'left' }, { kind: 'ticked' }])).toBe(closing);
    expect(follow(closing, [sealed(1)])).toMatchObject({ step: { kind: 'closed' }, hasLostWords: false });
  });

  test('rien à sceller : fermé tout de suite', () => {
    expect(follow(WRITTEN, [sealed(1), { kind: 'left' }]).step.kind).toBe('closed');
  });

  test('un mot tapé pendant l’écriture reste à sceller, et la fermeture l’attend', () => {
    const twice = follow(WRITTEN, [{ kind: 'changed' }, sealed(1)]);
    expect(isUnsealed(twice)).toBe(true);
    const closing = follow(twice, [{ kind: 'left' }, sealed(1)]);
    expect(closing.step.kind).toBe('closing');
    expect(follow(closing, [refused(1)]).step.kind).toBe('closing');
    expect(follow(closing, [sealed(2)]).step.kind).toBe('closed');
  });

  test('refusée carnet ouvert : rien n’est perdu, et une écriture réussie l’efface', () => {
    const failed = follow(WRITTEN, [refused(1)]);
    expect([failed.step.kind, isUnsealed(failed), isLastSealRefused(failed)]).toEqual(['open', true, true]);
    const caughtUp = follow(failed, [{ kind: 'changed' }, sealed(2)]);
    expect([isUnsealed(caughtUp), isLastSealRefused(caughtUp)]).toEqual([false, false]);
    // Une ancienne réponse ne défait pas la dernière.
    expect(isUnsealed(follow(caughtUp, [sealed(1), refused(1)]))).toBe(false);
    expect(isLastSealRefused(follow(caughtUp, [refused(1)]))).toBe(false);
  });

  test('refusée à la fermeture : l’app le retient, jusqu’à une ouverture entière', () => {
    const lost = follow(CLOSING, [refused(1)]);
    expect(lost).toMatchObject({ step: { kind: 'closed' }, hasLostWords: true });
    // Une ouverture refusée ne l'a pas dit : il reste à dire.
    const stillLost = follow(lost, [ASK, { kind: 'phoneAnswered', attempt: 3, verdict: 'stayClosed' }]);
    expect(stillLost.hasLostWords).toBe(true);
    const reopened = follow(stillLost, [ASK, agree(4), read(5)]);
    expect(reopened).toMatchObject({ step: { kind: 'open' }, hasLostWords: true });
    expect([isUnsealed(reopened), isLastSealRefused(reopened)]).toEqual([false, false]);
    expect(follow(reopened, [{ kind: 'left' }]).hasLostWords).toBe(false);
  });
});

test('effacer sans ouvrir est permis (point 7) ; pas pendant une demande, une lecture ou une écriture', () => {
  expect(
    Object.entries(EVERY_STEP)
      .filter(([, session]) => canErase(session))
      .map(([kind]) => kind),
  ).toEqual(['closed', 'stuck', 'open']);
});
