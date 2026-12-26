import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import { translator, type Lang } from "@/lib/i18n";
import { SURFACE_LABEL, slotOf, type CourtSurface, type PublishedSession } from "@/lib/types";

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
  white: rgb(1, 1, 1),
};
const SURFACE: Record<CourtSurface, RGB> = { terra_rossa: hex("#d96c28"), cemento: hex("#7f8285") };

// A4 orizzontale
const W = 842;
const H = 595;
const M = 22;
const HEADER = 66;
const COURT_H = 19;
const PART_H = 15;
const FOOTER = 24;
const TIME_W = 38;
const MAX_COL = 210;
const MAX_SIZE = 12;
/** sotto questa misura è meglio dividere mattina e pomeriggio su due pagine */
const SPLIT_SIZE = 8;
const MIN_SIZE = 6.5;

// I file sono inclusi nel deploy da outputFileTracingIncludes (next.config.ts)
const asset = (name: string) => readFile(path.join(process.cwd(), "src/lib/schedule-pdf", name));

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const endOf = (s: PublishedSession) => (s.end ? toMin(s.end) : toMin(s.start) + 60);

type Block = { title: string; list: PublishedSession[]; from: number; slots: number };
type Row = { text: string; note?: string; muted?: boolean };
type Card = { rows: Row[]; coaches: string[] };
/** heights: altezza di ogni mezz'ora di ogni parte della giornata */
type Layout = { size: number; heights: number[][]; total: number };

