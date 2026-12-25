// Renvois d'une mémoire écrite dans un office, d'après horas/specials/orationes.pl de Divinum Officium
// (`getrefs` l. 954-1146) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Développe les renvois que `setupstring` laisse dans une section `[Commemoratio…]` de l'office (phase 5, lot L4 ;
 * `docs/modele-de-donnees.md`, « Renvoi résolu à l'affichage »). Ils se lisent selon le côté de l'heure :
 *
 * - `@Fichier:Oratio` : l'antienne et le verset du côté demandé (de l'office cité, de son commun, du commun de ce
 *   commun, puis du psautier pour un office du temps), `$Oremus`, et l'oraison ;
 * - `@Fichier:Octava`, `@Fichier:Commemoratio` : la section de ce nom, seule ou suivie du côté, sauf si cette
 *   octave est déjà dite à cette heure (`alreadySaidOctaves`) ;
 * - toute autre section : son texte.
 *
 * Une section arrête la recherche dès qu'elle existe ce jour-là, même vidée par ses conditions : son texte est alors
 * vide (DO garde une ligne blanche, vraie en Perl). L'antienne et le verset font exception (`chompd`) : vidés dans
 * l'office cité, ils se prennent au commun ; vidés dans le commun, au psautier pour un office du temps. Un [Name] vidé
 * vaut un [Name] absent.
 *
 * Au temps pascal, `C2` et `C3` deviennent `C2p` et `C3p`. Comme dans DO, tout ce qui suit « : » après la section,
 * lignes suivantes comprises, est lu comme des substitutions, donc perdu si ce n'en est pas une.
 *
 * Non portés : le fichier `Feria` (aucun renvoi dans le calendrier général, et DO y lit un fichier qui n'existe pas,
 * `Psalterium/Major Special`), les oraisons des papes commémorés (`CPapa`, office monastique seulement) et la
 * notation musicale. Une cible absente rend la marque `⟦manquant …⟧`, jamais « missing ». Les séparateurs « _ » sont
 * seuls sur leur ligne : DO colle celui qui suit un verset fini par « allelúja. ».
 */
import type { FileId } from '@vigilia/content-schema';
import { applyInclusionSubstitutions } from '../../text/perl-substitution.ts';
import { describeMissingTarget } from '../../text/kept-references.ts';
import type { HourTextSource, OfficeSide } from '../office-types.ts';
import { completeAntiphon, completeVersicle } from './alleluia-endings.ts';
import { findPsalterAntiphonOrVersicle, type AntiphonOrVersicle } from './antiphon-and-versicle.ts';
import { insertOfficeName } from './office-name.ts';
import { readFileText, type OfficeText, type OfficeTexts } from './office-texts.ts';

/** Premier renvoi d'un texte (l. 966-974) : avant, fichier, section, substitutions, après. */
const INSERTED_REFERENCE = /^(.*?)@([a-z0-9/-]+?):([a-z0-9 ]*)(?::(.*))?(.*)$/isu;

/** Nombre de renvois développés dans un texte : au-delà, un renvoi en rend un autre sans fin. */
const MAX_REFERENCES = 20;

/** Texte développé. */
export type InsertedReferencesResult = OfficeText & {
  /** Octaves dites à cette heure, celles d'avant comprises (`$octavam`). */
  readonly saidOctaves: string;
};

/** Un renvoi lu dans un texte. */
type InsertedReference = {
  readonly before: string;
  readonly file: FileId;
  readonly section: string;
  readonly substitutions: string;
  readonly after: string;
};

/** Texte d'un renvoi et ce qu'il laisse dire ensuite. */
type Expansion = InsertedReferencesResult;

function parseInsertedReference(text: string, isPaschaltide: boolean): InsertedReference | null {
  const match = INSERTED_REFERENCE.exec(text);
  if (match === null) return null;
  const file = isPaschaltide ? match[2]!.replace(/(C[23])/g, '$1p') : match[2]!;
  const section = match[3]!.trimEnd();
  // La fin de la ligne du renvoi ne laisse pas de ligne vide derrière lui.
  const after = (match[5] ?? '').replace(/^\n/u, '');
  return { before: match[1]!, file, section, substitutions: match[4] ?? '', after };
}

/** Texte sans ses lignes blanches de fin. */
function trimLines(text: string): string {
  return text.replace(/\s+$/u, '');
}

