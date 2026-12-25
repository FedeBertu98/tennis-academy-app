/** Controllo di base sul formato di un indirizzo email. */
export function isEmail(v: string) {
  return /^\S+@\S+\.\S+$/.test(v);
}
