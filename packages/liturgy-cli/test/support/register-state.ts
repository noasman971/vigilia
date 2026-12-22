// États factices des entrées du registre, pour les tests du rendu des décisions : un titre « Décision à
// valider » ou « Décision en attente », ou l'absence de bloc, dépend de l'état de l'entrée. Une réponse
// du propriétaire change cet état : un test qui le figerait échouerait à chaque réponse. Ici, le rendu
// lit l'état donné par le test ; le moteur, lui, garde le vrai registre (option de la politique
// `current` comprise) : un test qui attend une option la fixe par `--policy` ou `--rubric`.
//
// Emploi, dans chaque fichier de tests (Vitest remonte `vi.mock` en tête du fichier) :
//   const forcedStates = vi.hoisted(() => new Map<string, RubricDecisionStatus>());
//   vi.mock('@vigilia/liturgy-engine', async (importOriginal) => {
//     const { overlayRegisterStates } = await import('./support/register-state.ts');
//     return overlayRegisterStates(await importOriginal(), forcedStates);
//   });
import type * as LiturgyEngine from '@vigilia/liturgy-engine';
import type { RubricDecisionStatus } from '@vigilia/liturgy-engine';

/**
 * Moteur dont `findRubricDecision` rend l'état donné pour les entrées de `states`, le vrai pour les autres.
 * @param engine Module du moteur, tel quel.
 * @param states État par identifiant ; lu à chaque appel, vide par défaut.
 */
export function overlayRegisterStates(
  engine: typeof LiturgyEngine,
  states: ReadonlyMap<string, RubricDecisionStatus>,
): typeof LiturgyEngine {
  return {
    ...engine,
    findRubricDecision: (id) => {
      const decision = engine.findRubricDecision(id);
      const status = states.get(id);
      return decision === null || status === undefined ? decision : { ...decision, status };
    },
  };
}
