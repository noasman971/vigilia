/**
 * Ordinaire du moteur sous la forme que Divinum Officium lui donne, pour la comparaison
 * (`compare-ordinary.ts`) : script et appels de l'assemblage, texte des morceaux de `composeOrdinary`.
 *
 * Le moteur note une omission avec sa raison ; Divinum Officium écrit une ligne (« !omit. ») ou rien. Il
 * range un titre dans la partie ; Divinum Officium l'écrit dans le texte. Ces lignes sont remises ici, et
 * nulle part ailleurs : aucun texte n'est ajouté ni ôté.
 */
import type { CalendarData, TextLookup } from '@vigilia/content-schema';
import {
  assembleOrdinaryScript,
  composeMass,
  composeOrdinary,
  readOrdinaryCalls,
  type ComposedOrdinary,
  type EngineSettings,
  type MassBlock,
  type MassOmission,
  type MassPart,
  type MassPlan,
  type OrdinaryScriptLine,
} from '@vigilia/liturgy-engine';
import {
  PROPER_CALL_SECTIONS,
  normalizeOrdinaryScript,
  readCallToken,
  type OrdinaryTexts,
} from './compare-ordinary.ts';

/** Ce qu'il faut pour composer une messe du plan. */
export type EngineMassInput = {
  readonly plan: MassPlan;
  readonly massNumber: number;
  readonly data: CalendarData;
  readonly texts: TextLookup;
  readonly settings: EngineSettings;
};

/** Ligne que Divinum Officium met à la place du psaume 42 (`Introibo`, `propers.pl` l. 917-920). */
const OMITTED_PSALM_LINE = '!omit. psalm';
/** Ligne mise sous le titre du Gloria ou du Credo omis (`GloriaM` et `Credo`, l. 977-1021). */
const OMITTED_PART_LINE = '!omit.';

/** Crochets dont la fonction écrit une ligne quand elle omet ; les autres n'écrivent rien. */
const HOOK_OMISSION_LINES: Readonly<Record<string, string>> = {
  Introibo: OMITTED_PSALM_LINE,
  GloriaM: OMITTED_PART_LINE,
  Credo: OMITTED_PART_LINE,
};

/** Une ligne du script du moteur, comme `specials` l'écrit. */
function describeScriptLine(line: OrdinaryScriptLine): string {
  switch (line.kind) {
    case 'text':
      return line.text;
    case 'call':
      return line.token;
    case 'title':
      return `#${line.title}`;
    case 'omission':
      return HOOK_OMISSION_LINES[line.hook ?? ''] ?? '';
    case 'blank':
      return '';
  }
}

/** Section ajoutée : `ordo` la coupe sur « _ » (`ordo.pl` l. 35-66). */
function splitAddedPart(part: { readonly text: string } | null): string[] {
  return part === null ? [] : part.text.split('_');
}

/** Script entier : partie ajoutée avant, lignes de l'Ordo, partie ajoutée après. */
function describeEngineScript({ plan, massNumber, data, texts, settings }: EngineMassInput): string {
  const { prelude, postMissam } = composeMass(plan, massNumber, data, texts, settings);
  const { lines } = assembleOrdinaryScript(plan, massNumber, data, texts, settings);
  return [...splitAddedPart(prelude), ...lines.map(describeScriptLine), ...splitAddedPart(postMissam)].join(
    '\n',
  );
}

/** Valeur des appels du script, hors des dix propres. */
function readEngineCalls(input: EngineMassInput, script: string): ReadonlyMap<string, string> {
  const tokens = new Set(normalizeOrdinaryScript(script).split('\n').map(readCallToken));
  const ordinary = [...tokens].filter(
    (token): token is string => token !== null && !Object.hasOwn(PROPER_CALL_SECTIONS, token),
  );
  const { plan, massNumber, data, texts, settings } = input;
  return readOrdinaryCalls(plan, massNumber, ordinary, data, texts, settings);
}

function describeOmission({ item }: MassOmission): string {
  return item === 'psalm-42' ? OMITTED_PSALM_LINE : '';
}

function describeBlock({ title, items }: MassBlock): string[] {
  const texts = items.map((item) => (item.kind === 'text' ? item.text : describeOmission(item)));
  return title === null ? texts : [`#${title}`, ...texts];
}

/** Titre d'une partie dans l'Ordo : « !! » pour le Gloria et la secrète, « # » pour les autres. */
function describePartTitle({ key, title }: MassPart): string {
  if (title === null) return '';
  return `${key === 'gloria' || key === 'secret' ? '!!' : '#'}${title}`;
}

/**
 * Une partie, titre compris. Omise par le plan, Gloria et Credo gardent leur titre (« !omit. » dessous) ;
 * une partie que la règle saute, un dernier Évangile omis, des prières de Léon XIII omises n'écrivent rien.
 */
function describePart(part: MassPart): string[] {
  if (part.omission === null) return [describePartTitle(part), ...part.blocks.flatMap(describeBlock)];
  const isAnnounced = part.key === 'gloria' || part.key === 'creed';
  return isAnnounced && part.omission.reason === 'plan' ? [describePartTitle(part), OMITTED_PART_LINE] : [];
}

/**
 * Morceaux d'une messe composée, mis bout à bout dans l'ordre du fil.
 * @param ordinary Messe composée (`composeOrdinary`).
 */
export function joinOrdinaryPieces(ordinary: ComposedOrdinary): string {
  return ordinary.parts.flatMap(describePart).join('\n');
}

/** Ordinaire d'une messe du moteur : textes à comparer, et la messe composée (ses décisions). */
export type EngineOrdinary = { readonly texts: OrdinaryTexts; readonly composed: ComposedOrdinary };

/**
 * Ordinaire d'une messe du plan, sous la forme comparée à Divinum Officium.
 * @param input Plan, numéro de la messe, données, textes et réglages.
 */
export function describeEngineOrdinary(input: EngineMassInput): EngineOrdinary {
  const { plan, massNumber, data, texts, settings } = input;
  const composed = composeOrdinary(plan, massNumber, data, texts, settings);
  const script = describeEngineScript(input);
  return {
    composed,
    texts: { script, calls: readEngineCalls(input, script), text: joinOrdinaryPieces(composed) },
  };
}