/** Substitutions du renvoi appliquées à un texte. */
function substitute(text: string, reference: InsertedReference): string {
  return applyInclusionSubstitutions(text, reference.substitutions).text;
}

/** Première section présente d'un fichier, même vidée par ses conditions, ou `null`. */
function readFirstSection(texts: OfficeTexts, file: FileId, sections: readonly string[]): OfficeText | null {
  for (const section of sections) {
    const found = readFileText(texts, file, section);
    if (found !== null) return found;
  }
  return null;
}

/** Section du premier fichier qui l'a, même vidée par ses conditions, ou `null`. */
function readFirstFile(texts: OfficeTexts, files: readonly FileId[], section: string): OfficeText | null {
  for (const file of files) {
    const found = readFileText(texts, file, section);
    if (found !== null) return found;
  }
  return null;
}

/** Texte, ou `null` si ses conditions l'ont vidé : la recherche continue (`chompd`). */
function skipEmptied(found: OfficeText | null): OfficeText | null {
  return found === null || found.text === '' ? null : found;
}

/** Marque d'une section absente, à la place de son texte. */
function describeAbsence(file: FileId, section: string): OfficeText {
  return { text: describeMissingTarget({ file, section }), sources: [] };
}

/** `[Octava]` ou `[Commemoratio]` de l'office cité (l. 997-1023). */
function expandCommemoration(
  texts: OfficeTexts,
  reference: InsertedReference,
  side: OfficeSide,
  saidOctaves: string,
): Expansion {
  const { before, after, file, section } = reference;
  const name = /commemoratio|Octava/i.exec(section)![0];
  const found =
    readFirstSection(texts, file, [name, `${name} ${side}`, `${name} ${side === 2 ? 1 : 2}`]) ??
    describeAbsence(file, `${section} ${side}`);
  const octave = /!.*?(?:octava|commemoratio)(.*?)\n/i.exec(found.text)?.[1];
  if (octave && saidOctaves.includes(octave)) {
    return { text: `${before}${after}`, sources: [], saidOctaves };
  }
  const text = `${before}${trimLines(substitute(found.text, reference))}\n_\n${after}`;
  return { text, sources: found.sources, saidOctaves: saidOctaves + (octave ?? '') };
}

/** Communs de l'office cité, sur deux degrés (l. 1028-1053), forme pascale comprise. */
function listCommons(texts: OfficeTexts, file: FileId): readonly FileId[] {
  const commons: FileId[] = [];
  let current = file;
  for (let step = 0; step < 2; step++) {
    const rank = readFileText(texts, current, 'Rank')?.text ?? '';
    const name = /;;(?:ex|vide)\s+(.*)\s*$/i.exec(trimLines(rank))?.[1];
    if (name === undefined) break;
    const isPaschal = /^C[1-3]a?$/.test(name) && /Pasc/i.test(texts.day.week);
    current = `${/^C/.test(name) ? 'Commune/' : ''}${name}${isPaschal ? 'p' : ''}`;
    commons.push(current);
  }
  return commons;
}

/**
 * Antienne ou verset d'une mémoire (l. 1055-1072). Une section vidée de l'office cité laisse lire ses communs ; vidée
 * dans le premier commun qui l'a, elle cache le commun suivant (`||=`, l. 1046-1049), et le psautier suit.
 */
function readMemorialItem(
  texts: OfficeTexts,
  files: readonly FileId[],
  item: AntiphonOrVersicle,
  side: OfficeSide,
): OfficeText {
  const file = files[0]!;
  const section = `${item} ${side}`;
  const found =
    skipEmptied(readFileText(texts, file, section)) ??
    skipEmptied(readFirstFile(texts, files.slice(1), section)) ??
    (/tempora/i.test(file) ? findPsalterAntiphonOrVersicle(texts, item, side) : null);
  if (found === null) return describeAbsence(file, section);
  return item === 'Ant' ? completeAntiphon(texts, found) : completeVersicle(texts, found);
}

