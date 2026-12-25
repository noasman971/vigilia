import type { DrawingNode, ScoreDrawing } from './score-layout.ts';

/** Attribut gardé : nom d'exsurge, puis nom dans le SVG. */
const KEPT_ATTRIBUTES = new Map([
  ['x', 'x'],
  ['y', 'y'],
  ['x1', 'x1'],
  ['y1', 'y1'],
  ['x2', 'x2'],
  ['y2', 'y2'],
  ['width', 'width'],
  ['height', 'height'],
  ['viewBox', 'viewBox'],
  ['d', 'd'],
  ['id', 'id'],
  ['transform', 'transform'],
  ['stroke', 'stroke'],
  ['strokeWidth', 'stroke-width'],
  ['textAnchor', 'text-anchor'],
  ['xlinkHref', 'href'],
]);

/** Attributs sans effet sur le dessin : repères d'exsurge pour un éditeur, classes, espace de noms. */
const IGNORED_ATTRIBUTES = new Set([
  'key',
  'class',
  'className',
  'source',
  'source-gabc',
  'source-index',
  'element-index',
  'version',
  'xmlns',
  'xmlnsXlink',
  'style',
  'fill',
]);

const KNOWN_ELEMENTS = new Set(['svg', 'g', 'defs', 'path', 'line', 'rect', 'use', 'text', 'tspan']);

/** Blanc posé par exsurge au milieu d'une note creuse. */
const HOLE_COLOR = '#fff';

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Quatre décimales : assez pour l'échelle des signes (0,0625), sans le bruit des derniers chiffres. */
function roundNumber(value: number): string {
  return String(Number(value.toFixed(4)));
}

function formatValue(name: string, value: unknown): string {
  if (typeof value === 'number') return roundNumber(value);
  const text = String(value);
  if (name === 'stroke') return 'currentColor';
  if (name === 'transform' || name === 'viewBox') {
    return text.replace(/-?\d+\.\d+/g, (number) => roundNumber(Number(number)));
  }
  return text;
}

function collectAttributes(node: DrawingNode): [string, string][] {
  const attributes: [string, string][] = [];
  for (const [name, value] of Object.entries(node.props)) {
    if (value === undefined || IGNORED_ATTRIBUTES.has(name)) continue;
    if (name === 'id' && node.name === 'use') continue;
    const svgName = KEPT_ATTRIBUTES.get(name);
    if (!svgName) throw new Error(`Attribut inconnu rendu par exsurge : « ${node.name} ${name} ».`);
    attributes.push([svgName, formatValue(name, value)]);
  }
  return attributes;
}

/** Taille d'un texte, d'après sa classe. */
export function findTextSize(node: DrawingNode, textSizes: ScoreDrawing['textSizes']): number {
  const classes = String(node.props.className).split(' ');
  const size = classes.map((name) => textSizes.get(name)).find((value) => value !== undefined);
  if (size === undefined) throw new Error(`Texte de genre inconnu : « ${classes.join(' ')} ».`);
  return size;
}

/** Style d'un texte en attributs : `react-native-svg` ne lit pas une feuille de style. */
function collectTextStyle(node: DrawingNode, textSizes: ScoreDrawing['textSizes']): [string, string][] {
  const style = (node.props.style ?? {}) as Record<string, unknown>;
  const attributes: [string, string][] = [];
  if (node.name === 'text') attributes.push(['font-size', roundNumber(findTextSize(node, textSizes))]);
  for (const [name, value] of Object.entries(style)) {
    if (name === 'fill') continue;
    if (name !== 'fontStyle') throw new Error(`Style de texte inconnu rendu par exsurge : « ${name} ».`);
    attributes.push(['font-style', String(value)]);
  }
  return attributes;
}

/** Une note creuse devient un seul tracé percé : le fond de l'écran se voit, quelle que soit sa couleur. */
function pierceHoles(node: DrawingNode): DrawingNode {
  const paths = node.children.filter((child) => typeof child !== 'string');
  if (!paths.some((path) => path.props.fill === HOLE_COLOR)) return node;
  const outline = paths.map((path) => String(path.props.d)).join('');
  return { ...node, children: [{ name: 'path', props: { d: outline, pierced: true }, children: [] }] };
}

function writeNode(node: DrawingNode, textSizes: ScoreDrawing['textSizes']): string {
  if (node.name === 'style') return '';
  if (!KNOWN_ELEMENTS.has(node.name))
    throw new Error(`Élément inconnu rendu par exsurge : « ${node.name} ».`);
  const { pierced, ...props } = node.props;
  const attributes = collectAttributes({ ...node, props });
  if (pierced) attributes.push(['fill-rule', 'evenodd']);
  if (node.name === 'text' || node.name === 'tspan') attributes.push(...collectTextStyle(node, textSizes));
  const children = pierceHoles(node)
    .children.map((child) => (typeof child === 'string' ? escapeXml(child) : writeNode(child, textSizes)))
    .join('');
  const start = [node.name, ...attributes.map(([name, value]) => `${name}="${escapeXml(value)}"`)].join(' ');
  return children === '' ? `<${start}/>` : `<${start}>${children}</${node.name}>`;
}

/**
 * Écrit le dessin en SVG autonome : ni feuille de style, ni script, ni couleur figée. Tout prend la couleur
 * du texte autour (`currentColor`), donc suit le thème clair ou sombre.
 * @param drawing Dessin rendu par `layoutScore`.
 * @param title Titre lu par un lecteur d'écran.
 * @param fontFamily Police des paroles.
 */
export function writeSvg(drawing: ScoreDrawing, title: string, fontFamily: string): string {
  const attributes = [
    'xmlns="http://www.w3.org/2000/svg"',
    'role="img"',
    `aria-label="${escapeXml(title)}"`,
    'fill="currentColor"',
    `font-family="${escapeXml(fontFamily)}"`,
  ];
  return `${writeNode(drawing.root, drawing.textSizes).replace('<svg', `<svg ${attributes.join(' ')}`)}\n`;
}
