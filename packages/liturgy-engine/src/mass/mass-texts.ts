// Prières de l'Ordo et hachages de la messe, d'après Divinum Officium : LanguageTextTools.pm (`prayer`,
// l. 152-167) et missa/propers.pl (`%winner`, `%commune`, `%commemoratio`) (licence MIT, Copyright (c)
// 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Contexte de la composition d'une messe (lot P13 ; `docs/messe.md`, « Composition des propres ») : ce
 * que lisent `getitem`, `oratio` et leurs aides. Les fichiers se lisent comme DO les a chargés :
 * formulaire (`%winner`) et mémoire retenue (`%commemoratio`) par `officestring`, commun (`%commune`)
 * par `setupstring`.
 */
import type { FileId } from '@vigilia/content-schema';
import type { OfficeStringInput } from '../calendar/office-string.ts';
import type { MassOration } from '../commemorations/commemoration-sources.ts';
import type { PropagationForm } from '../commemorations/mass-commemorations.ts';
import type { DayOfWeek } from '../dates/civil-date.ts';
import { readSection, type OfficeFile, type TextReader } from '../text/text-resolution.ts';
import type { MassCoronation } from './coronation.ts';
import type { OrationCommemorations } from './oration-commemorations.ts';

/**
 * Forme de la Propagation de la foi retenue par le plan un dimanche des Missions (`PlannedMass.propagation` :
 * `missionSundayCollect`, puis `coronationOnMissionSunday`), ou `null` un autre jour.
 */
export type MissionSundayCollectOutcome = PropagationForm | null;

/** Ce que lit la composition d'une messe. */
export type MassTexts = {
  /** Lecteur des textes (domaine `missa`, contexte complet du jour, carnet de la composition). */
  readonly reader: TextReader;
  /** Lecture des en-têtes par `officestring` (mémoires), avec les conditions de la messe n. */
  readonly headers: OfficeStringInput;
  readonly massNumber: number;
  /** Formulaire (`$winner`), ou `null`. */
  readonly winnerFile: FileId | null;
  /** `%winner` : formulaire lu par `officestring`. */
  readonly winner: OfficeFile | null;
  /** `%commune` : commun lu par `setupstring`. */
  readonly commune: OfficeFile | null;
  /** `%commemoratio` : mémoire retenue lue par `officestring`. */
  readonly retained: OfficeFile | null;
  /** Semaine (`$dayname[0]`). */
  readonly week: string;
  readonly dayOfWeek: DayOfWeek;
  /** Nombre du jour (`$rank`). */
  readonly dayRank: number;
  /** Règle (`$rule`) et règle du commun (`$communerule`). */
  readonly rule: string;
  readonly communeRule: string;
  /**
   * Mémoires de chaque oraison : la collecte dit la liste du plan (lot P11) ; la secrète et la
   * postcommunion, la leur (`secretPostcommunionCommemorations`, relecture de P13).
   */
  readonly commemorations: Readonly<Record<MassOration, OrationCommemorations>>;
  readonly coronation: MassCoronation | null;
  readonly missionSundayCollect: MissionSundayCollectOutcome;
  /** Rubriques gardées (`$rubrics`) : Mandatum et préface ; faux pour les propres seuls. */
  readonly showsRubrics: boolean;
};

/** Fichier des prières de l'Ordo (`missa/Latin/Ordo/Prayers.txt`). */
export const PRAYERS_FILE = 'Ordo/Prayers';

/**
 * Prière de l'Ordo (`prayer`) : section de `Ordo/Prayers`, suivie de la ligne vide qui la sépare de la
 * suivante dans le fichier (forme de `setupstring`). Absente : marque `⟦manquant …⟧`.
 * @param texts Composition.
 * @param name Section (`Flectamus`, `Dominus vobiscum`).
 */
export function readPrayer(texts: MassTexts, name: string): string {
  const text = readSection(texts.reader, PRAYERS_FILE, name);
  return text === null ? `⟦manquant ${PRAYERS_FILE}:${name}⟧\n` : `${text}\n`;
}

/** Invitation « Orémus » de `prayer('Oremus')`, gardée en jeton (ADR 0008, sections 6.4 et 8.5). */
export const OREMUS_PRAYER = '$Oremus\n\n';

/**
 * Vrai si le jour est du temps pascal pour `getitem` et `oratio` (`$dayname[0] =~ /Pasc/i`).
 * @param texts Composition.
 */
export function isPaschalWeek(texts: MassTexts): boolean {
  return /Pasc/i.test(texts.week);
}
