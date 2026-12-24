import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { translator, type Lang, type Translate } from "@/lib/i18n";
import { slotOf, type PublishedSession } from "@/lib/types";

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const C = {
  ink: hex("#1a1a1a"),
  gold: hex("#e7bf41"),
  text: hex("#1a1a1a"),
  muted: hex("#777777"),
  line: hex("#d1d1d1"),
  clay: hex("#e07b39"),
  hard: hex("#9a9c9e"),
  part: hex("#f6e5b0"),
  blocked: hex("#f3c6ef"),
  blockedText: hex("#7a1f72"),
  time: hex("#a3241a"),
  white: rgb(1, 1, 1),
  timeBox: hex("#fcf5de"),
  timeBoxBorder: hex("#c0993a"),
};

// I font standard del PDF supportano solo l'alfabeto latino: togliamo emoji e simboli strani
function safe(s: string) {
  return s
    .normalize("NFC")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E\xA0-\xFF–—€…•]/g, "");
}

function fit(text: string, font: PDFFont, size: number, width: number) {
  let t = safe(text);
  if (font.widthOfTextAtSize(t, size) <= width) return t;
  while (t.length > 1 && font.widthOfTextAtSize(t + "…", size) > width) t = t.slice(0, -1);
  return t + "…";
}

type Line = { text: string; bold?: boolean; color?: ReturnType<typeof rgb>; box?: boolean; gap?: boolean };

function cellLines(list: PublishedSession[], t: Translate): { lines: Line[]; blocked: boolean } {
  const lines: Line[] = [];
  list.forEach((s, i) => {
    if (i > 0) lines.push({ text: "", gap: true });
    if (s.kind === "blocked") {
      if (list.length > 1) lines.push({ text: s.end ? `${s.start} – ${s.end}` : s.start, bold: true, box: true });
      lines.push({ text: `${t("Occupato")}${s.label ? ` · ${s.label}` : ""}`, bold: true, color: C.blockedText });
      return;
    }
    lines.push({ text: s.end ? `${s.start} – ${s.end}` : s.start, bold: true, box: true });
    if (s.label) lines.push({ text: s.label, color: C.muted });
    for (const a of s.athletes) lines.push({ text: a.note ? `${a.name}  (${a.note})` : a.name });
    if (s.coaches.length) lines.push({ text: s.coaches.map((c) => c.name).join(", "), bold: true });
  });
  return { lines, blocked: list.length > 0 && list.every((x) => x.kind === "blocked") };
}

/**
 * mode "grid": righe per orario di inizio (come il foglio cartaceo).
 * mode "stack": ogni campo è una colonna con gli allenamenti impilati, senza caselle vuote.
 * mode "timeline": riferimento laterale ogni mezz'ora, caselle alte quanto la durata.
 */
