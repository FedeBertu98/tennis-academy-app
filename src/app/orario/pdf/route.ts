import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { formatDay, isISODate } from "@/lib/dates";
import type { PublishedSnapshot } from "@/lib/types";
import { schedulePdf } from "@/lib/schedule-pdf";

/** PDF dell'orario pubblicato di un giorno (serve essere collegati). */
export async function GET(request: NextRequest) {
  const day = request.nextUrl.searchParams.get("giorno");
  if (!isISODate(day)) return new Response("giorno non valido", { status: 400 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("non autorizzato", { status: 401 });

  const { data } = await supabase
    .from("training_days")
    .select("published_snapshot, published_at")
    .eq("day", day)
    .maybeSingle();
  const snap = data?.published_at ? (data.published_snapshot as PublishedSnapshot | null) : null;
  if (!snap?.sessions?.length) return new Response("orario non pubblicato", { status: 404 });

  const label = formatDay(day);
  const bytes = await schedulePdf(label.charAt(0).toUpperCase() + label.slice(1), snap.sessions, { mode: "timeline" });
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="orario-${day}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
