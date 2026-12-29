// Coffre de l'examen et du cahier, en mémoire. Le vrai s'essaie à part (`device-vault.test.ts`, `diary-store.test.ts`).
import { DIARY_CONTENT, type DiarySecrets } from '../../src/companion/diary-secrets';
import type { EraseAnswer, Vault, VaultProtection, VaultReading } from '../../src/confession/vault-port';

export const diaryVault = {
  /** Ce que le coffre garde, tel qu'il le scellerait. */
  kept: null as string | null,
  /** Lecture en échec, à la place de ce qui est gardé. */
  failure: null as VaultReading<DiarySecrets> | null,
  writeFails: false,
  erasure: 'erased' as EraseAnswer,
  /** Ce que le coffre dit de lui-même, à l'écran seulement : il garde toujours en mémoire. */
  protection: 'phoneKey' as VaultProtection,
  reset(): void {
    const calm = { kept: null, failure: null, writeFails: false } as const;
    Object.assign(diaryVault, { ...calm, erasure: 'erased', protection: 'phoneKey' });
  },
};

export const createDiaryVault = (): Vault<DiarySecrets> => ({
  get protection() {
    return diaryVault.protection;
  },
  readLock: async () => 'unset',
  async open() {
    if (diaryVault.failure !== null) return diaryVault.failure;
    const notebook = diaryVault.kept === null ? null : DIARY_CONTENT.parse(diaryVault.kept);
    return notebook === null ? { state: 'empty' } : { state: 'readable', notebook, isKeyInOldBackups: false };
  },
  async seal(secrets) {
    if (diaryVault.writeFails) return { isKept: false, code: 'BASE_UNWRITTEN' };
    diaryVault.kept = DIARY_CONTENT.serialize(secrets);
    return { isKept: true };
  },
  setLock: async () => ({ isKept: true }),
  close: async () => {},
  async erase() {
    if (diaryVault.erasure === 'erased') Object.assign(diaryVault, { kept: null, failure: null });
    return diaryVault.erasure;
  },
});
