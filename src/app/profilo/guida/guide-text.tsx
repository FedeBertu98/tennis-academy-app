/** Testo di un argomento della guida: paragrafi, "- " elenchi, "1. " passaggi, **grassetto**. */
export function GuideText({ text }: { text: string }) {
  return <div className="space-y-3 text-sm leading-relaxed text-stone-700">{groups(text).map(render)}</div>;
}

type Group = { kind: "p" | "ul" | "ol"; lines: string[] };

const MARKERS = [["- ", "ul"], ["1. ", "ol"]] as const;

function groups(text: string): Group[] {
  const out: Group[] = [];
  let newGroup = true;
  for (const line of text.split("\n")) {
    if (!line.trim()) {
      newGroup = true;
      continue;
    }
    const [mark, kind] = MARKERS.find(([m]) => line.startsWith(m)) ?? ["", "p" as const];
    const last = out.at(-1);
    const content = line.slice(mark.length);
    if (!newGroup && last && last.kind === kind && kind !== "p") last.lines.push(content);
    else out.push({ kind, lines: [content] });
    newGroup = false;
  }
  return out;
}

function render({ kind, lines }: Group, i: number) {
  if (kind === "p") return <p key={i}><Inline text={lines[0]} /></p>;
  const List = kind;
  return (
    <List key={i} className={`space-y-1.5 pl-5 ${kind === "ol" ? "list-decimal" : "list-disc"}`}>
      {lines.map((line, j) => <li key={j} className="pl-1"><Inline text={line} /></li>)}
    </List>
  );
}

function Inline({ text }: { text: string }) {
  return text
    .split("**")
    .map((part, i) => (i % 2 ? <strong key={i} className="font-semibold text-stone-900">{part}</strong> : part));
}
