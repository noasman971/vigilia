/**
 * Fournisseurs du lot L9, Complies : `Psalmi`, `Hymnus`, `Capitulum Responsorium Versus`, `Canticum: Nunc dimittis` et
 * `Antiphona finalis`. Règles : `compline-texts.ts`, `marian-antiphon.ts`, et `minor-hours/` pour l'hymne et les
 * psaumes. La leçon brève (`readComplineLesson`) se dit avec les lignes fixes du gabarit : l'affaire du lot L8.
 */
import {
  buildChapterParts,
  provideHymn,
  providePsalmody,
  type MinorHourProvider,
} from '../minor-hours/providers.ts';
import { buildPsalmodyScript, createScriptPart } from '../minor-hours/script-parts.ts';
import { readComplineChapter, readComplineResponsory, selectComplineCanticle } from './compline-texts.ts';
import { selectMarianAntiphon } from './marian-antiphon.ts';

const provideChapter: MinorHourProvider = (context) => ({
  parts: buildChapterParts(readComplineChapter(context), readComplineResponsory(context)),
});

const provideCanticle: MinorHourProvider = (context) => {
  const canticle = selectComplineCanticle(context);
  return {
    parts: [createScriptPart('gospel-canticle', buildPsalmodyScript(canticle, canticle.closingAntiphon))],
  };
};

/** Prière qui finit l'heure, après l'antienne de la Sainte Vierge (`sp` l. 340). */
const FINAL_BLESSING_CALL = '&Divinum_auxilium';

/** Antienne appelée par son nom, comme DO : « $ant Regina caeli ». `composeHour` développe l'appel. */
const provideMarianAntiphon: MinorHourProvider = (context) => ({
  parts: [
    createScriptPart('marian-antiphon', [
      { kind: 'script', text: `$ant ${selectMarianAntiphon(context)}`, sources: [] },
      { kind: 'script', text: FINAL_BLESSING_CALL, sources: [] },
    ]),
  ],
});

/** Table du lot, par titre du gabarit. S'assigne à `HourProviders` (`hour-provider.ts`, lot L8). */
export const COMPLINE_PROVIDERS = {
  compline: {
    Psalmi: providePsalmody('compline'),
    Hymnus: provideHymn('compline'),
    'Capitulum Responsorium Versus': provideChapter,
    'Canticum: Nunc dimittis': provideCanticle,
    'Antiphona finalis': provideMarianAntiphon,
  },
};
