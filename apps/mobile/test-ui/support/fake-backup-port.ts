// Feuille de partage, choix d'un dossier et choix d'un fichier simulés. Le reste de la sauvegarde est le vrai code.
import type { BackupPort } from '../../src/backup/backup-port';

/** Ce que la personne choisit dans la liste des fichiers. `Error` : le téléphone ne peut pas l'ouvrir. */
export type FileChoice = string | Error | null;

export class FakeBackupPort implements BackupPort {
  /** Faux : un iPhone, où seule la feuille de partage garde un fichier. */
  canSave = true;
  /** Fichier écrit dans le dossier choisi. */
  saved: { readonly name: string; readonly text: string } | null = null;
  /** Faux : la personne ferme le choix du dossier sans choisir. */
  choosesFolder = true;
  /** Copie laissée dans le cache de l'app. */
  copy: { readonly name: string; readonly text: string } | null = null;
  choice: FileChoice = null;
  /** Panne du téléphone, à l'écriture, au partage et à l'effacement de la copie. */
  failure: Error | null = null;
  /** Feuilles de partage ouvertes. */
  sheetCount = 0;
  /** Ferme la feuille de partage. Avant, le partage attend, comme sur un téléphone. */
  closeSheet: () => void = () => undefined;

  async save(name: string, text: string): Promise<boolean> {
    if (this.failure !== null) throw this.failure;
    if (this.choosesFolder) this.saved = { name, text };
    return this.choosesFolder;
  }

  async share(name: string, text: string): Promise<void> {
    if (this.failure !== null) throw this.failure;
    this.copy = { name, text };
    this.sheetCount += 1;
    await new Promise<void>((resolve) => {
      this.closeSheet = resolve;
    });
  }

  async pick() {
    const { choice } = this;
    if (choice === null) return null;
    return {
      byteCount: null,
      readText: async () => {
        if (choice instanceof Error) throw choice;
        return choice;
      },
      discardCopy: () => undefined,
    };
  }

  removeCopies(): void {
    if (this.failure !== null) throw this.failure;
    this.copy = null;
  }

  /** Téléphone neuf. */
  reset(): void {
    Object.assign(this, new FakeBackupPort());
  }
}
