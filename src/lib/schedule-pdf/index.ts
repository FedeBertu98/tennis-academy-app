import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import { translator, type Lang } from "@/lib/i18n";
import { STANDARD_SURFACES, surfaceColor, surfaceName } from "@/lib/surfaces";
import { slotOf, type PublishedSession, type Slot } from "@/lib/types";
import { nameLabels, type Label, type PersonName } from "./names";

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const C = {
  ink: hex("#1a1a1a"),
  gold: hex("#e7bf41"),
  goldSoft: hex("#faf0d0"),
  muted: hex("#6b6b6b"),
  line: hex("#d9d9d9"),
  border: hex("#b8b8b8"),
  coach: hex("#efefef"),
  blocked: hex("#f3c6ef"),
  blockedText: hex("#7a1f72"),
  cancelled: hex("#b42318"),
  cancelledSoft: hex("#fbe4e2"),
  cancelledFill: hex("#f6f6f6"),
  white: rgb(1, 1, 1),
};

// A4 orizzontale
const W = 842;
const H = 595;
const M = 22;
const HEADER = 61;
const COURT_H = 26;
const PART_H = 13;
const FOOTER = 10;
/** striscia che rimanda all'altra pagina */
const NOTICE_H = 24;
const TIME_W = 38;
const MAX_COL = 210;
const MAX_SIZE = 12;
/** sotto questa misura mezz'ore non più uguali e, se non basta, mattina e pomeriggio su due pagine */
const EVEN_SIZE = 7.5;
/** per far entrare i nomi più lunghi il testo non scende sotto questa misura: piuttosto si abbreviano */
const BASE_SIZE = 9.5;
const MIN_SIZE = 6.5;

// I file sono inclusi nel deploy da outputFileTracingIncludes (next.config.ts)
const asset = (name: string) => readFile(path.join(process.cwd(), "src/lib/schedule-pdf", name));

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const endOf = (s: PublishedSession) => (s.end ? toMin(s.end) : toMin(s.start) + 60);

type Block = { slot: Slot; title: string; list: PublishedSession[]; from: number; slots: number };
type Row = { text: string; note?: string; muted?: boolean; /** scritta "Annullato" */ alert?: boolean };
type Card = { rows: Row[]; coaches: string[] };
/** heights: altezza di ogni mezz'ora di ogni parte della giornata */
type Layout = { size: number; heights: number[][]; total: number };

