// Litanies des saints à Laudes, d'après horas/specials.pl de Divinum Officium (l. 367-373) (licence MIT, Copyright (c)
// 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Litanies majeures (phase 5, lot L11 ; `docs/office.md`, 8.3) : trois paragraphes, les invocations, le psaume 69 avec ses
 * versets, les oraisons. Le jour où elles se disent et la conclusion qui les précède sont à l'assemblage (`litany-days.ts`,
 * `hour-sections.ts`).
 *
 * La base ouvre la section par son titre, « #Litaniæ » : DO en fait l'étiquette, que l'assemblage écrit déjà.
 */
import type { HourScriptPart } from '../hour-provider.ts';
import type { HourContext } from '../office-types.ts';
import { OFFICE_PRECES_FILE } from '../prayers/prayer-texts.ts';
import { readFileText } from '../texts/office-texts.ts';

/** Section des litanies de 1960. */
const LITANY_SECTION = 'Litania';

/**
 * Litanies des saints, ou leur absence.
 * @param context Contexte de l'heure.
 */
export function buildLitany({ texts }: HourContext): HourScriptPart {
  const found = readFileText(texts, OFFICE_PRECES_FILE, LITANY_SECTION);
  if (found === null) {
    const absence = { kind: 'absence', file: OFFICE_PRECES_FILE, section: LITANY_SECTION } as const;
    return { key: 'litany', blocks: [{ title: null, items: [absence] }], omission: null };
  }
  const paragraphs = found.text.replace(/^#.*\n/u, '').split('\n\n');
  const blocks = paragraphs.map((text) => ({
    title: null,
    items: [{ kind: 'script', text, sources: found.sources } as const],
  }));
  return { key: 'litany', blocks, omission: null };
}
