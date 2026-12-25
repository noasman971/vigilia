/**
 * Phrases du carnet de confession, toutes ici : un test lit la liste entière (ADR 0013, sections 3, 4, 6 à 8). Pur.
 * **À valider par le propriétaire.** Aucun écran ne les montre encore, et elles ne sont vraies qu'avec le coffre (lot C2),
 * le verrou (C4) et le module natif (C6) : ne pas en montrer une avant.
 *
 * Trois règles : dire vrai, y compris ce que le carnet ne protège pas ; ni reproche, ni félicitation, ni mot sur la
 * confession elle-même ; carnet fermé, ne jamais laisser voir s'il a servi.
 */
import { formatLongDate } from '../ui/liturgical-words.ts';
import {
  ARE_ADDED_IPHONE_KEYBOARDS_REFUSED,
  CAN_ERASE_WHILE_CLOSED,
  IS_IPHONE_KEY_OUT_OF_BACKUPS,
  OLD_NOTES_AFTER_DAYS,
} from './owner-choices.ts';
import {
  isLastSealRefused,
  type PhoneSystem,
  type SessionStep,
  type VaultFailure,
  type VaultSession,
} from './vault-session.ts';

export const NOTEBOOK_TEXTS = {
  open: 'Ouvrir',
  close: 'Fermer',
  write: 'Écrire',
  /** Page vide. Jamais un exemple. */
  firstNote: 'Écrire une note',
  /** Au-dessus de la page vide, avant la première note. */
  encrypted: 'Vos notes sont chiffrées sur ce téléphone. Vigilia ne les envoie nulle part.',
  noRecovery:
    'Si vous changez de téléphone ou désinstallez l’app, elles sont perdues. Personne ne pourra les retrouver.',
  full: 'La page est pleine : elle ne prend pas la suite. Ce qui est déjà écrit reste.',
  restore: 'Remettre',
  keep: 'Garder',
  keepOpen: 'Garder ouvert',
  confessionDone: 'Ma confession est faite',
  eraseNotes: 'Effacer mes notes',
  keepForNow: 'Garder pour l’instant',
  keepDay: 'Garder le jour de ma confession',
  options: 'Options',
  erase: 'Effacer',
  eraseAnswer: 'Oui, tout effacer',
  erased: 'Carnet effacé',
  protection: 'Ce qui protège ce carnet',
  notBackedUp:
    'Vigilia demande au téléphone de ne pas sauvegarder ces notes. Une copie ne s’ouvrirait pas sur un autre téléphone.',
  limits: 'Ce carnet ne protège pas de tout :',
  /** Au bas de la page, tant qu'aucune source n'est donnée (point 8). */
  missingTexts:
    'La préparation, l’examen de conscience et le déroulement ne sont pas encore dans l’app. Prenez votre livre.',
} as const;

/** Une limite dite à la personne, et les menaces du tableau de l'ADR 0013, section 4, qu'elle couvre. */
export type ProtectionLimit = { readonly threats: readonly number[]; readonly words: string };

const IPHONE_LIMITS: readonly ProtectionLimit[] = [
  {
    threats: [6, 7],
    words: 'Une copie d’écran reste possible ; avec iOS 16, un enregistrement de l’écran aussi.',
  },
  ...(IS_IPHONE_KEY_OUT_OF_BACKUPS
    ? []
    : [{ threats: [12], words: 'Restaurer une sauvegarde de cet iPhone peut rendre des notes effacées.' }]),
];

/**
 * Ce que le carnet ne protège pas. Une menace « pas protégé » de plus dans l'ADR demande sa phrase ici : un test le garde.
 * @param isLockOn Faux si la personne a éteint le verrou.
 */
