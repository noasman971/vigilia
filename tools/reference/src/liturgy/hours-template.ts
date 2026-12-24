/**
 * Gabarits des heures : `web/www/horas/Ordinarium/*.txt` de Divinum Officium. Eux seuls disent l'ordre des
 * parties et les lignes fixes d'une heure. Tant qu'un seul manque, l'oracle emploie l'échafaudage de
 * `perl/hours-oracle.pl`, et rien de ce qui dépend du gabarit ne se compare.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { computeFileSha256Label } from './oracle-fingerprints.ts';
import type { HoursTemplateState } from './hours-line.ts';

/** Dossier des gabarits, dans la copie de Divinum Officium. */
export const HOURS_TEMPLATE_DIRECTORY = 'web/www/horas/Ordinarium';

/** Les six gabarits (`getordinarium`, `horas.pl`) : Tierce, Sexte et None ont le même. */
export const HOURS_TEMPLATE_NAMES = [
  'Completorium',
  'Laudes',
  'Matutinum',
  'Minor',
  'Prima',
  'Vespera',
] as const;

/** Nom d'un gabarit. */
export type HoursTemplateName = (typeof HOURS_TEMPLATE_NAMES)[number];

/** État des gabarits d'une copie. Il entre dans la clé de cache : leur arrivée fait tout recalculer. */
export type HoursTemplate = {
  /** `divinum-officium` : les six sont là. `scaffold` : il en manque au moins un. */
  readonly state: HoursTemplateState;
  /** Gabarit → empreinte du fichier, ou `null` s'il manque. */
  readonly files: Readonly<Record<HoursTemplateName, string | null>>;
};

/**
 * Lit l'état des gabarits d'une copie de Divinum Officium.
 * @param copyDirectory Racine de la copie.
 */
export function readHoursTemplate(copyDirectory: string): HoursTemplate {
  const files = Object.fromEntries(
    HOURS_TEMPLATE_NAMES.map((name) => {
      const path = join(copyDirectory, ...HOURS_TEMPLATE_DIRECTORY.split('/'), `${name}.txt`);
      return [name, existsSync(path) ? computeFileSha256Label(path) : null];
    }),
  ) as Record<HoursTemplateName, string | null>;
  const isComplete = HOURS_TEMPLATE_NAMES.every((name) => files[name] !== null);
  return { state: isComplete ? 'divinum-officium' : 'scaffold', files };
}

/**
 * Pourquoi les clés qui dépendent du gabarit ne sont pas comparées.
 * @param template État des gabarits.
 * @returns Une phrase, ou `null` si les six gabarits sont là.
 */
export function describeMissingTemplates(template: HoursTemplate): string | null {
  const missing = HOURS_TEMPLATE_NAMES.filter((name) => template.files[name] === null);
  if (missing.length === 0) return null;
  return (
    `gabarits absents de la copie (${HOURS_TEMPLATE_DIRECTORY}/ : ${missing.join(', ')}). ` +
    'L’oracle emploie un échafaudage : ni l’ordre des parties ni les lignes fixes ne sont ceux de ' +
    'Divinum Officium. Leur téléchargement attend l’accord du propriétaire (lot L0).'
  );
}
