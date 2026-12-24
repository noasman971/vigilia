import exsurge from 'exsurge-ts';
import type { FontMetrics } from './font-metrics.ts';
import type { GabcScore } from './gabc-reader.ts';

/** Réglages du dessin. */
export interface LayoutOptions {
  /** Largeur de la partition, en unités du SVG (un pixel logique de l'écran). */
  width: number;
  /** Mesures de la police des paroles. */
  fontMetrics: FontMetrics;
  /** Nom de cette police, tel que l'app ou le site la charge. */
  fontFamily: string;
  /** Taille des paroles ; la portée garde sa taille propre. */
  lyricSize: number;
}

/** Élément du dessin rendu par exsurge. */
export interface DrawingNode {
  name: string;
  props: Record<string, unknown>;
  children: (DrawingNode | string)[];
}

/** Dessin brut d'une partition, avec la taille de chaque genre de texte. */
export interface ScoreDrawing {
  root: DrawingNode;
  /** Taille du texte par classe d'exsurge (`lyric`, `dropCap`, `annotation`…). */
  textSizes: Map<string, number>;
  /** Place de chaque note sur la portée, telle qu'exsurge l'a comprise. */
  staffPositions: number[];
}

/** Exsurge règle les paroles à 0,9 fois la taille donnée à `setFont`. */
const LYRIC_SIZE_RATIO = 0.9;

function createContext(options: LayoutOptions): InstanceType<typeof exsurge.ChantContext> {
  const { ascent, descent, measureWidth } = options.fontMetrics;
  const context = new exsurge.ChantContext(exsurge.TextMeasuringStrategy.OpenTypeJS);
  const font = {
    getAdvanceWidth: (text: string, size = 1) => measureWidth(text) * size,
    getPath: (text: string, x: number, y: number, size: number) => ({
      getBoundingBox: () => ({
        x1: x,
        y1: y - ascent * size,
        x2: x + measureWidth(text) * size,
        y2: y + descent * size,
      }),
    }),
  };
  context.setFont(options.fontFamily, options.lyricSize / LYRIC_SIZE_RATIO, {}, { Regular: font });
  return context;
}

/**
 * Agrandit le dessin vers le bas : exsurge arrête la hauteur trop près de la dernière ligne de texte, et le
 * bas des lettres « p » ou « q » serait coupé.
 */
function addRoomForDescenders(root: DrawingNode, room: number): DrawingNode {
  const width = Number(root.props.width);
  const height = Number(root.props.height) + room;
  return { ...root, props: { ...root.props, height, viewBox: `0 0 ${width} ${height}` } };
}

/**
 * Met une partition en lignes à la largeur demandée et la dessine avec exsurge.
 * @param score Partition contrôlée par `readGabc`.
 * @param options Largeur et police.
 */
export function layoutScore(score: GabcScore, options: LayoutOptions): ScoreDrawing {
  const context = createContext(options);
  const mappings = exsurge.Gabc.createMappingsFromSource(context, score.body);
  const chant = new exsurge.ChantScore(context, mappings, true);
  if (score.annotation) chant.annotation = new exsurge.Annotation(context, score.annotation);
  chant.performLayout(context);
  chant.layoutChantLines(context, options.width);
  return {
    root: addRoomForDescenders(
      chant.createSvgTree(context) as DrawingNode,
      options.fontMetrics.descent * options.lyricSize,
    ),
    textSizes: new Map(
      Object.entries(context.textStyles).map(([className, style]) => [className, style.size]),
    ),
    staffPositions: [...chant.getPlaybackPitches().keys()].map((note) => note.staffPosition),
  };
}
