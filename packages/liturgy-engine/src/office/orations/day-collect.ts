// Oraison d'une heure, d'après horas/specials/orationes.pl de Divinum Officium (`oratio` l. 17-246) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Oraison de l'office, et ce qui la précède (phase 5, lot L11 ; `docs/office.md`, 8.1). La même recherche sert à toute
 * heure ; seuls changent le côté à Vêpres, `[Oratio Matutinum]` à Matines, et l'autre apôtre, dit aux grandes heures.
 *
 * L'oraison garde sa conclusion (CR n. 249), sauf si l'autre apôtre la suit (n. 110a).
 *
 * Non portés, sans cas en 1960 : les oraisons des papes (`OPapa`, `CPapa` : aucune [Rule] de l'office n'a ces mots),
 * `[Oratio Vigilia]` et les mémoires « precedenti » ou « sequenti » (aucun texte de la base), les autres versions.
 */
import type { FileId } from '@vigilia/content-schema';
import { findLastAppliedDecision } from '../../explanation/explanation-step.ts';
import { noteRuleOnce } from '../../explanation/note-rule-once.ts';
import { applyDecision } from '../../rubric-decisions/apply-decision.ts';
import type { HourAbsence, HourContext } from '../office-types.ts';
import { createScriptItem, type HourScriptItem } from '../hour-provider.ts';
import { readPrayerLines } from '../prayers/prayer-texts.ts';
import { hasOfficeSection, openOfficeFile, type OfficeFile } from '../../text/text-resolution.ts';
import { isCommonOfSaints, readCommuneText, readOfficeText, type OfficeText } from '../texts/office-texts.ts';
import {
  getCollectSide,
  insertOwnName,
  isMajorHour,
  markInitial,
  noteOrationRule,
  readOfficeWord,
  type OrationRuleId,
} from './oration-context.ts';

/** Oraison trouvée, l'office dont elle prend le nom du saint, et la règle qui dit d'où elle vient. */
type FoundCollect = {
  readonly text: OfficeText;
  readonly office: OfficeFile;
  readonly ruleId: OrationRuleId;
  /** Fichier que nomme la phrase de la règle. */
  readonly place: { readonly file: FileId };
};

/** Rang à partir duquel une férie de la semaine après la Pentecôte n'a plus l'oraison du dimanche (`or` l. 63). */
const SECOND_CLASS_RANK = 5;

/** Mémoire de l'autre apôtre, écrite dans l'oraison (« !Commemoratio Pauli Ap. »). */
const JOINED_COMMEMORATION = /^([\s\S]*?)!Commemoratio/iu;

/**
 * Dimanche dont l'office reprend l'oraison, ou `null` (l. 44-61). La règle le dit (« Oratio Dominica ») ; un jour dans
 * l'ancienne octave de l'Épiphanie, après le dimanche, aussi. Lu par `setupstring`, sans semaine du mois.
 */
function openSundayByRule({ rules, texts }: HourContext): OfficeFile | null {
  const { hasSundayCollect, isWithinEpiphanyOctave } = rules.office.oration;
  const { week } = texts.day;
  if (!hasSundayCollect && !(isWithinEpiphanyOctave && /Epi1/i.test(week))) return null;
  const name = /Epi1|Nat/i.test(week) ? 'Epi1-0a' : `${week}-0`;
  return { file: `Tempora/${name}`, overlay: null };
}

/**
 * Oraison de l'office, ou du dimanche que sa règle nomme (l. 63-77). Chez DO, l'existence d'une section se lit toujours
 * dans l'office, son texte dans le fichier choisi.
 */
function findOwnCollect(context: HourContext, chosen: OfficeFile): OfficeText | null {
  const { office, texts } = context;
  const { reader, winner } = texts;
  const read = (section: string) => readOfficeText(texts, chosen, section);
  if (office.hour === 'matins' && hasOfficeSection(reader, winner, 'Oratio Matutinum')) {
    return read('Oratio Matutinum');
  }
  const isWeekOfTrinity =
    office.dayOfWeek > 0 && office.rank < SECOND_CLASS_RANK && hasOfficeSection(reader, winner, 'OratioW');
  const found = read(isWeekOfTrinity ? 'OratioW' : 'Oratio');
  const sideSection = `Oratio ${getCollectSide(context)}`;
  if (found !== null && !hasOfficeSection(reader, winner, sideSection)) return found;
  return read(sideSection);
}

/** Première section lue. */
function readFirst(
  sections: readonly string[],
  read: (section: string) => OfficeText | null,
): OfficeText | null {
  for (const section of sections) {
    const found = read(section);
    if (found !== null) return found;
  }
  return null;
}

/**
 * Fichier où l'oraison se lit, pour la phrase de sa règle : celui de la semaine du mois aux Quatre-Temps de septembre
 * (`Tempora/093-3`), et non celui de l'office.
 */
const describePlace = ({ sources }: OfficeText) => ({ file: sources[0]!.file });