/** Orario del giorno: una colonna per campo, ogni allenamento alto quanto dura. */
export async function schedulePdf(
  dayLabel: string,
  sessions: PublishedSession[],
  { lang = "it" as Lang, published = null as string | null } = {},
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
    return [{ title: t(slot === "mattina" ? "Mattina" : "Pomeriggio").toUpperCase(), list, from, slots: (to - from) / 30 }];
  });

  const noteSize = (size: number) => size * 0.82;
  const noteW = (note: string, size: number) => bold.widthOfTextAtSize(safe(note), noteSize(size)) + 6;

  /** Righe di un allenamento; una nota che non sta accanto al nome va a capo. */
  const cardOf = (s: PublishedSession, size: number): Card => {
    if (s.kind === "blocked") return { rows: [{ text: t("Occupato") }, ...(s.label ? [{ text: s.label }] : [])], coaches: [] };
    const rows: Row[] = s.label ? [{ text: s.label, muted: true }] : [];
    for (const a of s.athletes) {
      const note = a.note ? safe(a.note) : "";
      if (!note) rows.push({ text: a.name });
      else if (font.widthOfTextAtSize(safe(a.name), size) * 0.85 + noteW(note, size) + 3 <= textW) rows.push({ text: a.name, note });
      else rows.push({ text: a.name }, { text: "", note });
    }
    const names = s.coaches.map((c) => c.name);
    const joined = names.join(", ");
    const oneLine = bold.widthOfTextAtSize(safe(joined), size) * 0.85 <= textW;
    return { rows, coaches: !names.length ? [] : oneLine ? [joined] : names };
  };

  const lineH = (size: number) => size * 1.24;
  const timeH = (size: number) => size * 1.45;
  const coachH = (n: number, size: number) => (n ? n * lineH(size) + size * 0.3 : 0);
  const needed = (s: PublishedSession, size: number) => {
    const card = cardOf(s, size);
    return timeH(size) + card.rows.length * lineH(size) + coachH(card.coaches.length, size) + size * 0.5 + 3;
  };

  /** Posizione verticale di un orario dentro la parte di giornata. */
  const offset = (b: Block, heights: number[], min: number) => {
    const k = (min - b.from) / 30;
    const whole = Math.floor(k);
    return heights.slice(0, whole).reduce((a, h) => a + h, 0) + (k - whole) * (heights[whole] ?? 0);
  };

  /** Ogni mezz'ora parte uguale e cresce solo dove serve più spazio per i nomi. */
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

  const avail = H - HEADER - COURT_H - FOOTER;
  const widest = Math.max(1, ...sessions.flatMap((s) => s.athletes.map((a) => font.widthOfTextAtSize(safe(a.name), 1))));
  /** Il testo più grande con cui tutto sta nella pagina. */
  const best = (list: Block[]) => {
    const start = Math.max(SPLIT_SIZE, Math.min(MAX_SIZE, Math.floor((textW / widest) * 4) / 4));
    let layout = layoutAt(list, start);
    for (let size = start - 0.25; layout.total > avail && size >= MIN_SIZE; size -= 0.25) layout = layoutAt(list, size);
    // lo spazio che avanza si distribuisce, senza esagerare
    const parts = list.length * PART_H;
    const slots = layout.heights.flat().length;
    const target = Math.min(avail, Math.max(layout.total, parts + slots * 34));
    const grow = Math.max(1, (target - parts) / (layout.total - parts));
    return { ...layout, heights: layout.heights.map((hs) => hs.map((h) => h * grow)), total: parts + (layout.total - parts) * grow };
  };

  const together = best(blocks);
  const plan =
    blocks.length > 1 && (together.size < SPLIT_SIZE || together.total > avail + 0.5)
      ? blocks.map((b) => ({ list: [b], layout: best([b]) }))
      : [{ list: blocks, layout: together }];

  plan.forEach(({ list, layout }, i) => {
    // giornata eccezionalmente piena: pagina più alta, così nessun nome resta fuori
    const pageH = Math.max(H, HEADER + COURT_H + layout.total + FOOTER);
    const page = pdf.addPage([W, pageH]);
    let y = drawHeader(page, pageH);
    list.forEach((b, k) => {
      y = drawBlock(page, b, layout.heights[k], layout.size, y);
    });
    drawFooter(page, i + 1, plan.length);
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

  function drawHeader(page: PDFPage, pageH: number) {
    drawLogo(page, academyLogo, 44, pageH - 9, "left");
    drawLogo(page, clubLogo, 42, pageH - 10, "right");
    centered(page, dayLabel, bold, 25, W / 2, pageH - 33, W - 2 * M - 200, C.ink);
    const sub = published ? `${t("Orario allenamenti")}  ·  ${t("Pubblicato {when}", { when: published })}` : t("Orario allenamenti");
    centered(page, sub, font, 9.5, W / 2, pageH - 48, W - 2 * M - 200, C.muted);

    const y = pageH - HEADER;
    page.drawRectangle({ x: M, y: y + 3, width: W - 2 * M, height: 2, color: C.gold });
    courts.forEach((c, i) => {
      const x = left + TIME_W + i * colW;
      page.drawRectangle({ x: x + 1.5, y: y - COURT_H + 1, width: colW - 3, height: COURT_H - 1, color: SURFACE[c.surface] });
      centered(page, c.name.toUpperCase(), bold, 10.5, x + colW / 2, y - COURT_H + 6.5, colW - 10, C.white);
    });
    return y - COURT_H;
  }

  function drawBlock(page: PDFPage, b: Block, heights: number[], size: number, y: number) {
    page.drawRectangle({ x: left, y: y - PART_H + 2, width: tableW, height: PART_H - 4, color: C.ink });
    centered(page, b.title, bold, 8, left + tableW / 2, y - PART_H + 4.8, tableW, C.gold);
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
      centered(page, time, bold, size, cx, y - size * 1.07, textW, C.blockedText);
      const first = y - th - (h - th - rows.length * lh) / 2 - size;
      rows.forEach((r, i) => centered(page, r.text, i ? font : bold, size, cx, first - i * lh, textW, C.blockedText));
      return;
    }

    rounded(page, x, y, w, h, [3, 3], C.white);
    rounded(page, x, y, w, th, [3, 0], C.goldSoft);
    centered(page, time, bold, size, cx, y - size * 1.07, textW, C.ink);

    // nomi centrati nello spazio tra l'orario e l'allenatore
    const ch = coachH(coaches.length, size);
    const first = y - th - (h - th - ch - rows.length * lh) / 2 - size * 0.98;
    rows.forEach((r, i) => {
      const ty = first - i * lh;
      const nw = r.note ? noteW(r.note, size) : 0;
      const name = fit(r.text, font, size, textW - (nw ? nw + 3 : 0));
      const note = r.note ? fit(r.note, bold, noteSize(size), textW - 6) : null;
      const gap = name.text && note ? 3 : 0;
      const nameX = cx - (name.width + gap + (note ? note.width + 6 : 0)) / 2;
      if (name.text) page.drawText(name.text, { x: nameX, y: ty, size: name.size, font, color: r.muted ? C.muted : C.ink });
      if (!note) return;
      const nx = nameX + name.width + gap;
      rounded(page, nx, ty + size * 0.82, note.width + 6, size * 1.06, [2, 2], C.gold);
      page.drawText(note.text, { x: nx + 3, y: ty + size * 0.02, size: note.size, font: bold, color: C.ink });
    });

    if (ch) {
      rounded(page, x, y - h + ch, w, ch, [0, 3], C.coach);
      coaches.forEach((c, i) => centered(page, c, bold, size, cx, y - h + ch - size * 1.05 - i * lh, textW, C.ink));
    }
    rounded(page, x, y, w, h, [3, 3], undefined, C.border);
  }

  function drawFooter(page: PDFPage, n: number, tot: number) {
    const surfaces = [...new Set(courts.map((c) => c.surface))];
    const legend = surfaces.map((s) => ({ text: t(SURFACE_LABEL[s]), color: SURFACE[s] }));
    if (sessions.some((s) => s.kind === "blocked")) legend.push({ text: t("Occupato"), color: C.blocked });
    let x = left;
    for (const l of legend) {
      page.drawRectangle({ x, y: 10, width: 8, height: 8, color: l.color });
      page.drawText(l.text, { x: x + 11, y: 11, size: 8, font, color: C.muted });
      x += 11 + font.widthOfTextAtSize(l.text, 8) + 14;
    }
    if (tot < 2) return;
    const label = t("pagina {n}/{tot}", { n, tot });
    page.drawText(label, { x: left + tableW - font.widthOfTextAtSize(label, 8), y: 11, size: 8, font, color: C.muted });
  }
}
