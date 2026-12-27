import { Suspense } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentProfile } from "@/lib/auth";
import { can } from "@/lib/permissions";
import type { Profile } from "@/lib/types";
import { AUDIENCE_LABEL, BUCKET, fileSize, isPreviewable, type Announcement, type Person } from "@/lib/announcements";
import { ConfirmButton } from "@/components/confirm-button";
import { Loading, T } from "@/components/lang";
import { PushToggle } from "@/components/push-toggle";
import { formatDeadline } from "@/lib/dates";
import { translator } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { fullProfiles } from "@/lib/full-profiles";
import { inactiveIds } from "@/lib/inactive";
import { createClient } from "@/lib/supabase/server";
import { deleteAnnouncement } from "./actions";
import { EditAnnouncement, NewAnnouncement } from "./announcement-form";
import { MarkSeen } from "./mark-seen";

export default function ComunicazioniPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-xl font-semibold"><T k="Comunicazioni" /></h1>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </div>
  );
}

type Selectable = Pick<Profile, "id" | "first_name" | "last_name" | "role"> & { email?: string | null };

// I collegamenti ai file scadono: la pagina ne crea di nuovi ogni volta che si apre
const LINK_SECONDS = 60 * 60 * 24;

async function Content() {
  const [me, lang] = await Promise.all([getCurrentProfile(), getLang()]);
  const t = translator(lang);
  const isAdmin = me.role === "admin";
  const canSend = can(me, "announcements");
  const supabase = await createClient();
  const [{ data, error }, { data: unread }] = await Promise.all([
    supabase
      .from("announcements")
      .select("id, title, body, attachments, created_at, audience, recipients, created_by")
      .order("created_at", { ascending: false })
      .returns<Announcement[]>(),
    supabase.rpc("unread_announcements"),
  ]);
  if (error)
    return (
      <p className="card text-sm text-stone-600">
        {t(isAdmin ? "Sezione non ancora attiva: esegui 10-comunicazioni.sql in Supabase." : "Nessuna comunicazione.")}
      </p>
    );

  const paths = data.flatMap((a) => a.attachments.map((f) => f.path));
  const { data: signed } = paths.length
    ? await supabase.storage.from(BUCKET).createSignedUrls(paths, LINK_SECONDS)
    : { data: null };
  const urls = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));

  const people = canSend ? await selectablePeople(supabase, me) : [];
  const nameOf = new Map(people.map((p) => [p.id, p.name]));
  // l'admin gestisce tutte le comunicazioni, chi ha solo il permesso le proprie
  const canManage = (a: Announcement) => isAdmin || (canSend && a.created_by === me.id);

  return (
    <div className="space-y-4">
      {unread > 0 && data.length > 0 && <MarkSeen until={data[0].created_at} />}
      <PushToggle prompt="Ricevi una notifica per ogni comunicazione" hideWhenOn />
      {canSend && <NewAnnouncement people={people} />}
      {data.length === 0 && <p className="card text-center text-sm text-stone-600">{t("Nessuna comunicazione.")}</p>}
      {data.map((a) => (
        <article key={a.id} className="card space-y-3">
          <div>
            <h2 className="text-lg font-semibold break-words">{a.title}</h2>
            <p className="text-xs text-stone-500">
              {formatDeadline(a.created_at, lang)}
              {isAdmin && a.created_by && a.created_by !== me.id && nameOf.has(a.created_by) && (
                <> · {t("inviata da {name}", { name: nameOf.get(a.created_by)! })}</>
              )}
              {canManage(a) && (
                <>
                  {" · "}
                  {t("Destinatari:")}{" "}
                  {a.audience === "users"
                    ? a.recipients.map((id) => nameOf.get(id) ?? t("utente non attivo")).join(", ")
                    : t(AUDIENCE_LABEL[a.audience])}
                </>
              )}
            </p>
          </div>
          {a.body && <p className="text-sm break-words whitespace-pre-wrap"><Linked text={a.body} /></p>}
          {a.attachments.length > 0 && (
            <ul className="space-y-2">
              {a.attachments.map((f) => {
                const url = urls.get(f.path);
                return (
                  <li key={f.path}>
                    {url ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-lg border border-stone-200 bg-stone-50 p-2 text-sm hover:bg-stone-100"
                      >
                        {isPreviewable(f) && (
                          // eslint-disable-next-line @next/next/no-img-element -- indirizzo temporaneo, non ottimizzabile
                          <img src={url} alt={f.name} loading="lazy" className="mb-2 max-h-96 max-w-full rounded" />
                        )}
                        <span className="font-medium break-all underline">📎 {f.name}</span>{" "}
                        <span className="text-xs text-stone-500">{fileSize(f.size)}</span>
                      </a>
                    ) : (
                      <span className="text-sm text-stone-500">📎 {f.name} · {t("file non disponibile")}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {canManage(a) && (
            <EditAnnouncement item={a} people={people}>
              <form action={deleteAnnouncement}>
                <input type="hidden" name="id" value={a.id} />
                <ConfirmButton
                  message={t("Eliminare questa comunicazione e i suoi allegati? Non si può annullare.")}
                  className="text-red-700 underline"
                >
                  {t("Elimina")}
                </ConfirmButton>
              </form>
            </EditAnnouncement>
          )}
        </article>
      ))}
    </div>
  );
}

/** Utenti attivi tra cui scegliere i destinatari (escluso chi scrive). Le email le legge solo un admin. */
async function selectablePeople(supabase: SupabaseClient, me: Profile): Promise<Person[]> {
  const [{ data }, off] = await Promise.all([
    me.role === "admin"
      ? fullProfiles(supabase, (profiles) =>
          profiles
            .select("id, first_name, last_name, email, role")
            .order("last_name")
            .order("first_name")
            .returns<Selectable[]>(),
        )
      : supabase
          .from("profiles")
          .select("id, first_name, last_name, role")
          .order("last_name")
          .order("first_name")
          .returns<Selectable[]>(),
    inactiveIds(supabase),
  ]);
  return (data ?? [])
    .filter((p) => p.id !== me.id && p.role !== "pending" && !off.has(p.id))
    .map((p) => ({ id: p.id, name: `${p.last_name} ${p.first_name}`.trim() || p.email || "?", role: p.role }));
}

/** Testo con gli indirizzi web toccabili. */
function Linked({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)])/g).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="break-all text-gold-700 underline">
        {part}
      </a>
    ) : (
      part
    ),
  );
}
