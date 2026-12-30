/** Testi con **grassetto** e [collegamenti](https://…). La prima cella di ogni riga fa da titolo sul telefono. */
export type Block =
  | { kind: "p"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] };

export type PrivacySection = { id: string; title: string; blocks: Block[] };
export type PrivacyText = { intro: string; sections: PrivacySection[] };

export const p = (text: string): Block => ({ kind: "p", text });
export const list = (...items: string[]): Block => ({ kind: "list", items });
export const table = (head: string[], ...rows: string[][]): Block => ({ kind: "table", head, rows });