/** Oraison du jour, dans l'ordre de DO : l'office, le commun, les autres côtés de l'office, le dimanche. */
function findCollect(context: HourContext): FoundCollect | null {
  const { office, texts } = context;
  const sunday = openSundayByRule(context);
  const chosen = sunday ?? texts.winner;
  const side = getCollectSide(context);

  const own = findOwnCollect(context, chosen);
  if (own !== null) {
    const ruleId = sunday === null ? 'oration.own-collect' : 'oration.sunday-collect';
    return { text: own, office: chosen, ruleId, place: describePlace(own) };
  }

  const common = readFirst([`Oratio ${side}`, `Oratio ${4 - side}`, 'Oratio'], (section) =>
    readCommuneText(texts, section),
  );
  if (common !== null) {
    const { file } = texts.commune!;
    const ruleId = isCommonOfSaints(file) ? 'oration.common-collect' : 'oration.cited-office-collect';
    return { text: common, office: chosen, ruleId, place: { file } };
  }

  const otherSides = side === 2 ? ['Oratio 3', 'Oratio 1'] : ['Oratio 2', `Oratio ${4 - side}`];
  const other = readFirst(otherSides, (section) => readOfficeText(texts, chosen, section));
  if (other !== null) {
    return { text: other, office: chosen, ruleId: 'oration.own-collect', place: describePlace(other) };
  }

  if (!office.file.startsWith('Tempora/')) return null;
  const preceding = openOfficeFile(texts.reader, `Tempora/${texts.day.week}-0`);
  const found = readFirst(['Oratio', 'Oratio 2'], (section) => readOfficeText(texts, preceding, section));
  if (found === null) return null;
  return { text: found, office: preceding, ruleId: 'oration.sunday-collect', place: describePlace(found) };
}

/** Formulaire de Noël du Petit Office : une oraison aux premières Vêpres, une autre à Laudes, aucune aux secondes. */
const LITTLE_OFFICE_AT_CHRISTMAS: FileId = 'Commune/C12N';

/**
 * Oraison de l'heure. Aux Vêpres du Petit Office de Noël, question `littleOfficeChristmasVespersPrayer` : DO suit le côté des
 * Vêpres de l'office du jour ; aux secondes, il trouve celle du commun.
 */
function chooseCollect(context: HourContext): FoundCollect | null {
  const { office, texts } = context;
  if (office.hour !== 'vespers' || office.file !== LITTLE_OFFICE_AT_CHRISTMAS) return findCollect(context);
  const { decisions } = texts.reader;
  const found = applyDecision<'littleOfficeChristmasVespersPrayer', FoundCollect | null>(
    'littleOfficeChristmasVespersPrayer',
    { do: () => findCollect(context) },
    decisions,
    (collect) => (collect === null ? 'oraison absente' : `oraison de ${collect.place.file}`),
  );
  const decision = findLastAppliedDecision(decisions.recorder, 'littleOfficeChristmasVespersPrayer');
  noteRuleOnce(decisions.recorder, 'littleoffice.christmas-vespers-prayer', {}, decision);
  return found;
}

/**
 * Autre apôtre écrit dans l'oraison (S. Pierre et S. Paul) : ôté hors des grandes heures (l. 142-153) ; à Laudes et à
 * Vêpres, la première conclusion est ôtée, celle de l'autre apôtre reste (l. 220-227 ; CR n. 110a).
 */
function settleJoinedApostle(context: HourContext, text: string): string {
  const { texts, rules } = context;
  const before = JOINED_COMMEMORATION.exec(text)?.[1];
  if (before !== undefined && !isMajorHour(context)) {
    noteOrationRule(texts, 'oration.joined-apostle-at-major-hours');
    return before.replace(/\s*_\s*/u, '');
  }
  if (!isMajorHour(context) || !rules.office.oration.hasSingleConclusion) return text;
  noteOrationRule(texts, 'oration.joined-apostle');
  return text.replace(/\$(?:Per|Qui) .*?\n/u, '');
}

/**
 * Texte de l'oraison, conclusion comprise, ou son absence. DO écrit alors « Oratio missing » (l. 154).
 * @param context Contexte de l'heure.
 */
export function readDayCollect(context: HourContext): OfficeText | HourAbsence {
  const { office, texts } = context;
  const found = chooseCollect(context);
  if (found === null) return { kind: 'absence', file: office.file, section: 'Oratio' };
  noteOrationRule(texts, found.ruleId, found.place);
  const { text, sources } = insertOwnName(texts, found.text, found.office);
  return { text: markInitial(settleJoinedApostle(context, text)), sources };
}

/**
 * Lignes qui précèdent l'oraison (l. 158-218 ; CR n. 247) : le salut, puis « Orémus ». Après les prières, qui ont déjà
 * dit « Dómine, exáudi », DO écrit à la place l'avis de sa cinquième ligne ; un prêtre salue toujours. Rien quand la
 * [Rule] écrit l'oraison avec ce qui l'entoure (« Limit … Oratio » : triduum, défunts).
 * @param context Contexte de l'heure.
 * @param hasPreces Prières dites juste avant.
 */
export function buildCollectOpening(context: HourContext, hasPreces: boolean): readonly HourScriptItem[] {
  const { texts, reader, isPriest, rules } = context;
  if (rules.office.oration.isLimited) {
    noteOrationRule(texts, 'oration.written-with-its-prayers');
    return [];
  }
  const { found, file } = readOfficeWord(texts, 'Oremus');
  const invitation = createScriptItem(
    found === null ? null : { ...found, text: `v. ${found.text}` },
    file,
    'Oremus',
  );
  if (isPriest || !hasPreces) {
    return [{ kind: 'script', text: '&Dominus_vobiscum', sources: [] }, invitation];
  }
  noteOrationRule(texts, 'oration.greeting-already-said');
  const notice = readPrayerLines(reader, 'Dominus', 5, 5);
  if (notice.kind === 'absence') return [notice, invitation];
  return [{ kind: 'script', text: notice.text, sources: notice.sources }, invitation];
}
