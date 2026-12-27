export type TimeSlot = { start: string; end: string };

/** Un gruppo di fasce standard (es. "Estate"). Il primo dell'elenco è il principale. */
export type SlotSet = { id: string; name: string; slots: TimeSlot[] };

export const SLOT_SETS_MAX = 20;
export const SLOT_SET_NAME_MAX = 40;

/** Gruppi salvati. Se non ce ne sono ancora, le fasce uniche di prima diventano il primo gruppo. */
export function readSlotSets(
  settings: { slot_sets?: unknown; standard_slots?: unknown } | null | undefined,
  defaultName: string,
): SlotSet[] {
  const sets = (settings?.slot_sets as SlotSet[] | undefined) ?? [];
  if (sets.length) return sets;
  const slots = (settings?.standard_slots as TimeSlot[] | undefined) ?? [];
  return slots.length ? [{ id: "standard", name: defaultName, slots }] : [];
}

export function slotsText(slots: TimeSlot[], separator = ", ") {
  return slots.map((s) => `${s.start}-${s.end}`).join(separator);
}

/** Legge "09:00-11:00, 14:00-15:30". Restituisce null se qualcosa non è valido. */
export function parseSlots(text: string): TimeSlot[] | null {
  const norm = (t: string) => {
    const x = t.trim().replace(".", ":");
    return /^\d:\d{2}$/.test(x) ? `0${x}` : x;
  };
  const valid = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const slots = text
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const [a, b] = p.split(/\s*[-–]\s*/);
      return { start: norm(a ?? ""), end: norm(b ?? "") };
    });
  if (!slots.length || slots.some((s) => !valid(s.start) || !valid(s.end) || s.start >= s.end)) return null;
  return slots.sort((a, b) => a.start.localeCompare(b.start));
}
