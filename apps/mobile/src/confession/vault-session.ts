/**
 * Ouverture et fermeture du carnet de confession (ADR 0013, sections 6 et 7) : clé et base trouvées, réponses du
 * téléphone, départs, délai sans activité, dernière écriture.
 *
 * Pur : ni téléphone, ni stockage, ni minuteur. L'appelant (lots C2, C4 et C5) fait ce que dit l'état, puis raconte ce
 * qui s'est passé. L'état ne porte jamais le texte ni la clé : l'appelant les oublie dès qu'il lit « closed », même si le
 * coffre n'a pas encore répondu. Le coffre fait une chose à la fois : une lecture attend la fin de l'écriture en cours.
 */
import { countElapsed, hasClockGoneBack, type Instant } from './instant.ts';
import {
  CAN_ERASE_WHILE_CLOSED,
  IDLE_LIMIT_MS,
  IDLE_WARNING_MS,
  IS_LOCK_ON_AT_START,
} from './owner-choices.ts';

/**
 * Temps laissé à l'app pour revenir au premier plan après l'accord du téléphone. Passé ce délai, la personne est partie.
 * **Supposé** : à mesurer sur un téléphone au lot C4.
 */
export const RETURN_LIMIT_MS = 5_000;

/**
 * Temps laissé au coffre pour garder la dernière écriture. Passé ce délai, le carnet se ferme sans elle, et l'app oublie le
 * texte : sinon un téléphone muet le garderait ouvert. Le coffre abandonne de son côté, un peu plus tard (`vault.ts`), et se
 * rouvre alors. Un seul cas l'en empêche : le téléphone ne répond plus pendant qu'il garde la clé. Il faut relancer l'app.
 * **Supposé** : à mesurer au lot C4.
 */
export const SEAL_LIMIT_MS = 5_000;

// Clé et base

/** Ce qu'a donné la lecture de la clé. « failed » : le téléphone n'a pas répondu, ce n'est jamais une absence. */
export type KeyReading = 'read' | 'absent' | 'failed';

/** Ce qu'a donné celle de la base. « refused » : la clé ne l'ouvre pas, ou son contenu n'a pas la forme attendue. */
export type BoxReading = 'present' | 'absent' | 'refused' | 'failed';

/** Pourquoi le carnet ne s'ouvre pas. */
export type VaultFailure = 'keyLost' | 'damaged' | 'unavailable';

export type VaultState = 'readable' | 'empty' | VaultFailure;

/** Tableau de la section 6. Une panne passe avant tout : elle ne se lit jamais comme une clé perdue. */
export function findVaultState(key: KeyReading, box: BoxReading): VaultState {
  if (key === 'failed' || box === 'failed') return 'unavailable';
  // Clé seule : iPhone, après une réinstallation. La première note la remplace.
  if (box === 'absent') return 'empty';
  if (key === 'absent') return 'keyLost';
  return box === 'present' ? 'readable' : 'damaged';
}

// Verrou du téléphone

/** « unset » : pas encore de note, donc rien de gardé. « unreadable » : le réglage est avec la clé, et ne se lit pas. */
export type LockSetting = 'on' | 'off' | 'unset' | 'unreadable';

/** Faut-il demander au téléphone avant d'ouvrir ? Seul un verrou éteint par la personne en dispense. */
export const mustAskPhone = (lock: LockSetting): boolean =>
  lock === 'unset' ? IS_LOCK_ON_AT_START : lock !== 'off';

export type PhoneSystem = 'android' | 'ios';

/** `hasCode` : faux si `getEnrolledLevelAsync()` rend `NONE`. */
export type Phone = { readonly system: PhoneSystem; readonly hasCode: boolean };

/** Réponse d'`expo-local-authentication`, telle quelle. */
export type PhoneAnswer = { readonly success: true } | { readonly success: false; readonly error: string };

export type UnlockVerdict = 'open' | 'openWithoutCode' | 'stayClosed';

/** Mot de chaque système pour un téléphone sans code. Sur iPhone, « not_enrolled » dit autre chose : aucune biométrie. */
const NO_CODE_ERRORS: Readonly<Record<PhoneSystem, string>> = {
  android: 'not_enrolled',
  ios: 'passcode_not_set',
};

/**
 * Tableau de la section 7 (point 2 : le verrou du téléphone). Sans code, il faut les deux signes : le niveau de
 * protection et la réponse. Toute autre réponse, même inconnue, laisse le carnet fermé.
 */
