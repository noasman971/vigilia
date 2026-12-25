// Ordre des sections d'une heure, d'après specials.pl (`specials` l. 21-409) de Divinum Officium (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Script d'une heure (phase 5, lot L8 ; `docs/office.md`, 2.1, 6.4 et 11.3) : ses sections dans l'ordre, chacune avec
 * son étiquette et ses lignes, avant que les appels soient développés. C'est la valeur de la clé `script` de la
 * comparaison avec Divinum Officium (DO) ; `composeHour` en fait une heure à lire.
 *
 * Ordre des questions, celui de DO, à garder :
 *
 * 1. l'office écrit-il l'heure en entier (`[Special <Heure>]`) ? Le gabarit ne sert plus (`whole-hour.ts`) ;
 * 2. un verset tient-il lieu du capitule (« Capitulum Versum 2 ») ? Avant `Omit`, qui nomme aussi le capitule ;
 * 3. la règle omet-elle la section (« Omit … ») ?
 * 4. sinon la section se dit : par `hour-sections.ts`, ou par un fournisseur (`hour-parts.ts`), puis ses lignes fixes.
 */
import { HOUR_PROVIDERS } from './hour-parts.ts';
import type { HourProgress, HourProviders } from './hour-provider.ts';
import type { HourScriptSection } from './hour-script-section.ts';
import { buildTemplateSection, INITIAL_PROGRESS, type AssemblyProgress } from './hour-sections.ts';
import { readHourTemplate } from './hour-template.ts';
import type { HourContext } from './office-types.ts';
import { readWholeHour } from './whole-hour.ts';

/** Script d'une heure. */
export type HourScript = {
  readonly sections: readonly HourScriptSection[];
  /** Vrai : l'office écrit l'heure en entier ; ses sections n'ont pas de titre de gabarit. */
  readonly isWholeHour: boolean;
  /** Prières et litanies dites, à la fin de l'heure. */
  readonly progress: HourProgress;
};

/**
 * Script d'une heure. Ses règles et ses décisions sont notées dans le carnet du contexte : un contexte par composition.
 * @param context Contexte de l'heure (`createHourContext`).
 * @param providers Fournisseurs des parties ; ceux du registre par défaut.
 * @throws Error si le gabarit manque ou a un titre inconnu.
 */
export function buildHourScript(context: HourContext, providers: HourProviders = HOUR_PROVIDERS): HourScript {
  const wholeHour = readWholeHour(context);
  if (wholeHour !== null) return { sections: wholeHour, isWholeHour: true, progress: INITIAL_PROGRESS };
  const { sections: templates, sources } = readHourTemplate(context.texts, context.office.hour);
  const sections: HourScriptSection[] = [];
  let progress: AssemblyProgress = INITIAL_PROGRESS;
  for (const template of templates) {
    const built = buildTemplateSection({ context, providers, template, sources, progress });
    sections.push(...built.sections);
    progress = { ...progress, ...built.progress };
  }
  return { sections, isWholeHour: false, progress };
}
