// Gabarit d'une heure, d'après horas.pl (`getordinarium` l. 587-610) de Divinum Officium (licence MIT, Copyright (c)
// 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Gabarit d'une heure (phase 5, lot L8 ; `docs/office.md`, 2.1) : ses sections dans l'ordre, chacune avec les lignes
 * fixes qui la suivent, après les conditions du jour. Un gabarit absent ou un titre inconnu arrête le calcul : une
 * heure sans ordre n'est pas une lacune à montrer, c'est une base fausse.
 */
import type { FileId } from '@vigilia/content-schema';
import { HOUR_SECTION_TITLES, type HourSectionTitle } from './hour-provider.ts';
import type { HourTextSource, OfficeHour } from './office-types.ts';
import { readFileText, type TextAccess } from './texts/office-texts.ts';

/** Fichier de chaque heure ; Tierce, Sexte et None ont le même. */
const TEMPLATE_FILES: Readonly<Record<OfficeHour, FileId>> = {
  matins: 'Ordinarium/Matutinum',
  lauds: 'Ordinarium/Laudes',
  prime: 'Ordinarium/Prima',
  terce: 'Ordinarium/Minor',
  sext: 'Ordinarium/Minor',
  none: 'Ordinarium/Minor',
  vespers: 'Ordinarium/Vespera',
  compline: 'Ordinarium/Completorium',
};

/** Ligne de titre d'une section : « #Capitulum Hymnus Versus ». */
const TITLE_LINE = /^\s*#(.*?)\s*$/;

/** Section d'un gabarit. */
export type TemplateSection = {
  readonly title: HourSectionTitle;
  /** Lignes fixes, lignes vides comprises, jusqu'au titre suivant. */
  readonly lines: readonly string[];
};

/** Gabarit d'une heure. */
export type HourTemplate = {
  readonly sections: readonly TemplateSection[];
  readonly sources: readonly HourTextSource[];
};

/** Titre d'une ligne, sans « # », ou `null`. Vaut aussi pour une heure écrite en entier. */
export function readTitleLine(line: string): string | null {
  return TITLE_LINE.exec(line)?.[1] ?? null;
}

function checkTitle(title: string, file: FileId): HourSectionTitle {
  const known = HOUR_SECTION_TITLES.find((candidate) => candidate === title);
  if (known === undefined) throw new Error(`Titre inconnu dans ${file} : « ${title} ».`);
  return known;
}

/**
 * Gabarit de l'heure. « #Prelude » est mis en tête, comme DO (l. 607-608) : il n'est pas dans le fichier.
 * @param access Lecteur de l'heure.
 * @param hour Heure.
 * @throws Error si le gabarit manque, est vide, ou a un titre inconnu.
 */
export function readHourTemplate(access: TextAccess, hour: OfficeHour): HourTemplate {
  const file = TEMPLATE_FILES[hour];
  const found = readFileText(access, file, '__preamble');
  if (found === null || found.text.trim() === '') throw new Error(`Gabarit absent ou vide : ${file}.`);
  const sections: { title: HourSectionTitle; lines: string[] }[] = [{ title: 'Prelude', lines: [] }];
  for (const line of found.text.trimEnd().split('\n')) {
    const title = readTitleLine(line);
    if (title === null) sections.at(-1)!.lines.push(line.trimEnd());
    else sections.push({ title: checkTitle(title, file), lines: [] });
  }
  return { sections, sources: found.sources };
}
