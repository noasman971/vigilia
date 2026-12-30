// Script « verifier-droits » (le nom npm est imposé par la spécification) :
// npm run verifier-droits (à la racine), en local et en CI.
// Échoue (code 1) au moindre problème de droits ; code 2 si le contrôle n'a pas pu se faire.
import { describeError } from './errors.ts';
import { REPOSITORY_ROOT } from './paths.ts';
import { verifyRights, type RightsVerificationReport } from './rights-verification.ts';

function describeSummary(report: RightsVerificationReport): string {
  const publicDatabase =
    report.publicTextCount === null
      ? 'base publique non construite'
      : `base publique : ${report.publicTextCount} textes contrôlés, dont ${report.languageCheckedTextCount ?? 0} par le contrôle de langue, ${report.languageCheckedTitleCount ?? 0} titres du calendrier et ${report.temporalSubstitutionCount ?? 0} remplacements du temporal`;
  const library =
    report.publicLibrary === null
      ? 'bibliothèque publique non construite'
      : `bibliothèque publique : ${report.publicLibrary.verseCount} versets et ${report.publicLibrary.documentCount} document(s) contrôlés`;
  const books =
    report.publicBooks === null
      ? 'livres publics non construits'
      : `livres publics : ${report.publicBooks.documentCount} document(s) contrôlés`;
  const dependencies =
    report.dependencyCount === null
      ? 'pas de package-lock.json'
      : `${report.dependencyCount} licence(s) de dépendances npm contrôlée(s)`;
  return (
    `${report.sourceCount} fiche(s) de source, ${report.declaredAssetCount} actif(s) déclaré(s), ` +
    `${report.checkedFileCount} fichier(s) contrôlé(s), ${publicDatabase}, ${library}, ${books}, ${dependencies}.`
  );
}

try {
  const report = verifyRights(REPOSITORY_ROOT);
  if (report.problems.length > 0) {
    console.error(`verifier-droits : ${report.problems.length} problème(s) à corriger.`);
    for (const problem of report.problems) console.error(`- ${problem}`);
    process.exitCode = 1;
  } else {
    console.log(`verifier-droits : aucun problème. ${describeSummary(report)}`);
  }
} catch (error) {
  console.error(`verifier-droits n'a pas pu finir : ${describeError(error)}`);
  process.exitCode = 2;
}