/** Orario del giorno: una colonna per campo, ogni allenamento alto quanto dura. */
export async function schedulePdf(
  dayLabel: string,
  sessions: PublishedSession[],
  { lang = "it" as Lang, published = null as string | null, people = new Map<string, PersonName>(), surfaces = STANDARD_SURFACES } = {},
) {
  const t = translator(lang);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(t("Orario {day}", { day: dayLabel }));
  const [regularBytes, boldBytes, academyBytes, clubBytes] = await Promise.all(
    ["SairaSemiCondensed-Medium.ttf", "SairaSemiCondensed-Bold.ttf", "logo-academy.png", "logo-club.png"].map(asset),
  );
  const font = await pdf.embedFont(regularBytes, { subset: true });
  const bold = await pdf.embedFont(boldBytes, { subset: true });
  const academyLogo = await pdf.embedPng(academyBytes);
  const clubLogo = await pdf.embedPng(clubBytes);

  // emoji e alfabeti che il font non ha: li togliamo invece di stampare quadratini
  const known = new Set(font.getCharacterSet());
  const safe = (s: string) => [...s.normalize("NFC")].filter((c) => known.has(c.codePointAt(0)!)).join("").trim();

  /** Testo che entra nella larghezza: prima si stringe un po', poi si tronca. */
  const fit = (text: string, f: PDFFont, size: number, width: number) => {
    const full = safe(text);
    const w = f.widthOfTextAtSize(full, size);
    if (w <= width) return { text: full, size, width: w };
    const small = Math.max(size * 0.8, (size * width) / w);
    let cut = full;
    while (cut.length > 1 && f.widthOfTextAtSize(cut === full ? cut : `${cut}…`, small) > width + 0.01) cut = cut.slice(0, -1).trimEnd();
    const out = cut === full ? full : `${cut}…`;
    return { text: out, size: small, width: f.widthOfTextAtSize(out, small) };
  };

  const courts = [...new Map(sessions.map((s) => [s.court.id, s.court])).values()];
  const colW = Math.min(MAX_COL, (W - 2 * M - TIME_W) / Math.max(1, courts.length));
  const tableW = TIME_W + colW * courts.length;
  const left = (W - tableW) / 2;
  const textW = colW - 11;

  const blocks: Block[] = (["mattina", "pomeriggio"] as const).flatMap((slot) => {
    const list = sessions.filter((s) => slotOf(s.start) === slot);
    if (!list.length) return [];
    const from = Math.floor(Math.min(...list.map((s) => toMin(s.start))) / 30) * 30;
    const to = Math.ceil(Math.max(...list.map(endOf)) / 30) * 30;
    return [{ slot, title: t(slot === "mattina" ? "Mattina" : "Pomeriggio"), list, from, slots: (to - from) / 30 }];
  });

  // senza nome e cognome separati si usa il nome salvato nell'orario
  const labels = nameLabels(people);
  const labelOf = (p: { id: string; name: string }): Label => labels.get(p.id) ?? { full: p.name, short: p.name };

  const noteSize = (size: number) => size * 0.82;
  const noteW = (note: string, size: number) => bold.widthOfTextAtSize(safe(note), noteSize(size)) + 6;

  /** Righe di un allenamento; una nota che non sta accanto al nome va a capo. */
  const cardOf = (s: PublishedSession, size: number): Card => {
    if (s.kind === "blocked") return { rows: [{ text: t("Occupato") }, ...(s.label ? [{ text: s.label }] : [])], coaches: [] };
    const rows: Row[] = s.cancelled ? [{ text: "", note: t("Annullato").toUpperCase(), alert: true }] : [];
    if (s.label) rows.push({ text: s.label, muted: true });
    const fits = (text: string, f: PDFFont, width = textW) => f.widthOfTextAtSize(safe(text), size) <= width;
    const guests = (s.guests ?? []).map((g) => ({ full: g.name, short: g.name, note: [t("ospite"), g.note].filter(Boolean).join(" · ") }));
    for (const a of [...s.athletes.map((a) => ({ ...labelOf(a), note: a.note })), ...guests]) {
      const { full, short } = a;
      const name = fits(full, font) ? full : short;
      const note = a.note ? safe(a.note) : "";
      if (!note) {
        rows.push({ text: name });
        continue;
      }
      const beside = [full, short].find((n) => fits(n, font, textW - noteW(note, size) - 3));
      if (beside) rows.push({ text: beside, note });
      else rows.push({ text: name }, { text: "", note });
    }
    const names = s.coaches.map(labelOf);
    const together = [names.map((n) => n.full).join(", "), names.map((n) => n.short).join(", ")].find((n) => fits(n, bold));
    return { rows, coaches: !names.length ? [] : together ? [together] : names.map((n) => (fits(n.full, bold) ? n.full : n.short)) };
  };

  // misure strette quanto basta: il caso tipico è 4 atleti più allenatori in un'ora e mezza
  const lineH = (size: number) => size * 1.17;
  const timeH = (size: number) => size * 1.36;
  const coachH = (n: number, size: number) => (n ? n * lineH(size) + size * 0.2 : 0);
  const needed = (s: PublishedSession, size: number) => {
    const card = cardOf(s, size);
    return timeH(size) + card.rows.length * lineH(size) + coachH(card.coaches.length, size) + size * 0.35 + 2;
  };

  /** Posizione verticale di un orario dentro la parte di giornata. */
  const offset = (b: Block, heights: number[], min: number) => {
    const k = (min - b.from) / 30;
    const whole = Math.floor(k);
    return heights.slice(0, whole).reduce((a, h) => a + h, 0) + (k - whole) * (heights[whole] ?? 0);
  };

  /** Mezz'ore tutte uguali: a pari durata, riquadri della stessa altezza. */
  const evenLayoutAt = (list: Block[], size: number): Layout => {
    const h = Math.max(11, size * 1.3, ...list.flatMap((b) => b.list.map((s) => (needed(s, size) * 30) / Math.max(1, endOf(s) - toMin(s.start)))));
    const heights = list.map((b) => Array.from({ length: b.slots }, () => h));
    return { size, heights, total: h * heights.flat().length + list.length * PART_H };
  };

  /** Nelle giornate piene ogni mezz'ora cresce solo dove serve più spazio per i nomi. */
  const layoutAt = (list: Block[], size: number): Layout => {
    const heights = list.map((b) => {
      const hs = Array.from({ length: b.slots }, () => Math.max(11, size * 1.3));
      for (const s of [...b.list].sort((x, y) => endOf(x) - endOf(y))) {
        const from = toMin(s.start);
        const have = offset(b, hs, endOf(s)) - offset(b, hs, from);
        const factor = needed(s, size) / Math.max(have, 1);
        if (factor <= 1) continue;
        for (let i = Math.floor((from - b.from) / 30); i < (endOf(s) - b.from) / 30; i++) hs[i] *= factor;
      }
      return hs;
    });
    return { size, heights, total: heights.flat().reduce((a, h) => a + h, 0) + list.length * PART_H };
  };

  const widest = Math.max(1, ...sessions.flatMap((s) => [...s.athletes.map((a) => labelOf(a).full), ...(s.guests ?? []).map((g) => g.name)].map((n) => font.widthOfTextAtSize(safe(n), 1))));
  /** Il testo più grande con cui tutto sta nella pagina. */
  const best = (list: Block[], avail: number) => {
    const start = Math.max(BASE_SIZE, Math.min(MAX_SIZE, Math.floor((textW / widest) * 4) / 4));
    const largest = (at: typeof layoutAt, min: number) => {
      let l = at(list, start);
      for (let size = start - 0.25; l.total > avail && size >= min; size -= 0.25) l = at(list, size);
      return l;
    };
    const even = largest(evenLayoutAt, EVEN_SIZE);
    const layout = even.total <= avail ? even : largest(layoutAt, MIN_SIZE);
    // lo spazio che avanza si distribuisce, senza esagerare
    const parts = list.length * PART_H;
    const slots = layout.heights.flat().length;
    const target = Math.min(avail, Math.max(layout.total, parts + slots * 34));
    const grow = Math.max(1, (target - parts) / (layout.total - parts));
    return { ...layout, heights: layout.heights.map((hs) => hs.map((h) => h * grow)), total: parts + (layout.total - parts) * grow };
  };

  const avail = H - HEADER - COURT_H - FOOTER;
  const together = best(blocks, avail);
  const plan =
    blocks.length > 1 && (together.size < EVEN_SIZE || together.total > avail + 0.5)
      ? blocks.map((b) => ({ list: [b], layout: best([b], avail - NOTICE_H) }))
      : [{ list: blocks, layout: together }];

  const split = plan.length > 1;
  plan.forEach(({ list, layout }, i) => {
    // giornata eccezionalmente piena: pagina più alta, così nessun nome resta fuori
    const pageH = Math.max(H, HEADER + COURT_H + layout.total + FOOTER + (split ? NOTICE_H : 0));
    const page = pdf.addPage([W, pageH]);
    let y = drawHeader(page, pageH, split ? `${dayLabel} · ${list[0].title}` : dayLabel);
    list.forEach((b, k) => {
      y = drawBlock(page, b, layout.heights[k], layout.size, y);
    });
    if (split) {
      page.drawRectangle({ x: left, y: y - NOTICE_H, width: tableW, height: NOTICE_H - 5, color: C.gold });
      const text = t(i === 0 ? "Il pomeriggio è a pagina 2" : "La mattina è a pagina 1");
      centered(page, text, bold, 12, left + tableW / 2, y - NOTICE_H + 5.5, tableW, C.ink);
    }
  });
  return pdf.save();

  function centered(page: PDFPage, text: string, f: PDFFont, size: number, cx: number, y: number, width: number, color: RGB) {
    const r = fit(text, f, size, width);
    page.drawText(r.text, { x: cx - r.width / 2, y, size: r.size, font: f, color });
  }

  /** Rettangolo con angoli arrotondati; (x, y) è l'angolo in alto a sinistra. */
  function rounded(page: PDFPage, x: number, y: number, w: number, h: number, [top, bottom]: [number, number], color?: RGB, border?: RGB) {
    const d =
      `M ${top} 0 H ${w - top} Q ${w} 0 ${w} ${top} V ${h - bottom} Q ${w} ${h} ${w - bottom} ${h} ` +
      `H ${bottom} Q 0 ${h} 0 ${h - bottom} V ${top} Q 0 0 ${top} 0 Z`;
    page.drawSvgPath(d, { x, y, color, borderColor: border, borderWidth: border ? 0.7 : undefined });
  }

  function drawLogo(page: PDFPage, img: PDFImage, height: number, top: number, side: "left" | "right") {
    const width = (img.width / img.height) * height;
    page.drawImage(img, { x: side === "left" ? M : W - M - width, y: top - height, width, height });
  }

  function drawHeader(page: PDFPage, pageH: number, title: string) {
    drawLogo(page, academyLogo, 44, pageH - 7, "left");
    drawLogo(page, clubLogo, 42, pageH - 8, "right");
    centered(page, title, bold, 25, W / 2, pageH - 31, W - 2 * M - 200, C.ink);
    const sub = published ? `${t("Orario allenamenti")}  ·  ${t("Pubblicato {when}", { when: published })}` : t("Orario allenamenti");
    centered(page, sub, font, 9.5, W / 2, pageH - 46, W - 2 * M - 200, C.muted);

    const y = pageH - HEADER;
    page.drawRectangle({ x: M, y: y + 3, width: W - 2 * M, height: 2, color: C.gold });
    courts.forEach((c, i) => {
      const x = left + TIME_W + i * colW;
      page.drawRectangle({ x: x + 1.5, y: y - COURT_H + 1, width: colW - 3, height: COURT_H - 1, color: hex(surfaceColor(surfaces, c.surface, "pdf")) });
      centered(page, c.name.toUpperCase(), bold, 10.5, x + colW / 2, y - 11, colW - 10, C.white);
      centered(page, surfaceName(surfaces, c.surface, t), font, 8.5, x + colW / 2, y - 21.5, colW - 10, C.white);
    });
    return y - COURT_H;
  }

  function drawBlock(page: PDFPage, b: Block, heights: number[], size: number, y: number) {
    page.drawRectangle({ x: left, y: y - PART_H + 2, width: tableW, height: PART_H - 3, color: C.ink });
    centered(page, b.title.toUpperCase(), bold, 8, left + tableW / 2, y - PART_H + 4.2, tableW, C.gold);
    const top = y - PART_H;

    for (let i = 0; i < b.slots; i++) {
      const min = b.from + i * 30;
      const ly = top - offset(b, heights, min);
      const full = min % 60 === 0;
      if (i > 0)
        page.drawLine({ start: { x: left, y: ly }, end: { x: left + tableW, y: ly }, thickness: full ? 0.6 : 0.4, color: C.line, dashArray: full ? undefined : [2, 2] });
      page.drawText(fmt(min), { x: left + 3, y: ly - 9.5, size: 8.5, font, color: C.muted });
    }

    for (const s of b.list) {
      const x = left + TIME_W + courts.findIndex((c) => c.id === s.court.id) * colW + 1.5;
      const y1 = top - offset(b, heights, toMin(s.start)) - 1;
      const y2 = top - offset(b, heights, endOf(s)) + 1;
      drawCard(page, s, size, x, y1, colW - 3, y1 - y2);
    }
    return top - heights.reduce((a, h) => a + h, 0);
  }

  function drawCard(page: PDFPage, s: PublishedSession, size: number, x: number, y: number, w: number, h: number) {
    const { rows, coaches } = cardOf(s, size);
    const time = s.end ? `${s.start} – ${s.end}` : s.start;
    const lh = lineH(size);
    const th = timeH(size);
    const cx = x + w / 2;

    if (s.kind === "blocked") {
      rounded(page, x, y, w, h, [3, 3], C.blocked, C.blockedText);
      centered(page, time, bold, size, cx, y - size * 1.03, textW, C.blockedText);
      const first = y - th - (h - th - rows.length * lh) / 2 - size;
      rows.forEach((r, i) => centered(page, r.text, i ? font : bold, size, cx, first - i * lh, textW, C.blockedText));
      return;
    }

    const ink = s.cancelled ? C.muted : C.ink;
    rounded(page, x, y, w, h, [3, 3], s.cancelled ? C.cancelledFill : C.white);
    rounded(page, x, y, w, th, [3, 0], s.cancelled ? C.cancelledSoft : C.goldSoft);
    centered(page, time, bold, size, cx, y - size * 1.03, textW, ink);

    // nomi centrati nello spazio tra l'orario e l'allenatore
    const ch = coachH(coaches.length, size);
    const first = y - th - (h - th - ch - rows.length * lh) / 2 - size * 0.94;
    rows.forEach((r, i) => {
      const ty = first - i * lh;
      const nw = r.note ? noteW(r.note, size) : 0;
      const name = fit(r.text, font, size, textW - (nw ? nw + 3 : 0));
      const note = r.note ? fit(r.note, bold, noteSize(size), textW - 6) : null;
      const gap = name.text && note ? 3 : 0;
      const nameX = cx - (name.width + gap + (note ? note.width + 6 : 0)) / 2;
      if (name.text) page.drawText(name.text, { x: nameX, y: ty, size: name.size, font, color: r.muted ? C.muted : ink });
      if (!note) return;
      const nx = nameX + name.width + gap;
      rounded(page, nx, ty + size * 0.82, note.width + 6, size * 1.06, [2, 2], r.alert ? C.cancelled : C.gold);
      page.drawText(note.text, { x: nx + 3, y: ty + size * 0.02, size: note.size, font: bold, color: r.alert ? C.white : C.ink });
    });

    if (ch) {
      rounded(page, x, y - h + ch, w, ch, [0, 3], C.coach);
      coaches.forEach((c, i) => centered(page, c, bold, size, cx, y - h + ch - size * 1.02 - i * lh, textW, ink));
    }
    rounded(page, x, y, w, h, [3, 3], undefined, C.border);
  }
}
