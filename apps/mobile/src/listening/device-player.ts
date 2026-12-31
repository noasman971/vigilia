/** La lecture à voix haute de l'app, avec la voix de ce téléphone. */
import { speechPort } from '../device/speech-port';
import { ListeningPlayer } from './player';

export const listeningPlayer = new ListeningPlayer(speechPort, {
  wait: (run, ms) => setTimeout(run, ms),
  cancel: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
});
