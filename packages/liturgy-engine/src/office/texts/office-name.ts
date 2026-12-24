// Nom du saint dans un texte du commun, d'après horas/specials.pl de Divinum Officium (`replaceNdot`
// l. 788-825) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * « N. » remplacé par le nom du saint, dans l'office (phase 5, lot L4 ; `docs/office.md`, section 6.1). La messe a
 * sa forme (`src/text/oration-names.ts`, `replaceNameDot`) : elle choisit la ligne de [Name] d'après l'oraison ;
 * l'office, d'après le texte à remplir. [Name] peut donner plusieurs cas du même nom : `Ant=` (vocatif, « O
 * Doctor óptime »), `Invit=` (génitif, invitatoire), `Oratio=`. Aucune déclinaison : sans nom, « N. » reste.
 */
import { readOfficeText, type OfficeTexts } from './office-texts.ts';

/** Ligne de [Name] qui convient au texte (l. 802-818). */
function selectNameLine(name: string, text: string): string {
  const lines = name.split('\n');
  const keep = (label: string) => lines.filter((line) => line.includes(label));
  if (/^[OÓ],?\s|O Doctor optime/u.test(text) && name.includes('Ant=')) return keep('Ant=')[0] ?? '';
  if (/^L..*N\.\./u.test(text) && name.includes('Invit=')) return keep('Invit=')[0] ?? '';
  return (name.includes('Oratio=') ? keep('Oratio=')[0] : lines[0]) ?? '';
}

/** Section [Name] d'un fichier ouvert, ou chaîne vide. */
function readName(texts: OfficeTexts, office: OfficeTexts['winner'] | null): string {
  return readOfficeText(texts, office, 'Name')?.text ?? '';
}

/**
 * Met le nom à la place de « N. » : celui donné, sinon le [Name] de l'office, sinon celui de l'office commémoré.
 * @param texts Textes de l'heure.
 * @param text Texte d'un commun.
 * @param name Section [Name] du fichier dont vient le texte, ou chaîne vide.
 */
export function insertOfficeName(texts: OfficeTexts, text: string, name = ''): string {
  if (!/N\./u.test(text)) return text;
  const section = name || readName(texts, texts.winner) || readName(texts, texts.retained);
  const chosen = selectNameLine(section, text).replace(/^.*?=/u, '').replace(/\r/gu, '');
  if (chosen === '') return text;
  return text.replace(/N\. .*? N\./u, () => chosen).replace(/N\./gu, () => chosen);
}