/** Oraison d'une mémoire, `$Oremus` en tête et le nom du saint mis (l. 1073-1085 et 1110-1112). */
function readMemorialCollect(texts: OfficeTexts, files: readonly FileId[], section: string): OfficeText {
  const name = section.replace(/\sgregem.*/isu, '');
  const file = files[0]!;
  const found = readFirstFile(texts, files, name) ?? describeAbsence(file, section);
  const text = /\$Oremus/i.test(found.text) ? found.text : `$Oremus\n${found.text}`;
  const collect: OfficeText = { text, sources: found.sources };
  const saint = skipEmptied(readFileText(texts, file, 'Name'));
  return saint === null ? collect : insertOfficeName(texts, collect, saint);
}

/** Titre d'une mémoire : ce qui est écrit avant le renvoi, sinon le titre de l'office cité ([Officium]). */
function readMemorialTitle(texts: OfficeTexts, { before, file }: InsertedReference): OfficeText {
  if (before !== '') return { text: trimLines(before), sources: [] };
  const office = readFileText(texts, file, 'Officium');
  return { text: trimLines(`!Commemoratio ${office?.text ?? ''}`), sources: office?.sources ?? [] };
}

/** Mémoire entière d'un office cité : antienne, verset, oraison (l. 1026-1134). */
function expandCollect(texts: OfficeTexts, reference: InsertedReference, side: OfficeSide): OfficeText {
  const { file, section } = reference;
  const files = [file, ...listCommons(texts, file)];
  const antiphon = readMemorialItem(texts, files, 'Ant', side);
  const versicle = readMemorialItem(texts, files, 'Versum', side);
  const collect = /proper/.test(section)
    ? { text: '', sources: [] }
    : readMemorialCollect(texts, files, section);
  const title = readMemorialTitle(texts, reference);
  const [said, response, prayer] = [antiphon, versicle, collect].map(({ text }) =>
    trimLines(substitute(text, reference)),
  );
  const lines = [
    title.text,
    `Ant. ${said!.replace(/\s*\*\s*/u, ' ')}`,
    '_',
    response!,
    '_',
    prayer!,
    '_',
    reference.after,
  ];
  const sources: HourTextSource[] = [title, antiphon, versicle, collect].flatMap((part) => part.sources);
  return { text: lines.join('\n'), sources };
}

/** Toute autre section : son texte, séparé de ce qui l'entoure (l. 1136-1142). */
function expandSection(texts: OfficeTexts, reference: InsertedReference): OfficeText {
  const { file, section } = reference;
  const found = readFileText(texts, file, section) ?? describeAbsence(file, section);
  const before = /\S/.test(reference.before) ? `${trimLines(reference.before)}\n_\n` : reference.before;
  const after = /\S/.test(reference.after) ? `_\n${reference.after}` : '';
  return {
    text: `${before}${trimLines(substitute(found.text, reference))}\n${after}`,
    sources: found.sources,
  };
}

function expandReference(
  texts: OfficeTexts,
  reference: InsertedReference,
  side: OfficeSide,
  saidOctaves: string,
): Expansion {
  if (/commemoratio|Octava/i.test(reference.section)) {
    return expandCommemoration(texts, reference, side, saidOctaves);
  }
  const isCollect = /oratio/i.test(reference.section);
  const expanded = isCollect ? expandCollect(texts, reference, side) : expandSection(texts, reference);
  return { ...expanded, saidOctaves };
}

/**
 * Développe les renvois d'une mémoire écrite dans un office (`getrefs`).
 * @param texts Textes de l'heure.
 * @param inserted Section `[Commemoratio…]` lue par `readOfficeText`.
 * @param side Côté : `2` à Laudes, `1` ou `3` à Vêpres.
 * @param alreadySaidOctaves Octaves déjà dites à cette heure (`saidOctaves` du texte d'avant).
 */
export function expandInsertedReferences(
  texts: OfficeTexts,
  inserted: OfficeText,
  side: OfficeSide,
  alreadySaidOctaves = '',
): InsertedReferencesResult {
  const isPaschaltide = /Pasc/i.test(texts.day.week);
  let result: Expansion = { ...inserted, saidOctaves: alreadySaidOctaves };
  for (let count = 0; count < MAX_REFERENCES; count++) {
    const reference = parseInsertedReference(result.text, isPaschaltide);
    if (reference === null) break;
    const expanded = expandReference(texts, reference, side, result.saidOctaves);
    result = { ...expanded, sources: [...result.sources, ...expanded.sources] };
  }
  return { ...result, text: result.text.replace(/_\n_/gu, '_') };
}
