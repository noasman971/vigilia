// Texte d'un psaume, d'après horasscripts.pl de Divinum Officium (`psalm` l. 469-707) (licence MIT, Copyright
// (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Psaume ou cantique d'une heure (lot L5 ; `docs/office.md`, section 4.4) : ses versets, l'endroit où il reprend
 * son antienne, et sa doxologie.
 *
 * Le texte rendu est celui de la base, ligne pour ligne : numéros et lettres (« 144:13b »), flexes « † »,
 * médiantes « ‡ », rubriques « (fit reverentia) ». Deux ajouts, ceux de DO : la marque « /:‡:/ » de la reprise,
 * et l'antienne à la place de « $ant » au psaume 94. Ce que DO ôte à l'affichage (lettres, « † ») est l'affaire
 * de l'app.
 */
import type { HourAbsence, HourItem, HourPartKey, HourPsalmPiece, PsalmReference } from '../office-types.ts';
import { readGloriaPatri } from '../prayers/gloria-patri.ts';
import type { PrayerContext } from '../prayers/prayer-context.ts';
import { notePsalmodyRule } from '../prayers/prayer-rules.ts';
import type { PrayerItem } from '../prayers/prayer-texts.ts';
import { markAntiphonResumption } from './antiphon-resumption.ts';
import {
  cutPsalm,
  describePsalmFile,
  readPsalmFile,
  restrictHeading,
  type CanticleHeading,
} from './psalm-lines.ts';

/** Cantique des trois enfants (*Benedícite*) : jamais de Glória Patri (CR n. 201, à vérifier). */
const BENEDICITE = 210;
/** *Magníficat* : DO n'y marque jamais la reprise de l'antienne (l. 652). */
const MAGNIFICAT = 232;
/** Psaume de l'invitatoire, dit au IIIe nocturne de l'Épiphanie avec son antienne entre les versets. */
const INVITATORY_PSALM = 94;

/** Psaume lu, avec ce que `HourPsalmPiece` ne dit pas encore. */
export type PsalmPiece = HourPsalmPiece & {
  /** Titre et lieu d'un cantique (« Canticum Zachariæ », « Luc. 1:68-79 ») ; `null` pour un psaume. */
  readonly heading: CanticleHeading | null;
  /**
   * Vrai si le psaume commence par les mots de son antienne : la marque est dans son texte, et DO la met aussi à
   * la fin de l'antienne dite avant lui (`ANTIPHON_RESUMPTION_MARK`), pas à celle d'après.
   */
  readonly resumesAntiphon: boolean;
};

/** Psaume, puis ce qui le finit. */
export type PsalmReading = {
  readonly psalm: PsalmPiece;
  /** Doxologie, son omission voulue, ou `null` : le psaume n'en a pas (*Benedícite*). */
  readonly doxology: PrayerItem | null;
};

/** Ce qui entoure le psaume. */
export type PsalmOptions = {
  /**
   * Antienne dite **juste avant** ce psaume, entière et sans « Ant. », « Allelúja » du temps pascal compris et
   * avant tout retrait d'« Allelúja ». Rien pour le second psaume d'une même antienne.
   */
  readonly antiphon?: string | null;
  /** Faux : pas de doxologie (« &psalm(129,1) »). Vrai par défaut. */
  readonly hasDoxology?: boolean;
};

/** Partie de l'heure à laquelle appartient un psaume. */
function findPart(number: number, hour: PrayerContext['office']['hour']): HourPartKey {
  if (number >= 231 && number <= 233) return 'gospel-canticle';
  return hour === 'matins' ? 'nocturns' : 'psalmody';
}

/** Doxologie d'un psaume. */
function readDoxology(context: PrayerContext, number: number, isSaid: boolean): PsalmReading['doxology'] {
  if (!isSaid) return null;
  if (number === BENEDICITE) {
    notePsalmodyRule(context.reader.decisions.recorder, 'psalmody.benedicite-without-gloria');
    return null;
  }
  const read = readGloriaPatri(context, 'psalm', findPart(number, context.office.hour));
  if (read.kind !== 'text') return read;
  return { ...read, token: '&Gloria', parentheses: 'rubric' };
}

/** Nom de la doxologie pour `HourPsalmPiece`. */
function nameDoxology(
  context: PrayerContext,
  doxology: PsalmReading['doxology'],
): HourPsalmPiece['doxology'] {
  if (doxology === null || doxology.kind === 'omission') return 'none';
  return context.rules.office.hasRequiemInsteadOfGloria ? 'requiem' : 'gloria';
}

/** Versets avec leur marque de reprise, et l'antienne entre les versets du psaume 94. */
function joinAntiphon(lines: readonly string[], number: number, antiphon: string) {
  const marked = number === MAGNIFICAT ? null : markAntiphonResumption(lines, antiphon);
  const resumed = marked ?? lines;
  const said = number === INVITATORY_PSALM ? resumed.map((line) => insertAntiphon(line, antiphon)) : resumed;
  return { lines: said, resumesAntiphon: marked !== null };
}

const insertAntiphon = (line: string, antiphon: string): string =>
  line === '$ant' ? `Ant. ${antiphon}` : line;

/**
 * Psaume ou cantique, entier ou par versets.
 * @param reference Psaume et ses bornes.
 * @param context Contexte de l'heure (un `HourContext` convient).
 * @param options Antienne dite juste avant ; doxologie.
 * @returns Le psaume et sa doxologie, ou l'absence du psaume ou des versets demandés.
 */
export function readPsalm(
  reference: PsalmReference,
  context: PrayerContext,
  { antiphon = null, hasDoxology = true }: PsalmOptions = {},
): PsalmReading | HourAbsence {
  const { number } = reference;
  const file = readPsalmFile(context.reader, number);
  const cut = file === null ? null : cutPsalm(file, reference);
  if (file === null || cut === null || cut.lines.length === 0) {
    return { kind: 'absence', file: describePsalmFile(number), section: '__preamble' };
  }
  const said =
    antiphon === null
      ? { lines: cut.lines, resumesAntiphon: false }
      : joinAntiphon(cut.lines, number, antiphon.trim());
  const { recorder } = context.reader.decisions;
  if (said.resumesAntiphon) notePsalmodyRule(recorder, 'psalmody.antiphon-resumption', { psalm: number });
  const doxology = readDoxology(context, number, hasDoxology);
  const psalm: PsalmPiece = {
    kind: 'psalm',
    psalm: reference,
    text: said.lines.join('\n'),
    doxology: nameDoxology(context, doxology),
    sources: [{ ...file.source, lines: cut.range, provenance: 'psalter' }],
    heading: restrictHeading(file.heading, reference),
    resumesAntiphon: said.resumesAntiphon,
  };
  return { psalm, doxology };
}

/**
 * Morceaux d'un psaume lu, dans l'ordre où ils se disent.
 * @param reading Psaume lu, ou son absence.
 */
export function listPsalmItems(reading: PsalmReading | HourAbsence): readonly HourItem[] {
  if ('kind' in reading) return [reading];
  return reading.doxology === null ? [reading.psalm] : [reading.psalm, reading.doxology];
}
