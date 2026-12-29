import type { DioceseLimits } from '@vigilia/content-schema';
import { findPosition } from '../device/position-port';
import { findDiocese } from './find-diocese';

export type DioceseAnswer =
  | { readonly status: 'found'; readonly dioceseId: string }
  /** Position trouvée, hors des diocèses connus. */
  | { readonly status: 'outside' }
  | { readonly status: 'refused' | 'unavailable' };

/** Demande la position, et n'en garde que le diocèse : la position elle-même n'est ni gardée ni envoyée. */
export async function locateDiocese(limits: DioceseLimits): Promise<DioceseAnswer> {
  const answer = await findPosition();
  if (answer.status !== 'found') return answer;
  const dioceseId = findDiocese(limits, answer);
  return dioceseId === null ? { status: 'outside' } : { status: 'found', dioceseId };
}
