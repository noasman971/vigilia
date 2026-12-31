import { expect, it } from 'vitest';
import { orderCells, readDocumentLines } from '../src/document-text.ts';
import { exportTimes } from '../src/export-times.ts';
import { findMentions } from '../src/mention-finder.ts';
import { addSite } from '../src/site-links.ts';
import { Store } from '../src/store.ts';
import { visitSite } from '../src/visit.ts';
import { addPlace, openSite, OPTIONS, SATURDAY } from './fake-site.ts';

/** Un PDF d'une page, écrit à la main : chaque texte à sa place. */
function writeDocument(texts: readonly (readonly [left: number, base: number, text: string])[]): Uint8Array {
  const stream = texts
    .map(([left, base, text]) => `BT /F1 12 Tf ${left} ${base} Td (${text}) Tj ET`)
    .join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ];
  let text = '%PDF-1.4\n';
  const offsets = objects.map((object, at) => {
    const offset = text.length;
    text += `${at + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  const start = text.length;
  text += `xref\n0 6\n0000000000 65535 f \n${offsets.join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new Uint8Array(Buffer.from(text, 'latin1'));
}

const BULLETIN = writeDocument([
  [50, 700, 'Confessions'],
  [50, 684, 'Samedi de 16h a 17h'],
  [330, 700, 'Bureau'],
  [330, 684, 'Lundi de 9h a 12h'],
]);

it('lit un bulletin en deux colonnes sans les mélanger', async () => {
  const lines = await readDocumentLines(BULLETIN);
  expect(lines.map(({ text }) => text)).toEqual([
    '',
    'Confessions',
    'Samedi de 16h a 17h',
    '',
    'Bureau',
    'Lundi de 9h a 12h',
  ]);
  expect(findMentions(lines).map(({ rules }) => rules)).toEqual([[[SATURDAY, 960, 1020, 0]]]);
});

it('réunit les morceaux d’une même ligne', () => {
  const piece = (str: string, left: number, width: number) => ({
    str,
    width,
    height: 12,
    transform: [12, 0, 0, 12, left, 700],
  });
  expect(orderCells([piece('Samedi', 50, 40), piece('16h', 94, 20)]).map(({ text }) => text)).toEqual([
    '',
    'Samedi 16h',
  ]);
});

it('un document illisible ne donne rien, sans arrêter la visite', async () => {
  expect(await readDocumentLines(new Uint8Array([1, 2, 3]))).toEqual([]);
});

it('le bulletin du site donne l’horaire, jusqu’au bulletin suivant', async () => {
  const site = await openSite({ '/': '<a href="/bulletin-1.pdf">Bulletin</a>', '/bulletin-1.pdf': BULLETIN });
  const store = new Store(':memory:');
  addPlace(store, 'x');
  addSite(store, 'x', `${site.base}/`);
  store.run('UPDATE sites SET pause = 0');
  await visitSite(store, site.host, OPTIONS);
  expect(exportTimes(store).churches[0]?.rules).toEqual([[SATURDAY, 960, 1020, 0]]);
  site.pages['/'] = '<a href="/bulletin-2.pdf">Bulletin</a>';
  site.pages['/bulletin-2.pdf'] = writeDocument([[50, 700, 'Bonne semaine']]);
  await visitSite(store, site.host, OPTIONS);
  expect(exportTimes(store).churches).toEqual([]);
});
