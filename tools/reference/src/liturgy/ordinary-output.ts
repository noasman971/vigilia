/**
 * Lecture de la sortie `ordinary-<année>.jsonl` de l'oracle : l'ordinaire de chaque messe.
 *
 * Un script fait environ 20 000 signes, et 2026 n'en a que dix-huit différents : la sortie ne répète
 * pas les textes. Trois sortes de lignes (`oracle-line.ts`) :
 *
 * - définition : le texte d'une empreinte, une seule fois ;
 * - prières : empreinte de chaque prière `$Nom` de `Ordo/Prayers.txt`, une seule fois ;
 * - messe : empreinte du script, et de la valeur de chaque appel.
 *
 * Une définition précède toujours la première ligne qui la cite. Le lecteur suit donc le fichier dans
 * l'ordre, contrôle chaque empreinte contre son texte, et refuse une empreinte sans définition.
 */
import { createHash } from 'node:crypto';
import {
  parseOracleLine,
  type OrdinaryMassLine,
  type OrdinaryOutputLine,
  type ordinaryDefinitionLineSchema,
  type ordinaryPrayersLineSchema,
} from './oracle-line.ts';
import type * as z from 'zod';

type DefinitionLine = z.infer<typeof ordinaryDefinitionLineSchema>;
type PrayersLine = z.infer<typeof ordinaryPrayersLineSchema>;

/** Longueur d'une empreinte de texte (chiffres hexadécimaux), comme dans `perl/liturgy-oracle.pl`. */
const TEXT_FINGERPRINT_LENGTH = 16;

/** Appel (`$Nom`, `&nom`) → son texte. */
export type CallTexts = ReadonlyMap<string, string>;

/** Ordinaire d'une messe selon Divinum Officium, textes retrouvés. */
export type OrdinaryMassTexts = {
  readonly date: string;
  readonly massNumber: number;
  /** Script donné à l'affichage, appels non développés. */
  readonly script: string;
  /** Valeur des appels du script, hors des dix propres. */
  readonly calls: CallTexts;
  /** Texte de chaque unité affichée ; `null` sans `--final-text`. */
  readonly finalText: readonly string[] | null;
};

/** Lecteur d'une sortie `ordinary`, ligne après ligne. */
export type OrdinaryLineReader = {
  /**
   * Lit la ligne suivante du fichier.
   * @returns La messe, ou `null` pour une définition ou les prières.
   * @throws Error en français : ligne invalide, empreinte fausse, ou citée avant sa définition.
   */
  readLine(text: string): OrdinaryMassTexts | null;
  /** Prières `$Nom` ; vide tant que leur ligne n'est pas lue. */
  readPrayers(): CallTexts;
};

/**
 * Empreinte d'un texte de l'ordinaire : 16 premiers chiffres du SHA-256 de son UTF-8.
 * @param text Texte.
 */
export function computeShortFingerprint(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex').slice(0, TEXT_FINGERPRINT_LENGTH);
}

function isDefinitionLine(line: OrdinaryOutputLine): line is DefinitionLine {
  return 'define' in line;
}

function isPrayersLine(line: OrdinaryOutputLine): line is PrayersLine {
  return 'prayers' in line;
}

/** Texte d'une empreinte déjà définie. */
function findText(texts: ReadonlyMap<string, string>, fingerprint: string): string {
  const text = texts.get(fingerprint);
  if (text === undefined) {
    throw new Error(`Ligne de l'oracle (ordinary) : empreinte ${fingerprint} citée avant sa définition.`);
  }
  return text;
}

function resolveCalls(
  texts: ReadonlyMap<string, string>,
  calls: Readonly<Record<string, string>>,
): CallTexts {
  return new Map(Object.entries(calls).map(([token, fingerprint]) => [token, findText(texts, fingerprint)]));
}

function resolveMass(texts: ReadonlyMap<string, string>, line: OrdinaryMassLine): OrdinaryMassTexts {
  return {
    date: line.date,
    massNumber: line.massNumber,
    script: findText(texts, line.script),
    calls: resolveCalls(texts, line.calls),
    finalText: line.finalText?.map((fingerprint) => findText(texts, fingerprint)) ?? null,
  };
}

/** Crée le lecteur d'une sortie `ordinary`. */
export function createOrdinaryLineReader(): OrdinaryLineReader {
  const texts = new Map<string, string>();
  let prayers: CallTexts = new Map();
  return {
    readLine(text) {
      const line = parseOracleLine(text, 'ordinary') as OrdinaryOutputLine;
      if (isDefinitionLine(line)) {
        if (computeShortFingerprint(line.text) !== line.define) {
          throw new Error(
            `Ligne de l'oracle (ordinary) : ${line.define} n'est pas l'empreinte de son texte.`,
          );
        }
        texts.set(line.define, line.text);
        return null;
      }
      if (!isPrayersLine(line)) return resolveMass(texts, line);
      prayers = resolveCalls(texts, line.prayers);
      return null;
    },
    readPrayers: () => prayers,
  };
}

/** Début d'une ligne de définition, et de celle des prières (JSON canonique, clés triées). */
const DEFINITION_LINE_PATTERN = /^\{"define":"/u;
const PRAYERS_LINE_PATTERN = /^\{"prayers":\{/u;

/**
 * Vrai pour une ligne de définition, sans analyser la ligne. Les empreintes par jour l'ignorent : elle
 * est écrite à la première messe qui la cite, et cette messe la cite par son empreinte.
 * @param line Ligne de la sortie `ordinary`.
 */
export function isOrdinaryDefinition(line: string): boolean {
  return DEFINITION_LINE_PATTERN.test(line);
}

/**
 * Vrai pour la ligne des prières, sans analyser la ligne.
 * @param line Ligne de la sortie `ordinary`.
 */
export function isOrdinaryPrayers(line: string): boolean {
  return PRAYERS_LINE_PATTERN.test(line);
}