export function judgePhoneAnswer({ system, hasCode }: Phone, answer: PhoneAnswer): UnlockVerdict {
  if (answer.success) return 'open';
  return !hasCode && answer.error === NO_CODE_ERRORS[system] ? 'openWithoutCode' : 'stayClosed';
}

// Session

export type NotebookMode = 'reading' | 'writing';

export type SessionStep =
  | { readonly kind: 'closed' }
  /** Le téléphone demande l'empreinte, le visage ou le code. `isAway` : sa demande a mis l'app en retrait. */
  | { readonly kind: 'asking'; readonly isAway: boolean }
  /** Accord donné, mais l'app est encore en retrait : rien ne se lit avant son retour, ni la clé ni la base. */
  | { readonly kind: 'returning'; readonly agreedAt: Instant }
  /** App revenue, ou verrou éteint : l'appelant lit la clé et la base. */
  | { readonly kind: 'loading'; readonly lastActivityAt: Instant }
  | { readonly kind: 'stuck'; readonly failure: VaultFailure; readonly lastActivityAt: Instant }
  | {
      readonly kind: 'open';
      readonly mode: NotebookMode;
      readonly lastActivityAt: Instant;
      /** « Le carnet va se fermer. » */
      readonly isClosingSoon: boolean;
    }
  /** Déjà caché : l'appelant scelle la dernière écriture, et dit toujours si elle est gardée, même après une exception. */
  | { readonly kind: 'closing'; readonly since: Instant };

export type VaultSession = {
  readonly step: SessionStep;
  /** Rang de la demande et de la lecture en cours : une réponse en retard, d'une ouverture passée, ne compte pas. */
  readonly attempt: number;
  /** Vrai si le téléphone n'a pas de code : l'app le dit à l'ouverture. */
  readonly isPhoneUnprotected: boolean;
  /** Rang du dernier changement, du dernier scellé, du dernier refusé par le téléphone. Il ne repart jamais de zéro. */
  readonly changed: number;
  readonly sealed: number;
  readonly refused: number;
  /**
   * La dernière modification de la fois d'avant n'a pas été gardée : des mots ajoutés, ou ôtés. À dire carnet ouvert :
   * fermé, ce serait dire qu'il a servi.
   */
  readonly hasLostChange: boolean;
};

export const CLOSED_SESSION: VaultSession = {
  step: { kind: 'closed' },
  attempt: 0,
  isPhoneUnprotected: false,
  changed: 0,
  sealed: 0,
  refused: 0,
  hasLostChange: false,
};

export type SessionEvent =
  /** « Confession » ou « Ouvrir » touché. */
  | { readonly kind: 'openAsked'; readonly lock: LockSetting; readonly hasPhoneCode: boolean }
  | { readonly kind: 'phoneAnswered'; readonly attempt: number; readonly verdict: UnlockVerdict }
  | { readonly kind: 'vaultRead'; readonly attempt: number; readonly state: VaultState }
  /** « Réessayer ». Sans nouvelle demande au téléphone. */
  | { readonly kind: 'retried' }
  | { readonly kind: 'modeChosen'; readonly mode: NotebookMode }
  /** Toucher, faire défiler, agir par le lecteur d'écran, « Garder ouvert ». */
  | { readonly kind: 'touched' }
  /** Le carnet a changé, au clavier, à la dictée ou par un bouton : c'est aussi une activité. */
  | { readonly kind: 'changed' }
  /** Le coffre a gardé, ou refusé, l'état du carnet à ce rang de changement. */
  | { readonly kind: 'sealed' | 'sealFailed'; readonly change: number }
  /** Minuteur, à l'instant que donne `countMillisecondsToNextTick`. */
  | { readonly kind: 'ticked' }
  /** `AppState` de React Native. Un écran éteint met aussi l'app à l'arrière-plan. */
  | { readonly kind: 'appMoved'; readonly to: 'active' | 'inactive' | 'background' }
  /** « Fermer », « Retour », ou tout autre départ des écrans du carnet. */
  | { readonly kind: 'left' }
  /**
   * La clé est détruite (section 9, étape 2) : il n'y a plus rien à sceller, à rouvrir ni à dire de l'ancien carnet.
   * À ne pas raconter avant : si cette étape échoue, rien n'a changé, et le texte ouvert reste.
   */
  | { readonly kind: 'erased' };

/** Vrai si un changement n'est pas encore dans le coffre. */
export const isUnsealed = ({ changed, sealed }: VaultSession): boolean => sealed < changed;

/** Vrai si le téléphone a refusé la dernière écriture, et que rien ne l'a rattrapée depuis. */
export const isLastSealRefused = ({ sealed, refused }: VaultSession): boolean => sealed < refused;

