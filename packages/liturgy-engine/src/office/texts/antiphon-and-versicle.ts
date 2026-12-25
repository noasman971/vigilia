// Antienne et verset d'une grande heure, d'après horas/specials.pl de Divinum Officium (`getantvers`
// l. 582-627, `getfrompsalterium` l. 646-660) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis
// complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Antienne (`Ant`) et verset (`Versum`) du *Benedictus*, du *Magnificat* et des mémoires (phase 5, lot L4 ;
 * `docs/office.md`, section 6.1), dans l'ordre :
 *
 * 1. le propre, puis le commun (« vide » compris), du côté demandé (`[Ant 1]`, `[Versum 2]`) ;
 * 2. si le côté dépasse 1, les mêmes de l'autre côté (`4 - côté` : de 2 à 2, de 3 à 1) ;
 * 3. le psautier (`Psalterium/Special/Major Special`), sous le nom du temps, du côté demandé, puis 1, 3, 2.
 *
 * Au temps pascal, l'alléluia est ajouté à la fin. Rien trouvé : une absence, jamais le « missing » de DO. Une section
 * que ses conditions vident arrête la recherche, comme dans DO (`findProperText`) : son texte est vide.
 *
 * `getseant` n'est **pas** porté (l. 602-609 et 631-642) : à Vêpres, sous `Tempora/Quadp1` et `Quadp2`, il dit
 * avant le psautier l'antienne `[Ant 3]` d'une autre férie, omise auparavant, que nomme la table `Stransfer`
 * (`seantMM-JJ`). La table de 1960 n'a de ligne, de 1960 à 2300, qu'en 1998, 2004, 2009 et 2011, puis à partir de 2088,
 * et une antienne empêchée est omise, jamais reportée (CR n. 192, à vérifier ; ADR 0010, sections 2 et 10, point 16).
 */
import type { HourAbsence, OfficeSide } from '../office-types.ts';
import { completeAntiphon, completeVersicle } from './alleluia-endings.ts';
import { readFileText, type OfficeText, type OfficeTexts } from './office-texts.ts';
import { findProperText, type ProperPlace } from './proper-text.ts';
import { selectSeasonName } from './season-name.ts';

/** Antienne ou verset, au nom de DO. */
export type AntiphonOrVersicle = 'Ant' | 'Versum';

/** Antienne ou verset trouvé ; `place` : dans l'office ou son commun, ou `null`, au psautier. */
export type FoundAntiphonOrVersicle = OfficeText & { readonly place: ProperPlace | null };

/** Tableau du psautier des grandes heures. */
export const MAJOR_SPECIAL_FILE = 'Psalterium/Special/Major Special';

/** Ordre des côtés essayés dans le psautier, après le côté demandé (l. 655-658). */
const PSALTER_SIDES: readonly OfficeSide[] = [1, 3, 2];

/** Section du psautier pour un côté (`[Feria Ant 2]`). */
function describePsalterSection(texts: OfficeTexts, item: AntiphonOrVersicle, side: OfficeSide): string {
  return `${selectSeasonName('antiphon-or-versicle', texts.day)} ${item} ${side}`;
}

/**
 * Antienne ou verset du psautier, sous le nom du temps (`getfrompsalterium`), ou `null`.
 * @param texts Textes de l'heure.
 * @param item Antienne ou verset.
 * @param side Côté demandé.
 */
export function findPsalterAntiphonOrVersicle(
  texts: OfficeTexts,
  item: AntiphonOrVersicle,
  side: OfficeSide,
): OfficeText | null {
  for (const candidate of [side, ...PSALTER_SIDES]) {
    const found = readFileText(texts, MAJOR_SPECIAL_FILE, describePsalterSection(texts, item, candidate));
    if (found !== null) return found;
  }
  return null;
}

/**
 * Antienne ou verset d'une grande heure (`getantvers`).
 * @param texts Textes de l'heure.
 * @param item Antienne ou verset.
 * @param side Côté demandé : `1` et `3` à Vêpres, `2` à Laudes.
 */
export function findAntiphonOrVersicle(
  texts: OfficeTexts,
  item: AntiphonOrVersicle,
  side: OfficeSide,
): FoundAntiphonOrVersicle | HourAbsence {
  const findSide = (candidate: number) =>
    findProperText(texts, `${item} ${candidate}`, { followsVide: true });
  const own = findSide(side) ?? (side > 1 ? findSide(4 - side) : null);
  const found = own ?? findPsalterAntiphonOrVersicle(texts, item, side);
  if (found === null) {
    const section = describePsalterSection(texts, item, side);
    return { kind: 'absence', file: MAJOR_SPECIAL_FILE, section };
  }
  const { text, sources } = found;
  const complete = item === 'Ant' ? completeAntiphon : completeVersicle;
  const place = own === null ? null : { origin: own.origin, file: own.file };
  return { ...complete(texts, { text, sources }), place };
}