export function listProtectionLimits(system: PhoneSystem, isLockOn: boolean): readonly ProtectionLimit[] {
  const hidesAddedKeyboards = system === 'ios' && ARE_ADDED_IPHONE_KEYBOARDS_REFUSED;
  return [
    ...(isLockOn
      ? []
      : [
          {
            threats: [2, 5],
            words: 'Le verrou est éteint : qui tient votre téléphone déverrouillé peut lire ce carnet.',
          },
        ]),
    {
      threats: [4],
      words:
        'Qui peut déverrouiller votre téléphone, par son code, son empreinte ou son visage, peut ouvrir ce carnet.',
    },
    { threats: [3], words: 'Un téléphone sans code laisse lire le carnet à qui l’ouvre.' },
    {
      threats: [14],
      words: `Votre clavier${hidesAddedKeyboards ? '' : ', surtout si vous l’avez ajouté,'} et la dictée peuvent lire ce que vous écrivez.`,
    },
    {
      threats: [9, 22],
      words:
        'Une personne près de vous peut lire l’écran, ou entendre le lecteur d’écran. Prenez des écouteurs.',
    },
    ...(system === 'ios' ? IPHONE_LIMITS : []),
    {
      threats: [20, 21],
      words: 'Un téléphone piraté, ou une app à qui vous avez ouvert l’accessibilité, peut tout lire.',
    },
    {
      threats: [23],
      words: CAN_ERASE_WHILE_CLOSED
        ? 'Si l’on vous force à ouvrir votre téléphone, vous pouvez tout effacer sans ouvrir le carnet.'
        : 'Si l’on vous force à ouvrir votre téléphone, ce carnet peut être lu.',
    },
  ];
}

/** Avant d'effacer. La même phrase, que le carnet ait servi ou non. */
export const describeNotebookErasure = (system: PhoneSystem): string =>
  'Toutes les notes de ce carnet seront effacées, s’il y en a. ' +
  (system === 'ios' && !IS_IPHONE_KEY_OUT_OF_BACKUPS
    ? 'Restaurer une sauvegarde de cet iPhone pourrait les rendre.'
    : 'Personne ne pourra les retrouver.');

/** Pourquoi le carnet ne s'ouvre pas, et ce que la personne peut faire. Une panne ne propose jamais d'effacer. */
export const FAILURE_WORDS: Readonly<
  Record<VaultFailure, { readonly text: string; readonly choices: readonly string[] }>
> = {
  keyLost: {
    text: 'Votre téléphone ne retrouve pas la clé de ces notes. Sans elle, personne ne peut les lire.',
    choices: ['Réessayer', 'Effacer et recommencer', 'Plus tard'],
  },
  damaged: {
    text: 'L’app n’arrive pas à lire ce carnet. Rien n’est effacé.',
    choices: ['Réessayer', 'Plus tard'],
  },
  unavailable: {
    text: 'Votre téléphone n’a pas pu ouvrir le carnet. Rien n’est effacé. Réessayez.',
    choices: ['Réessayer', 'Plus tard'],
  },
};

/** Ce que l'app dit d'elle-même, carnet ouvert. Fermé, rien : ce serait montrer qu'il a servi. */
export function listSessionNotices(session: VaultSession): readonly string[] {
  if (session.step.kind !== 'open') return [];
  return [
    ...(session.isPhoneUnprotected
      ? ['Votre téléphone n’a pas de code : qui l’ouvre peut lire ce carnet.']
      : []),
    ...(session.hasLostChange ? ['La dernière fois, vos derniers mots n’ont pas pu être gardés.'] : []),
    ...(isLastSealRefused(session)
      ? [
          'Votre téléphone n’a pas gardé vos derniers mots. L’app réessaiera quand vous écrirez, et à la fermeture du carnet.',
        ]
      : []),
    ...(session.step.isClosingSoon ? ['Le carnet va se fermer.'] : []),
  ];
}

/** Mot du lecteur d'écran quand le carnet s'ouvre ou se ferme ; `null` si rien n'est à dire. */
export function announceStep(before: SessionStep, after: SessionStep): string | null {
  if (before.kind !== 'open' && after.kind === 'open') return 'Carnet ouvert';
  return before.kind === 'open' && after.kind !== 'open' ? 'Carnet fermé' : null;
}

/** Ligne sous de vieilles notes, avec « Garder ». Un nombre de jours, jamais un nombre de notes. */
export const describeOldNotes = (): string | null =>
  OLD_NOTES_AFTER_DAYS === null
    ? null
    : `Ces notes ont plus de ${OLD_NOTES_AFTER_DAYS} jours. Sont-elles encore utiles ?`;

/** « Dernière confession : mardi 3 novembre 2026. » Seulement si la personne a demandé de garder ce jour. */
export const describeLastConfession = (date: string): string =>
  `Dernière confession : ${formatLongDate(date).toLowerCase()}.`;
