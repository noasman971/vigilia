import { readGabc } from './gabc-reader.ts';
import { layoutScore, type DrawingNode, type LayoutOptions, type ScoreDrawing } from './score-layout.ts';
import { findTextSize, writeSvg } from './svg-writer.ts';

/** Partition dessinée. */
export interface EngravedScore {
  /** Titre, pris dans l'en-tête de la partition. */
  name: string;
  svg: string;
  width: number;
  height: number;
}

/** Le dessin ne rend pas la partition : une note ou une syllabe manque, ou diffère. */
export class EngravingError extends Error {
  override name = 'EngravingError';
}

/** Classes d'exsurge pour le texte chanté : l'initiale, puis les syllabes. */
const SUNG_TEXT_CLASSES = ['dropCap', 'lyric'];

function readText(node: DrawingNode | string): string {
  return typeof node === 'string' ? node : node.children.map(readText).join('');
}

function collectSungText(node: DrawingNode | string): string {
  if (typeof node === 'string') return '';
  const classes = String(node.props.className ?? '').split(' ');
  if (node.name === 'text' && classes.some((name) => SUNG_TEXT_CLASSES.includes(name))) return readText(node);
  return node.children.map(collectSungText).join('');
}

/** Sans espaces ni traits d'union (exsurge en ajoute entre les syllabes), et sans la casse de l'initiale. */
function normalizeSungText(text: string): string {
  const letters = text.normalize('NFC').replace(/[\s-]/g, '');
  return letters.slice(0, 1).toUpperCase() + letters.slice(1);
}

function checkSameContent(what: string, expected: string, drawn: string): void {
  if (expected === drawn) return;
  throw new EngravingError(
    `${what} : le dessin ne rend pas la partition.\n  lu : ${expected}\n  dessiné : ${drawn}`,
  );
}

/** Écart admis avec le bord, pour les arrondis. */
const EDGE_TOLERANCE = 0.5;

/** Refuse un texte qui dépasse d'un bord : exsurge garde la largeur demandée et le laisse sortir. */
function checkTextFits(drawing: ScoreDrawing, options: LayoutOptions): void {
  const visit = (node: DrawingNode | string, shift: number): void => {
    if (typeof node === 'string') return;
    const x = shift + Number(/translate\(([^,]+),/.exec(String(node.props.transform))?.[1] ?? 0);
    if (node.name !== 'text') return node.children.forEach((child) => visit(child, x));
    const text = readText(node);
    const width = options.fontMetrics.measureWidth(text) * findTextSize(node, drawing.textSizes);
    const left = x + Number(node.props.x) - (node.props.textAnchor === 'middle' ? width / 2 : 0);
    if (left < -EDGE_TOLERANCE || left + width > options.width + EDGE_TOLERANCE) {
      throw new EngravingError(`« ${text} » ne tient pas dans une largeur de ${options.width}.`);
    }
  };
  visit(drawing.root, 0);
}

/**
 * Convertit une partition GABC en SVG, à une largeur donnée. Le résultat est relu : mêmes notes, même
 * texte, dans le même ordre, sinon la conversion échoue.
 * @param source Fichier GABC entier.
 * @param options Largeur et police des paroles.
 * @throws {GabcError} Si la partition est fautive.
 * @throws {FontError} Si un caractère manque dans la police.
 * @throws {EngravingError} Si le dessin ne rend pas la partition, ou sort de la largeur.
 */
export function engraveScore(source: string, options: LayoutOptions): EngravedScore {
  const score = readGabc(source);
  const drawing = layoutScore(score, options);
  checkSameContent('Notes', score.staffPositions.join(' '), drawing.staffPositions.join(' '));
  checkSameContent(
    'Texte',
    normalizeSungText(score.syllables.join('')),
    normalizeSungText(collectSungText(drawing.root)),
  );
  checkTextFits(drawing, options);
  const svg = writeSvg(drawing, score.name, options.fontFamily);
  return {
    name: score.name,
    svg,
    width: Number(drawing.root.props.width),
    height: Number(drawing.root.props.height),
  };
}