/** En lecture seulement : au confessionnal, on parle et on écoute sans toucher. */
export const keepsScreenAwake = ({ step }: VaultSession): boolean =>
  step.kind === 'open' && step.mode === 'reading';

/**
 * Vrai si l'écran propose « Effacer ». Une panne n'y mène jamais. Une clé perdue ou un carnet abîmé, si : « Effacer et
 * recommencer ». Ils ne s'ouvriront plus, et ce serait la seule sortie si le point 7 demande d'ouvrir avant d'effacer.
 */
export function canErase({ step }: VaultSession): boolean {
  if (step.kind === 'closed') return CAN_ERASE_WHILE_CLOSED;
  return step.kind === 'open' || (step.kind === 'stuck' && step.failure !== 'unavailable');
}

/** Ferme, ou scelle d'abord ce qui ne l'est pas. Ce qui devait se dire carnet ouvert l'a été. */
function close(session: VaultSession, now: Instant): VaultSession {
  const { step } = session;
  if (step.kind === 'closed' || step.kind === 'closing') return session;
  const wasOpen = step.kind === 'open';
  return {
    ...session,
    step: wasOpen && isUnsealed(session) ? { kind: 'closing', since: now } : { kind: 'closed' },
    isPhoneUnprotected: false,
    hasLostChange: session.hasLostChange && !wasOpen,
  };
}

const startLoading = (session: VaultSession, now: Instant): VaultSession => ({
  ...session,
  step: { kind: 'loading', lastActivityAt: now },
  attempt: session.attempt + 1,
});

/** Accord du téléphone. Sa demande a pu laisser l'app en retrait : elle a un court moment pour revenir. */
function followVerdict(session: VaultSession, verdict: UnlockVerdict, isAway: boolean, now: Instant) {
  if (verdict === 'stayClosed') return close(session, now);
  const agreed = { ...session, isPhoneUnprotected: verdict === 'openWithoutCode' };
  return isAway
    ? { ...agreed, step: { kind: 'returning', agreedAt: now } as const }
    : startLoading(agreed, now);
}

function followReading(session: VaultSession, state: VaultState, now: Instant): VaultSession {
  if (state !== 'readable' && state !== 'empty') {
    return { ...session, step: { kind: 'stuck', failure: state, lastActivityAt: now } };
  }
  return {
    ...session,
    step: { kind: 'open', mode: 'reading', lastActivityAt: now, isClosingSoon: false },
    sealed: session.changed,
    refused: session.changed,
  };
}

/** Activité : les dix minutes repartent, avertissement ôté. */
function touch(session: VaultSession, now: Instant): VaultSession {
  const { step } = session;
  if (step.kind === 'open')
    return { ...session, step: { ...step, lastActivityAt: now, isClosingSoon: false } };
  return step.kind === 'stuck' ? { ...session, step: { ...step, lastActivityAt: now } } : session;
}

/**
 * Ferme si un délai est passé : retour de l'app, dernière écriture, ou inactivité. Celui-ci vaut depuis l'accord, carnet lu
 * ou non : sinon une lecture qui traîne, ou « Réessayer », ouvrirait les notes des heures après.
 */
function followTime(session: VaultSession, now: Instant): VaultSession {
  const { step } = session;
  switch (step.kind) {
    case 'closed':
    case 'asking':
      return session;
    case 'returning': {
      const isLate = countElapsed(step.agreedAt, now) >= RETURN_LIMIT_MS;
      return isLate || hasClockGoneBack(step.agreedAt, now) ? close(session, now) : session;
    }
    case 'closing':
      return countElapsed(step.since, now) >= SEAL_LIMIT_MS
        ? { ...session, step: { kind: 'closed' }, hasLostChange: true }
        : session;
    case 'loading':
    case 'stuck':
    case 'open': {
      const idle = countElapsed(step.lastActivityAt, now);
      if (idle >= IDLE_LIMIT_MS) return close(session, now);
      const isClosingSoon = idle >= IDLE_LIMIT_MS - IDLE_WARNING_MS;
      if (step.kind !== 'open' || isClosingSoon === step.isClosingSoon) return session;
      return { ...session, step: { ...step, isClosingSoon } };
    }
  }
}

/**
 * L'app change de plan. La demande d'empreinte la met elle-même en retrait : tant qu'elle dure, ce n'est pas un départ.
 * Après l'accord, passer à l'arrière-plan en est un, et ne pas revenir à temps aussi. « inactive » seul (appel, centre de
 * contrôle) ne ferme pas : c'est au cache du lot C6 de cacher l'écran.
 */
