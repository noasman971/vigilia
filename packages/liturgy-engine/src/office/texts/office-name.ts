// Nom du saint dans un texte du commun, d'après horas/specials.pl de Divinum Officium (`replaceNdot`
// l. 788-825) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * « N. » remplacé par le nom du saint, dans l'office (phase 5, lot L4 ; `docs/office.md`, section 6.1). La messe a
 * sa forme (`src/text/oration-names.ts`, `replaceNameDot`) : elle choisit la ligne de [Name] d'après l'oraison ;
 * l'office, d'après le texte à remplir. [Name] peut donner plusieurs cas du même nom : `Ant=` (vocatif, « O
 * Doctor óptime »), `Invit=` (génitif, invitatoire), `Oratio=`. Aucune déclinaison : sans nom, « N. » reste.
 *
 * `Invit=` ne sert jamais en 1960 : DO ne la prend qu'à un texte qui commence par « L » et porte « N.. » (nom et point
 * final), et l'invitatoire des saintes femmes (`Commune/C7`, `C7a`) finit par « N. ». Le 21 août, seul jour qui a cette
 * ligne, l'invitatoire dit donc l'accusatif de l'oraison. Suivi comme DO ; question au propriétaire : ADR 0010, section 10,
 * point 35.
 *
 * La section [Name] entre aux sources du texte dès que son nom y est mis, comme à la messe.
 */
import { readOfficeText, type OfficeText, type OfficeTexts } from './office-texts.ts';

/** Ligne de [Name] qui convient au texte (l. 802-818). */
function selectNameLine(name: string, text: string): string {
  const lines = name.split('\n');
  const keep = (label: string) => lines.filter((line) => line.includes(label));
  if (/^[OÓ],?\s|O Doctor optime/u.test(text) && name.includes('Ant=')) return keep('Ant=')[0] ?? '';
  if (/^L..*N\.\./u.test(text) && name.includes('Invit=')) return keep('Invit=')[0] ?? '';
  return (name.includes('Oratio=') ? keep('Oratio=')[0] : lines[0]) ?? '';
}

/** Section [Name] d'un fichier ouvert, ou `null` si elle est absente ou vide. */
function readName(texts: OfficeTexts, office: OfficeTexts['winner'] | null): OfficeText | null {
  const name = readOfficeText(texts, office, 'Name');
  return name === null || name.text === '' ? null : name;
}

/**
 * Met le nom à la place de « N. » : celui donné, sinon le [Name] de l'office, sinon celui de l'office commémoré.
 * @param texts Textes de l'heure.
 * @param found Texte d'un commun, et ses sources.
 * @param given Section [Name] du fichier dont vient le texte, non vide, ou `null`.
 * @returns Le texte, et la source du nom après les siennes si le nom a servi.
 */
export function insertOfficeName(
  texts: OfficeTexts,
  found: OfficeText,
  given: OfficeText | null = null,
): OfficeText {
  if (!/N\./u.test(found.text)) return found;
  const name = given ?? readName(texts, texts.winner) ?? readName(texts, texts.retained);
  if (name === null) return found;
  const chosen = selectNameLine(name.text, found.text).replace(/^.*?=/u, '').replace(/\r/gu, '');
  if (chosen === '') return found;
  const text = found.text.replace(/N\. .*? N\./u, () => chosen).replace(/N\./gu, () => chosen);
  return { text, sources: [...found.sources, ...name.sources] };
}
