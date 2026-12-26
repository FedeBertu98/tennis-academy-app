export type PersonName = { first: string; last: string };
/** full: "Marco Rossi"; short: "M. Rossi", da usare quando il nome intero non ci sta */
export type Label = { full: string; short: string };

/**
 * Nomi da stampare. Due persone con lo stesso cognome e la stessa iniziale
 * tengono più lettere ("Mar. Rossi", "Mat. Rossi"), così restano riconoscibili.
 */
export function nameLabels(people: Map<string, PersonName>) {
  const list = [...people].map(([id, p]) => ({ id, first: p.first.trim(), last: p.last.trim() }));
  const labels = new Map<string, Label>();
  for (const p of list) {
    const full = `${p.first} ${p.last}`.trim();
    if (!p.first || !p.last) {
      labels.set(p.id, { full, short: full });
      continue;
    }
    const letters = [...p.first];
    const start = (n: number) => letters.slice(0, n).join("").toLowerCase();
    const similar = list.filter((o) => o.id !== p.id && o.last.toLowerCase() === p.last.toLowerCase());
    let n = 1;
    while (n < letters.length && similar.some((o) => o.first.toLowerCase().startsWith(start(n)))) n++;
    labels.set(p.id, { full, short: n < letters.length ? `${letters.slice(0, n).join("").trim()}. ${p.last}` : full });
  }
  return labels;
}
