"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useT } from "@/components/lang";
import { MAX_GROUP_NAME, programHref, type ProgramGroup } from "@/lib/program";
import { deleteGroup, saveGroup } from "./actions";

/** Scelta del gruppo di cui leggere il programma; l'admin può anche crearli, rinominarli ed eliminarli. */
export function Groups({
  week,
  groups,
  selected,
  written,
  canEdit,
}: {
  week: string;
  /** gruppi da mostrare; null = programma generale */
  groups: (ProgramGroup | null)[];
  selected: ProgramGroup | null;
  /** gruppi che hanno un programma in questa settimana */
  written: (number | null)[];
  canEdit: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [form, setForm] = useState<"new" | "rename" | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function open(which: "new" | "rename") {
    setName(which === "rename" ? (selected?.name ?? "") : "");
    setError(null);
    setForm(which);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveGroup(name, form === "rename" ? selected?.id : undefined);
      if ("error" in res) return setError(res.error);
      setForm(null);
      router.push(programHref(week, res.id));
    });
  }

  function remove(group: ProgramGroup) {
    if (!confirm(t("Eliminare il gruppo {name} e tutti i suoi programmi, anche quelli passati? Non si può annullare.", { name: group.name }))) return;
    startTransition(async () => {
      const res = await deleteGroup(group.id);
      if ("error" in res) return setError(res.error);
      setError(null);
      router.push(programHref(week, null));
    });
  }

  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap gap-2">
        {groups.map((g) => {
          const active = (g?.id ?? null) === (selected?.id ?? null);
          return (
            <Link
              key={g?.id ?? "generale"}
              href={programHref(week, g?.id ?? null)}
              aria-current={active ? "true" : undefined}
              className={`rounded-full border px-3 py-1.5 break-words ${
                active ? "border-brand-700 bg-brand-700 font-semibold text-white" : "border-stone-300 bg-white hover:bg-stone-100"
              }`}
            >
              {g?.name ?? t("Generale")}
              {canEdit && written.includes(g?.id ?? null) && <span aria-label={t("programma scritto")}> ✓</span>}
            </Link>
          );
        })}
        {canEdit && (
          <button
            type="button"
            className="rounded-full border border-dashed border-stone-400 px-3 py-1.5 hover:bg-stone-100"
            onClick={() => open("new")}
          >
            ＋ {t("Nuovo gruppo")}
          </button>
        )}
      </div>
      {canEdit && form && (
        <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
          <input
            className="input w-auto min-w-0 flex-1"
            autoFocus
            required
            maxLength={MAX_GROUP_NAME}
            aria-label={t("Nome del gruppo")}
            placeholder={t("Nome del gruppo")}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="btn" disabled={pending}>{t(pending ? "Salvo…" : form === "new" ? "Crea" : "Salva")}</button>
          <button type="button" className="btn-secondary" disabled={pending} onClick={() => setForm(null)}>{t("Annulla")}</button>
        </form>
      )}
      {canEdit && !form && selected && (
        <div className="flex gap-4">
          <button type="button" className="underline" disabled={pending} onClick={() => open("rename")}>{t("Rinomina gruppo")}</button>
          <button type="button" className="text-red-700 underline" disabled={pending} onClick={() => remove(selected)}>{t("Elimina gruppo")}</button>
        </div>
      )}
      {error && <p className="text-red-700" role="alert">{error}</p>}
    </div>
  );
}
