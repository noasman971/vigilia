/** Documents Word du chapelet, déjà tirés en JSON (content/private/chapelets) : paragraphes et passages en gras. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as z from 'zod';
import { applyFrenchTypography } from './typography.ts';

/** Morceau de texte ; `strong` : en gras dans le document, ce que tous répondent dans les litanies. */
export type DevotionRun = { readonly text: string; readonly strong: boolean };

/** Paragraphe d'un document. */
export type WordParagraph = readonly DevotionRun[];

const documentsSchema = z.record(
  z.string(),
  z.array(z.object({ r: z.array(z.object({ t: z.string(), b: z.boolean().optional() })) })),
);
const namedPrayerSchema = z.object({ title: z.string().min(1), french: z.string().min(1) });
const prayersSchema = z.object({ croix: namedPrayerSchema, pater: namedPrayerSchema });

/** Prières que les documents ne donnent que par leur nom. */
export type NamedPrayers = z.infer<typeof prayersSchema>;

/** Documents et prières du propriétaire. */
export type RosarySources = {
  /** Document dont le nom de fichier contient ce mot. */
  readonly find: (word: RegExp) => readonly WordParagraph[];
  readonly named: NamedPrayers;
};

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

/**
 * Lit les documents du chapelet.
 * @param directory Dossier content/private/chapelets.
 * @returns `null` s'ils ne sont pas sur ce poste.
 */
export function readRosarySources(directory: string): RosarySources | null {
  const documentsPath = join(directory, 'documents.json');
  const prayersPath = join(directory, 'prieres.json');
  if (!existsSync(documentsPath) || !existsSync(prayersPath)) return null;
  const documents = Object.entries(documentsSchema.parse(readJson(documentsPath)));
  return {
    named: prayersSchema.parse(readJson(prayersPath)),
    find(word) {
      const found = documents.filter(([fileName]) => word.test(fileName.normalize('NFC')));
      const [document] = found;
      if (document === undefined || found.length > 1) {
        throw new Error(`Chapelet : ${found.length} document(s) pour ${String(word)}, un seul attendu.`);
      }
      return document[1].map(({ r }) => r.map(({ t, b }) => ({ text: t, strong: b === true })));
    },
  };
}

const joinRuns = (paragraph: WordParagraph) => paragraph.map(({ text }) => text).join('');

/** Texte d'un paragraphe : espaces de suite réunies, puce de liste ôtée. */
export function readLine(paragraph: WordParagraph): string {
  return joinRuns(paragraph).replace(/^\s*•/, '').replace(/\s+/g, ' ').trim();
}

/**
 * Paragraphes non vides, du premier que reconnaît `from` jusqu'à celui que reconnaît `until`, exclu.
 * @param until Absent : jusqu'à la fin du document.
 */
export function sliceParagraphs(
  document: readonly WordParagraph[],
  from: RegExp,
  until?: RegExp,
): WordParagraph[] {
  const start = document.findIndex((paragraph) => from.test(readLine(paragraph)));
  if (start < 0) throw new Error(`Chapelet : aucun paragraphe pour ${String(from)}.`);
  const rest = document.slice(start);
  const length = until ? rest.findIndex((paragraph) => until.test(readLine(paragraph))) : rest.length;
  if (length < 0) throw new Error(`Chapelet : aucun paragraphe pour ${String(until)}.`);
  return rest.slice(0, length).filter((paragraph) => readLine(paragraph) !== '');
}

/** Garde les caractères de `start` à `end` (exclu) d'un paragraphe, avec leur gras. */
function cutParagraph(paragraph: WordParagraph, start: number, end: number): WordParagraph {
  let offset = 0;
  return paragraph.map(({ text, strong }) => {
    const runStart = offset;
    offset += text.length;
    return { text: text.slice(Math.max(0, start - runStart), Math.max(0, end - runStart)), strong };
  });
}

/** Réunit les morceaux voisins de même graisse ; une espace seule suit le morceau d'avant. */
function mergeRuns(paragraph: WordParagraph): DevotionRun[] {
  const merged: DevotionRun[] = [];
  for (const run of paragraph) {
    const last = merged.at(-1);
    if (last && (last.strong === run.strong || run.text.trim() === '')) {
      merged[merged.length - 1] = { text: last.text + run.text, strong: last.strong };
    } else if (run.text.trim() !== '') {
      merged.push(run);
    }
  }
  return merged;
}

/**
 * Paragraphe prêt à afficher : gras gardé, puce ôtée, typographie française.
 * @param before Début à ôter (nom de la prière, guillemet).
 * @param after Fin à ôter (consigne, référence, guillemet).
 */
export function toDevotionRuns(paragraph: WordParagraph, before = /^/, after = /$/): DevotionRun[] {
  const line = joinRuns(paragraph);
  const start = (/^\s*•\s*/.exec(line)?.[0] ?? before.exec(line)?.[0] ?? '').length;
  const end = line.length - (after.exec(line)?.[0] ?? '').length;
  const runs = mergeRuns(cutParagraph(paragraph, start, end));
  return runs.map(({ text, strong }, index) => {
    const typeset = applyFrenchTypography(text);
    const opened = index === 0 ? typeset.trimStart() : typeset;
    return { text: index === runs.length - 1 ? opened.trimEnd() : opened, strong };
  });
}