function followApp(session: VaultSession, to: 'active' | 'inactive' | 'background', now: Instant) {
  const { step } = session;
  if (step.kind === 'asking') return { ...session, step: { ...step, isAway: to !== 'active' } };
  if (to === 'background') return close(session, now);
  return to === 'active' && step.kind === 'returning' ? startLoading(session, now) : session;
}

/** Réponse du coffre. À la fermeture, seule celle du dernier changement compte : les autres arrivent avant elle. */
function followSeal(session: VaultSession, isKept: boolean, change: number): VaultSession {
  const { step } = session;
  const next = isKept
    ? { ...session, sealed: Math.max(session.sealed, change) }
    : { ...session, refused: Math.max(session.refused, change) };
  if (change < session.changed) return next;
  if (step.kind === 'closing') return { ...next, step: { kind: 'closed' }, hasLostChange: !isKept };
  // Réponse venue après le délai de fermeture : le changement est gardé, il n'y a plus de perte à dire.
  return isKept && step.kind !== 'open' ? { ...next, hasLostChange: false } : next;
}

/** Carnet effacé. Les rangs restent : une réponse en retard, d'avant l'effacement, ne compte pas. */
const forget = ({ attempt, changed }: VaultSession): VaultSession => ({
  ...CLOSED_SESSION,
  attempt,
  changed,
  sealed: changed,
  refused: changed,
});

/** Un changement compte avant le délai : s'il arrive trop tard, le carnet se ferme, mais il se scelle encore. */
const countChange = (session: VaultSession, event: SessionEvent): VaultSession =>
  event.kind === 'changed' && session.step.kind === 'open'
    ? { ...session, changed: session.changed + 1 }
    : session;

/**
 * État suivant. Un événement qui n'a pas de sens à cette étape ne change rien. Le délai passe avant tout événement : le
 * téléphone arrête les minuteurs d'une app en retrait, et « ticked » peut donc venir trop tard, ou jamais.
 */
export function advanceSession(before: VaultSession, event: SessionEvent, now: Instant): VaultSession {
  const session = followTime(countChange(before, event), now);
  const { step } = session;
  switch (event.kind) {
    case 'openAsked':
      if (step.kind !== 'closed') return session;
      return mustAskPhone(event.lock)
        ? { ...session, step: { kind: 'asking', isAway: false }, attempt: session.attempt + 1 }
        : { ...startLoading(session, now), isPhoneUnprotected: !event.hasPhoneCode };
    case 'phoneAnswered':
      if (step.kind !== 'asking' || event.attempt !== session.attempt) return session;
      return followVerdict(session, event.verdict, step.isAway, now);
    case 'vaultRead':
      if (step.kind !== 'loading' || event.attempt !== session.attempt) return session;
      return followReading(session, event.state, now);
    case 'retried':
      return step.kind === 'stuck' ? startLoading(session, now) : session;
    case 'modeChosen': {
      const touched = touch(session, now);
      return touched.step.kind === 'open'
        ? { ...touched, step: { ...touched.step, mode: event.mode } }
        : session;
    }
    case 'touched':
      return touch(session, now);
    case 'changed':
      return step.kind === 'open' ? touch(session, now) : session;
    case 'sealed':
    case 'sealFailed':
      return followSeal(session, event.kind === 'sealed', event.change);
    case 'ticked':
      return session;
    case 'appMoved':
      return followApp(session, event.to, now);
    case 'left':
      return close(session, now);
    case 'erased':
      return forget(session);
  }
}

/** Durée jusqu'au prochain « ticked » utile, ou `null` s'il n'y a rien à attendre. Un minuteur en avance se repose. */
export function countMillisecondsToNextTick({ step }: VaultSession, now: Instant): number | null {
  const countLeft = (since: Instant, limit: number) => Math.max(0, limit - countElapsed(since, now));
  switch (step.kind) {
    case 'closed':
    case 'asking':
      return null;
    case 'returning':
      return countLeft(step.agreedAt, RETURN_LIMIT_MS);
    case 'closing':
      return countLeft(step.since, SEAL_LIMIT_MS);
    case 'loading':
    case 'stuck':
      return countLeft(step.lastActivityAt, IDLE_LIMIT_MS);
    case 'open':
      return countLeft(step.lastActivityAt, IDLE_LIMIT_MS - (step.isClosingSoon ? 0 : IDLE_WARNING_MS));
  }
}
