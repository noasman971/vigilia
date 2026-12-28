// L'image d'un verset envoyée par la feuille de partage : une copie au plus, dans le cache, et plus rien après le ménage.
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { removeSharedImages, shareImage } from '../src/device/share-image';

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined) }));

const folder = () => new Directory(Paths.cache, 'images');
const findImage = (name: string) => new File(folder(), name);

it('garde la seule image du dernier envoi, puis l’ôte', async () => {
  await shareImage('un.png', 'AAAA');
  await shareImage('deux.png', 'AAAA');
  expect(shareAsync).toHaveBeenCalledTimes(2);
  expect([findImage('un.png').exists, findImage('deux.png').exists]).toEqual([false, true]);
  removeSharedImages();
  expect(folder().exists).toBe(false);
});

it('sans image à ôter, ne fait rien', () => {
  removeSharedImages();
  expect(() => removeSharedImages()).not.toThrow();
});
