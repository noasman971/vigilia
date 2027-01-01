// Oraisons de la messe, d'après missa/propers.pl de Divinum Officium (`oratio` l. 161-375 ;
// `commemoratio` l. 461-509 ; `getcommemoratio` l. 511-565 ; `delconclusio` l. 765-791) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Collecte, secrète et postcommunion (lot P13 ; ADR 0008, section 6.4 ; `docs/messe.md`, « Composition
 * des propres », règles 5 à 7) :
 *
 * 1. oraison du jour (`oratio`, l. 172-216) : `<type>W` en semaine s'il existe, sinon `<type>` du
 *    formulaire (du dimanche si la règle dit `Oratio Dominica` et que le formulaire n'en a pas), puis
 *    du commun ; « N. » (`replaceNdot`) ; commun des souverains pontifes (`papal_prayer`) ; dimanche
 *    de la semaine pour un formulaire du temporal ;
 * 2. Triduum (1960) : `&psalm(n) _` devient « _ » ; *sub unica* (règle, mémoire retenue, dimanche des
 *    Missions) : la conclusion de l'oraison du jour est ôtée (forme de 1960 de DO) ;
 * 3. invitation : `$Oremus` (sauf la secrète), `Flectamus` aux Quatre-Temps (collecte, hors du temps
 *    pascal) ; Propagation de la foi jointe sous l'option `sub-unica` de `missionSundayCollect` ;
 *    oraison du couronnement (conclusions ôtées, `$Papa`, `Commune/Coronatio`) ;
 * 4. sauf règle `omit … commemoratio` : oraison de la vigile (règle `Vigilia`), leçons des Quatre-Temps
 *    (collecte), puis chaque mémoire de cette oraison (collecte : liste du plan, lot P11 ; secrète et
 *    postcommunion : leur liste, `mass/oration-commemorations.ts`), passée par `delconclusio` : « _ » et
 *    `$Oremus` avant la première (sauf à la secrète), conclusions ôtées, la dernière remise à la fin ; au
 *    plus deux oraisons au jour de IIe classe et plus, trois sinon (compte de DO). Une mémoire sans texte
 *    est passée, ou marquée `⟦manquant …⟧` sous l'option `same-as-collect`.
 *
 * `$solemn` (`omit` du Triduum) n'est pas lu : l'oracle le remet à 0 hors des crochets de l'Ordo.
 */
import { readOfficeString } from '../calendar/office-string.ts';
import type { Commemoration } from '../commemorations/commemoration.ts';
import type { MassOration } from '../commemorations/commemoration-sources.ts';
import { describeMissingTarget } from '../text/kept-references.ts';
import {
  composePapalPrayer,
  readPapalRule,
  replaceNameDot,
  replacePopeName,
  selectNameLine,
} from '../text/oration-names.ts';
import {
  hasOfficeSection,
  openOfficeFile,
  readOfficeSection,
  readSection,
  type OfficeFile,
} from '../text/text-resolution.ts';
import { composeEmberLessons } from './ember-lessons.ts';
import { OREMUS_PRAYER, isPaschalWeek, readPrayer, type MassTexts } from './mass-texts.ts';
import { appendSectionBlankLine } from './proper-items.ts';

/** Oraison de la messe. */
export type OrationType = MassOration;

/** État de `delconclusio` : compte des oraisons, invitation à placer, dernière conclusion. */
type ConclusionState = { count: number; oremusFlag: string; addConclusio: string };

/** Section d'un fichier ouvert, ou `null`. */
function readFrom(texts: MassTexts, office: OfficeFile | null, section: string): string | null {
  return office === null ? null : readOfficeSection(texts.reader, office, section);
}

/** Vrai si le fichier ouvert a la section ce jour-là. */
function hasFrom(texts: MassTexts, office: OfficeFile | null, section: string): boolean {
  return office !== null && hasOfficeSection(texts.reader, office, section);
}

/** [Rule] du fichier. Elle dit quel texte prendre et n'est pas dite : rien n'est noté aux sources. */
function readRuleFrom({ reader }: MassTexts, office: OfficeFile | null): string {
  if (office === null) return '';
  return readOfficeSection({ ...reader, sources: [] }, office, 'Rule') ?? '';
}

/** `%w` de `oratio` : formulaire, ou dimanche de la semaine (`Oratio Dominica`, l. 172-176). */
function selectOrationOffice(texts: MassTexts, type: OrationType): OfficeFile | null {
  if (!/Oratio Dominica/i.test(texts.rule) || hasFrom(texts, texts.winner, type)) return texts.winner;
  let name = `${texts.week}-0`;
  if (/(Epi1|Nat)/i.test(name)) name = 'Epi1-0a';
  return openOfficeFile(texts.reader, `Tempora/${name}`);
}

/** « N. » d'une oraison, si le fichier a un [Name] (`oratio` l. 188-193, `getcommemoratio` l. 535-540). */
function applyName(texts: MassTexts, office: OfficeFile | null, text: string, type: string): string {
  if (!/N\./u.test(text) || !hasFrom(texts, office, 'Name')) return text;
  return replaceNameDot(texts, text, selectNameLine(readFrom(texts, office, 'Name') ?? '', type));
}

/** Oraison du commun des souverains pontifes si la règle du fichier le dit, sinon le texte. */
function applyPapalRule(texts: MassTexts, rule: string, text: string, type: string): string {
  const papal = readPapalRule(rule);
  return papal === null ? text : composePapalPrayer(texts, papal, type);
}

/** Oraison du jour (l. 177-216), avant le Triduum et *sub unica*. */
function readDayOration(texts: MassTexts, office: OfficeFile | null, type: OrationType): string {
  const weekday = texts.dayOfWeek > 0 && hasFrom(texts, office, `${type}W`);
  let text = readFrom(texts, office, weekday ? `${type}W` : type) ?? '';
  if (text === '' && texts.commune !== null) text = readFrom(texts, texts.commune, type) ?? '';
  text = applyName(texts, office, text, type);
  text = applyPapalRule(texts, readRuleFrom(texts, office), text, type);
  if (text === '' && /tempora/i.test(texts.winnerFile ?? '')) {
    const sunday = openOfficeFile(texts.reader, `Tempora/${texts.week}-0`);
    text = readFrom(texts, sunday, type) ?? '';
  }
  return text === '' ? `${describeMissingTarget({ file: texts.winnerFile ?? '', section: type })}\n` : text;
}

/** Vrai si *sub unica* ôte la conclusion de l'oraison du jour (l. 218-222). */
function isSubUnica(texts: MassTexts): boolean {
  const retainedRule = readRuleFrom(texts, texts.retained);
  return (
    /Sub unica conclusione in commemoratione/i.test(retainedRule) ||
    /Sub unica concl(usione)?\s*$/im.test(texts.rule) ||
    texts.missionSundayCollect !== null
  );
}

/** Appel d'un psaume, devant « _ ». Son motif, sans ce qui l'entoure : le chercher ne relit le texte qu'une fois. */
const PSALM_CALL = /&psalm\([0-9]+\)\s*_\s*/iu;

/** Triduum (1960, l. 213-216) et *sub unica* (1960, l. 236-238). */
function finishDayOration(texts: MassTexts, text: string): string {
  let result = text.replace(PSALM_CALL, '_\n');
  if (isSubUnica(texts)) result = result.replace(/\$(Per|Qui) .*?\n/iu, '');
  return result;
}

/** Invitation (l. 240-245) : `$Oremus` sauf à la secrète, `Flectamus` aux Quatre-Temps. */
function composeInvitation(texts: MassTexts, type: OrationType): string {
  let text = type === 'Secreta' ? '' : OREMUS_PRAYER;
  const isEmber = type === 'Oratio' && /LectioL/.test(texts.rule) && !isPaschalWeek(texts);
  if (isEmber) text += readPrayer(texts, 'Flectamus');
  return text;
}

/** Texte inclus `[Commemoratio <type>]` refusé en 1960 (`commemoratio`, l. 492-502). */
function isEmbeddedRefused(texts: MassTexts, file: string, text: string): boolean {
  if (/!.*?(Octav|Dominica)/i.test(text) && !/Octav.*?Nativ/i.test(text)) return true;
  const isVigil = /!.*?Vigil/i.test(text);
  if (isVigil && /no Vigil1960/i.test(texts.rule)) return true;
  return isVigil && /Sancti/i.test(file) && !/(08-14|06-23|06-28|08-09)/.test(file);
}

/** Mémoire incluse dans un office (`commemoratio`, codes 10 et 22) : texte, ou chaîne vide. */
function composeEmbedded(texts: MassTexts, file: string, type: OrationType): string {
  const text = readFrom(texts, openOfficeFile(texts.reader, file), `Commemoratio ${type}`) ?? '';
  if (text === '' || isEmbeddedRefused(texts, file, text)) return '';
  return text.replace(/ N\. /gu, ' <<N.>> ');
}

/** Commun d'une mémoire (`getcommemoratio`, l. 523-529), ou `null`. */
function openCommemorationCommune(texts: MassTexts, field: string | null): OfficeFile | null {
  const match = /(ex|vide)\s+(.*)\s*$/i.exec(field ?? '');
  if (match === null) return null;
  let file = match[2]!;
  if (/^C[0-9]+$/.test(file) && isPaschalWeek(texts)) file += 'p';
  if (/(?:[a-z\s]*\/)?C[0-9]+/.test(file)) file = `Commune/${file}`;
  return { file, overlay: null };
}

/** Oraison du dimanche d'une férie à `Oratio Dominica` (`getcommemoratio`, l. 542-552). */
function readCommemoratedSundayOration(texts: MassTexts, file: string, type: OrationType): string {
  const sundayFile = file.replace(/-[0-9]/u, '-0').replace(/Epi1-0/u, 'Epi1-0a');
  const sunday = openOfficeFile(texts.reader, sundayFile);
  const section = hasFrom(texts, sunday, `${type}W`) ? `${type}W` : type;
  return readFrom(texts, sunday, section) ?? '';
}

/** Oraison d'un office commémoré (`getcommemoratio`, l. 511-565) : texte, ou chaîne vide. */
function composeCommemoratedOffice(texts: MassTexts, file: string, type: OrationType): string {
  if (/no commemoratio/i.test(texts.rule)) return '';
  const headers = readOfficeString(file, texts.headers);
  const rank = headers?.rank ?? null;
  if (rank !== null && /Feria/.test(rank.oldRank) && rank.rank < 2) return '';
  const office = openOfficeFile(texts.reader, file);
  const commune = openCommemorationCommune(texts, rank?.commune ?? null);
  let text = readFrom(texts, office, type) ?? readFrom(texts, commune, type) ?? '';
  text = applyName(texts, office, text, type);
  const rule = headers?.rule.text ?? '';
  if (text === '' && /Oratio Dominica/i.test(rule)) text = readCommemoratedSundayOration(texts, file, type);
  text = applyPapalRule(texts, rule, text, type);
  if (text === '') return '';
  return `!Commemoratio ${rank?.title ?? ''}\nv. ${text.replace(/^v\. /u, '')}\n`;
}

/**
 * Texte d'une mémoire du plan pour une oraison : office commémoré (code 2), sinon texte inclus
 * (codes 10 et 22, grandes litanies) ; chaîne vide si DO n'en compose pas pour ce type.
 * @param texts Composition.
 * @param item Mémoire du plan.
 * @param type Oraison.
 */
export function composeCommemorationText(texts: MassTexts, item: Commemoration, type: OrationType): string {
  if (item.origin === 'embedded' || item.origin === 'greater-litanies')
    return composeEmbedded(texts, item.file, type);
  return composeCommemoratedOffice(texts, item.file, type);
}

/** Lignes de Perl (`split("\n")`) : champs vides de fin ôtés. */
function splitLikePerl(text: string): string[] {
  const lines = text.split('\n');
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/**
 * Marque d'une mémoire sans texte pour cette oraison (option `same-as-collect` de
 * `secretPostcommunionCommemorations`) : section de l'office commémoré, ou texte inclus.
 */
function describeMissingCommemoration(item: Commemoration, type: OrationType): string {
  const section = item.origin === 'commemorated-office' ? type : `Commemoratio ${type}`;
  return `${describeMissingTarget({ file: item.file, section })}\n`;
}

/** `delconclusio` (l. 765-791) : compte, invitation, conclusions ôtées et la dernière gardée. */
function removeConclusion(texts: MassTexts, state: ConclusionState, text: string): string {
  state.count += 1;
  if (texts.dayRank >= 5 && state.count > 2) return '';
  if (state.count > 3) return '';
  if (/\n_\s*\n!/su.test(text) && !/\$Oremus/u.test(text)) state.count += 1;
  let output = state.oremusFlag;
  state.oremusFlag = '';
  for (const line of splitLikePerl(text)) {
    if (/\$Oremus/u.test(line)) state.count += 1;
    else if (/^\$/u.test(line)) state.addConclusio = `${line}\n`;
    else output += `${line}\n`;
  }
  return output;
}

/** Oraison du couronnement (l. 249-255) : conclusions ôtées, `$Papa`, oraison de `Commune/Coronatio`. */
function appendCoronation(texts: MassTexts, text: string, type: OrationType): string {
  if (texts.coronation === null) return text;
  const prayer = readSection(texts.reader, 'Commune/Coronatio', type);
  const filled = replacePopeName(
    prayer === null ? '' : appendSectionBlankLine(prayer),
    texts.coronation.popeName?.accusative ?? null,
  );
  return `${text.replace(/\$(Per|Qui) .*\n/gu, '')}_\n$Papa\n${filled}`;
}

/**
 * Propagation de la foi jointe à l'oraison du jour : forme `sub-unica` retenue par le plan (option de
 * `missionSundayCollect`, sans oraison du couronnement ce jour-là).
 */
function joinPropagation(texts: MassTexts, type: OrationType): string {
  if (texts.missionSundayCollect !== 'sub-unica') return '';
  const text = composeEmbedded(texts, 'Tempora/10-DUP', type);
  return text === '' ? '' : appendSectionBlankLine(text);
}

/** Oraison de la vigile (l. 266-270, 1960 : règle `Vigilia`), avec l'invitation. */
function composeVigil(
  texts: MassTexts,
  office: OfficeFile | null,
  type: OrationType,
  state: ConclusionState,
) {
  if (!/Vigilia/i.test(texts.rule) || !hasFrom(texts, office, `${type} Vigilia`)) return '';
  const text = `${state.oremusFlag}${appendSectionBlankLine(readFrom(texts, office, `${type} Vigilia`) ?? '')}\n`;
  state.oremusFlag = '';
  return text;
}

/**
 * Oraison composée (collecte, secrète ou postcommunion), avec ses mémoires.
 * @param texts Composition.
 * @param type Oraison.
 */
export function composeOration(texts: MassTexts, type: OrationType): string {
  const office = selectOrationOffice(texts, type);
  const day = finishDayOration(texts, readDayOration(texts, office, type));
  let text = `${composeInvitation(texts, type)}\n${appendSectionBlankLine(day)}\n${joinPropagation(texts, type)}`;
  text = appendCoronation(texts, text, type);
  if (/omit .*? commemoratio/i.test(texts.rule)) return text;
  const oremusFlag = type === 'Secreta' ? '' : `_\n${OREMUS_PRAYER}`;
  const state: ConclusionState = { count: 1, oremusFlag, addConclusio: '' };
  text += composeVigil(texts, office, type, state);
  if (type === 'Oratio') text += composeEmberLessons(texts);
  const { items, isMissingShown } = texts.commemorations[type];
  for (const item of items) {
    let commemoration = composeCommemorationText(texts, item, type);
    if (commemoration === '' && isMissingShown) commemoration = describeMissingCommemoration(item, type);
    if (commemoration !== '') text += removeConclusion(texts, state, commemoration);
  }
  return text + state.addConclusio;
}