export async function schedulePdf(
  dayLabel: string,
  sessions: PublishedSession[],
  { academy = "Galimberti Tennis Academy", mode = "grid" as "grid" | "stack" | "timeline", lang = "it" as Lang } = {},
) {
  const tr = translator(lang);
  const partTitle = { mattina: tr("Mattina").toUpperCase(), pomeriggio: tr("Pomeriggio").toUpperCase() };
  const pdf = await PDFDocument.create();
  pdf.setTitle(tr("Orario {day}", { day: dayLabel }));
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const W = 842,
    H = 595,
    M = 24; // A4 orizzontale
  const courts = [...new Map(sessions.map((s) => [s.court.id, s.court])).values()];
  const starts = [...new Set(sessions.map((s) => s.start))].sort();
  const parts = [
    { title: partTitle.mattina, rows: starts.filter((t) => slotOf(t) === "mattina") },
    { title: partTitle.pomeriggio, rows: starts.filter((t) => slotOf(t) === "pomeriggio") },
  ].filter((p) => p.rows.length);

  const timeW = mode === "stack" ? 0 : mode === "timeline" ? 36 : 44;
  const colW = courts.length ? (W - 2 * M - timeW) / courts.length : 0;

  // righe con le relative altezze, per capire se serve rimpicciolire
  const build = (size: number) => {
    const lh = size * 1.25;
    const out: ({ kind: "part"; title: string; h: number } | { kind: "row"; t: string; h: number; cells: ReturnType<typeof cellLines>[] })[] = [];
    for (const p of parts) {
      out.push({ kind: "part", title: p.title, h: size + 8 });
      if (mode === "stack") {
        const cells = courts.map((c) =>
          cellLines(sessions.filter((s) => s.court.id === c.id && p.rows.includes(s.start)).sort((a, b) => a.start.localeCompare(b.start)), tr),
        );
        const n = Math.max(1, ...cells.map((c) => c.lines.length));
        out.push({ kind: "row", t: "", h: n * lh + 6, cells });
        continue;
      }
      for (const t of p.rows) {
        const cells = courts.map((c) => cellLines(sessions.filter((s) => s.court.id === c.id && s.start === t), tr));
        const n = Math.max(1, ...cells.map((c) => c.lines.length));
        out.push({ kind: "row", t, h: n * lh + 6, cells });
      }
    }
    return { out, lh };
  };

  const headerH = 44,
    courtH = 18;
  const avail = H - 2 * M - headerH - courtH - 14;
  let size = 9;
  let layout = build(size);
  while (size > 6 && layout.out.reduce((a, r) => a + r.h, 0) > avail) layout = build((size -= 0.5));

  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;

  const drawHeader = () => {
    page.drawRectangle({ x: 0, y: H - headerH - 8, width: W, height: headerH + 8, color: C.ink });
    page.drawRectangle({ x: 0, y: H - headerH - 12, width: W, height: 4, color: C.gold });
    page.drawText(safe(academy.toUpperCase()), { x: M, y: H - 22, size: 9, font: bold, color: C.gold });
    page.drawText(fit(`${tr("Orario allenamenti")} · ${dayLabel}`, bold, 18, W - 2 * M), { x: M, y: H - 44, size: 18, font: bold, color: C.white });
    y = H - headerH - 22;
    // intestazione campi
    if (timeW) page.drawRectangle({ x: M, y: y - courtH, width: timeW, height: courtH, color: C.ink });
    courts.forEach((c, i) => {
      const x = M + timeW + i * colW;
      page.drawRectangle({ x, y: y - courtH, width: colW, height: courtH, color: c.surface === "terra_rossa" ? C.clay : C.hard, borderColor: C.white, borderWidth: 0.5 });
      const label = fit(c.name, bold, 9, colW - 6);
      page.drawText(label, { x: x + (colW - bold.widthOfTextAtSize(label, 9)) / 2, y: y - courtH + 5.5, size: 9, font: bold, color: C.white });
    });
    y -= courtH;
  };
  drawHeader();

  if (mode === "timeline") drawTimeline();
  else for (const r of layout.out) {
    if (y - r.h < M + 12) {
      page = pdf.addPage([W, H]);
      drawHeader();
    }
    if (r.kind === "part") {
      page.drawRectangle({ x: M, y: y - r.h, width: W - 2 * M, height: r.h, color: C.part });
      const tw = bold.widthOfTextAtSize(r.title, size);
      page.drawText(r.title, { x: (W - tw) / 2, y: y - r.h + 4.5, size, font: bold, color: C.ink });
    } else {
      if (timeW) page.drawRectangle({ x: M, y: y - r.h, width: timeW, height: r.h, borderColor: C.line, borderWidth: 0.5 });
      if (timeW) page.drawText(r.t, { x: M + 4, y: y - size - 3, size: size + 1, font: bold, color: C.time });
      r.cells.forEach((cell, i) => {
        const x = M + timeW + i * colW;
        page.drawRectangle({ x, y: y - r.h, width: colW, height: r.h, color: cell.blocked ? C.blocked : undefined, borderColor: C.line, borderWidth: 0.5 });
        cell.lines.forEach((l, k) => {
          const f = l.bold ? bold : font;
          if (l.gap) {
            const gy = y - 3 - k * layout.lh - layout.lh / 2;
            page.drawLine({ start: { x: x + 4, y: gy }, end: { x: x + colW - 4, y: gy }, thickness: 0.4, color: C.line });
            return;
          }
          if (l.box)
            page.drawRectangle({
              x: x + 2,
              y: y - 3 - size - k * layout.lh - size * 0.32,
              width: colW - 4,
              height: size * 1.32,
              color: C.timeBox,
              borderColor: C.timeBoxBorder,
              borderWidth: 0.5,
            });
          page.drawText(fit(l.text, f, size, colW - 6), { x: x + 3, y: y - 3 - size - k * layout.lh, size, font: f, color: l.color ?? C.text });
        });
      });
    }
    y -= r.h;
  }

  function drawTimeline() {
    const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const endOf = (x: PublishedSession) => (x.end ? toMin(x.end) : toMin(x.start) + 60);
    const blocks = (["mattina", "pomeriggio"] as const)
      .map((slot) => {
        const list = sessions.filter((x) => slotOf(x.start) === slot);
        if (!list.length) return null;
        const from = Math.floor(Math.min(...list.map((x) => toMin(x.start))) / 30) * 30;
        const to = Math.ceil(Math.max(...list.map(endOf)) / 30) * 30;
        return { title: partTitle[slot], list, from, to, slots: (to - from) / 30 };
      })
      .filter((b) => b !== null);

    // dimensione del testo e altezza di ogni mezz'ora, per stare in una pagina se possibile
    let sz = 9;
    let lh = 0;
    let perSlot = 0;
    const measure = () => {
      lh = sz * 1.25;
      perSlot = 14;
      for (const b of blocks)
        for (const x of b.list) {
          const n = cellLines([x], tr).lines.length;
          perSlot = Math.max(perSlot, (n * lh + 6) / Math.max(1, (endOf(x) - toMin(x.start)) / 30));
        }
      return blocks.reduce((a, b) => a + sz + 8 + b.slots * perSlot, 0);
    };
    while (measure() > avail && sz > 6.5) sz -= 0.5;
    if (measure() > avail) {
      // non ci sta neanche piccolo: comprimiamo le mezz'ore (alcune righe verranno troncate)
      const fixed = blocks.length * (sz + 8);
      perSlot = (avail - fixed) / blocks.reduce((a, b) => a + b.slots, 0);
    }

    for (const b of blocks) {
      const partH = sz + 8;
      page.drawRectangle({ x: M, y: y - partH, width: W - 2 * M, height: partH, color: C.part });
      const tw = bold.widthOfTextAtSize(b.title, sz);
      page.drawText(b.title, { x: (W - tw) / 2, y: y - partH + 4.5, size: sz, font: bold, color: C.ink });
      y -= partH;
      const top = y;
      const height = b.slots * perSlot;

      // griglia ogni mezz'ora
      for (let i = 0; i <= b.slots; i++) {
        const gy = top - i * perSlot;
        const m = b.from + i * 30;
        const full = m % 60 === 0;
        page.drawLine({ start: { x: M, y: gy }, end: { x: W - M, y: gy }, thickness: full ? 0.6 : 0.3, color: C.line, dashArray: full ? undefined : [2, 2] });
        if (i < b.slots)
          page.drawText(fmt(m), { x: M + 3, y: gy - sz - 2, size: full ? sz + 0.5 : sz - 0.5, font: full ? bold : font, color: full ? C.time : C.muted });
      }
      for (let i = 0; i <= courts.length; i++) {
        const gx = M + timeW + i * colW;
        page.drawLine({ start: { x: gx, y: top }, end: { x: gx, y: top - height }, thickness: 0.5, color: C.line });
      }
      page.drawLine({ start: { x: M, y: top }, end: { x: M, y: top - height }, thickness: 0.5, color: C.line });

      // allenamenti
      for (const x of b.list) {
        const ci = courts.findIndex((c) => c.id === x.court.id);
        const bx = M + timeW + ci * colW + 1.5;
        const by1 = top - ((toMin(x.start) - b.from) / 30) * perSlot;
        const by2 = top - ((endOf(x) - b.from) / 30) * perSlot;
        const bh = by1 - by2;
        const blocked = x.kind === "blocked";
        page.drawRectangle({ x: bx, y: by2 + 1, width: colW - 3, height: bh - 2, color: blocked ? C.blocked : C.white, borderColor: blocked ? C.blockedText : C.hard, borderWidth: 0.6 });
        const lines = cellLines([x], tr).lines;
        if (blocked) lines.unshift({ text: x.end ? `${x.start} – ${x.end}` : x.start, bold: true, box: true });
        const max = Math.max(1, Math.floor((bh - 4) / lh));
        lines.slice(0, max).forEach((l, k) => {
          const f = l.bold ? bold : font;
          const ty = by1 - 2 - sz - k * lh;
          if (l.box)
            page.drawRectangle({ x: bx + 1, y: ty - sz * 0.32, width: colW - 5, height: sz * 1.32, color: C.timeBox, borderColor: C.timeBoxBorder, borderWidth: 0.5 });
          page.drawText(fit(l.text, f, sz, colW - 8), { x: bx + 3, y: ty, size: sz, font: f, color: l.color ?? C.text });
        });
      }
      y = top - height;
    }
  }

  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawText(safe(`${academy} · ${tr("pagina {n}/{tot}", { n: i + 1, tot: pages.length })}`), { x: M, y: 12, size: 7, font, color: C.muted });
  });
  return pdf.save();
}
