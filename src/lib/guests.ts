/** Limiti uguali ai controlli nel database (migration 28). */
export const GUEST_NAME_MAX = 60;
export const GUEST_LEVEL_MAX = 30;

/**
 * Nell'editor dell'orario un ospite sta nella stessa lista degli atleti: il prefisso distingue
 * il suo id numerico da quelli dei profili.
 */
export const guestKey = (id: number) => `ospite:${id}`;

/** Id dell'ospite, o null se la chiave è di un atleta. */
export function guestId(key: string) {
  const m = /^ospite:(\d+)$/.exec(key);
  return m ? Number(m[1]) : null;
}
