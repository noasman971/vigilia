// Fichier choisi par la personne : trop grand, il n'est pas lu ; sa copie part toujours.
import { describe, expect, test, vi } from 'vitest';
import { formatBackup, MAX_BACKUP_BYTES } from '../../src/backup/backup-file.ts';
import { readPickedBackup } from '../../src/backup/read-picked-backup.ts';
import { readNovenas } from '../../src/devotions/stored-novenas.ts';
import { CONTENT } from './backup-content.ts';

const pick = (readText: () => Promise<string>, byteCount: number | null = null) => {
  const file = { byteCount, readText: vi.fn(readText), discardCopy: vi.fn() };
  return { file, reading: readPickedBackup(file, readNovenas) };
};

describe('readPickedBackup', () => {
  test('une vraie sauvegarde se lit, que sa taille soit connue ou non', async () => {
    const text = formatBackup(CONTENT, '2026-12-25');
    for (const byteCount of [text.length, null]) {
      const { file, reading } = pick(async () => text, byteCount);
      expect(await reading).toMatchObject({ kind: 'ready', content: CONTENT });
      expect(file.discardCopy).toHaveBeenCalledOnce();
    }
  });

  test('trop grand : refusé sans être lu', async () => {
    const { file, reading } = pick(async () => '', MAX_BACKUP_BYTES + 1);
    expect(await reading).toEqual({ kind: 'refused', reason: 'too-large' });
    expect(file.readText).not.toHaveBeenCalled();
    expect(file.discardCopy).toHaveBeenCalledOnce();
  });

  test('impossible à ouvrir : l’erreur passe, sans dire que le fichier est mauvais', async () => {
    const { file, reading } = pick(async () => Promise.reject(new Error('hors ligne')));
    await expect(reading).rejects.toThrow('hors ligne');
    expect(file.discardCopy).toHaveBeenCalledOnce();
  });
});
