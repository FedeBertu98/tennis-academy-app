import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDay, formatDeadline, isISODate } from "@/lib/dates";
import type { PublishedSnapshot } from "@/lib/types";
import { getLang } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n";
import { loadSurfaces } from "@/lib/surfaces-server";
import { schedulePdf } from "@/lib/schedule-pdf";

/** PDF dell'orario pubblicato di un giorno (serve essere collegati). */
export async function GET(request: NextRequest) {
  const lang = await getLang();
  const t = translator(lang);
  const day = request.nextUrl.searchParams.get("giorno");
  if (!isISODate(day)) return new Response(t("giorno non valido"), { status: 400 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response(t("non autorizzato"), { status: 401 });

  const { data } = await supabase
    .from("training_days")
    .select("published_snapshot, published_at")
    .eq("day", day)
    .maybeSingle();
  const snap = data?.published_at ? (data.published_snapshot as PublishedSnapshot | null) : null;
  if (!snap?.sessions?.length) return new Response(t("orario non pubblicato"), { status: 404 });

  const label = formatDay(day, lang, { year: "numeric" });
  const bytes = await schedulePdf(label.charAt(0).toUpperCase() + label.slice(1), snap.sessions, {
    lang,
    surfaces: (await loadSurfaces(supabase)).surfaces,
    people: await peopleOf(snap),
    published: formatDeadline(data!.published_at, lang),
  });
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${t("orario")}-${day}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

/**
 * Nome e cognome separati, per poter abbreviare. Un atleta non può leggere i profili degli altri:
 * si usa la chiave segreta, ma solo per i nomi di chi è nell'orario che sta già vedendo.
 */
async function peopleOf(snap: PublishedSnapshot) {
  const ids = [...new Set(snap.sessions.flatMap((s) => [...s.athletes, ...s.coaches].map((p) => p.id)))];
  const { data } = (await createAdminClient()?.from("profiles").select("id, first_name, last_name").in("id", ids)) ?? {};
  return new Map((data ?? []).map((p) => [p.id as string, { first: p.first_name as string, last: p.last_name as string }]));
}
