/**
 * Lignes de [Rule] (ADR 0008, section 3.4 ; `docs/calendrier.md`, « En-têtes »). DO teste [Rule] par
 * des expressions régulières sur la section entière (`$saint{Rule} =~ /Festum Domini/i`, `hc` l. 400 ;
 * `Tempora none`, `No Sunday commemoratio`, `Patronus`…). Le moteur garde la section après conditions,
 * et la découpe en lignes pour les lots qui lisent une ligne précise (`Prefatio=`, lot P12).
 */

/** Section [Rule] d'un fichier, après conditions. */
export type RuleLines = {
  /** Texte de la section (lignes jointes par « \n »). */
  readonly text: string;
  /** Lignes non vides, espaces de bord ôtés. */
  readonly lines: readonly string[];
};

/**
 * Découpe une section [Rule].
 * @param text Texte de la section, ou `null` si le fichier n'en a pas ce jour-là.
 */
export function parseRuleLines(text: string | null): RuleLines {
  const source = text ?? '';
  return {
    text: source,
    lines: source
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== ''),
  };
}

/**
 * Vrai si la section correspond au motif, comme DO le teste sur la section entière.
 * @param rule Section [Rule].
 * @param pattern Motif (par exemple `/Festum Domini/i`).
 */
export function matchesRule(rule: RuleLines, pattern: RegExp): boolean {
  return pattern.test(rule.text);
}
