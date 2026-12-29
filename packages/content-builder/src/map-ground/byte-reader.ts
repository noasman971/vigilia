/** Lecture des nombres à longueur variable, communs aux deux formats du fond de carte. Pur. */

export type ByteReader = {
  /** Place de la prochaine lecture. */
  at: number;
  readonly bytes: Uint8Array;
};

export const openBytes = (bytes: Uint8Array): ByteReader => ({ at: 0, bytes });

/** Un nombre : sept bits par octet, les plus petits d'abord. Multiplié et non décalé : les places du fichier dépassent 32 bits. */
export function readVarint(reader: ByteReader): number {
  let value = 0;
  let weight = 1;
  for (;;) {
    const byte = reader.bytes[reader.at++];
    if (byte === undefined) throw new Error('nombre coupé au milieu');
    value += (byte & 127) * weight;
    if (byte < 128) return value;
    weight *= 128;
  }
}
