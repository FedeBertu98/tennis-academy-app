"use client";

import { useState } from "react";
import { useT } from "@/components/lang";
import { toRomeLocal } from "@/lib/dates";
import { CANCEL_MESSAGE_MAX } from "@/lib/rain";
import { surfaceColor, surfaceName, type SurfaceInfo } from "@/lib/surfaces";
import { slotOf, type PublishedSession, type Slot } from "@/lib/types";
import { cancelSessions } from "./actions";

type Result = { ok: true; info?: string } | { error: string };
type When = "giornata" | Slot;
/** superficie, oppure tutti i campi */
type Where = string | null;

/** Scelta degli allenamenti pubblicati da annullare: per fascia, per superficie o uno a uno. */
export function RainPanel({
  day,
  sessions,
  surfaces,
  pending,
  onClose,
  run,
}: {
  day: string;
  /** allenamenti pubblicati e non ancora annullati */
  sessions: PublishedSession[];
  surfaces: SurfaceInfo[];
  pending: boolean;
  onClose: () => void;
  run: (fn: () => Promise<Result>, ok?: string, onSuccess?: () => void) => void;
}) {
  const t = useT();
  // si parte senza nulla di scelto: un tocco per sbaglio non annulla la giornata
  const [chosen, setChosen] = useState<Set<number>>(new Set());
  /** scelta rapida in uso; null dopo aver toccato le singole sessioni */
  const [quick, setQuick] = useState<{ when: When; where: Where } | null>(null);
  const [message, setMessage] = useState("");

  const courts = [...new Map(sessions.map((s) => [s.court.id, s.court])).values()];
  const used = [...new Set(courts.map((c) => c.surface))];
  const selected = sessions.filter((s) => chosen.has(s.id));
  const athletes = new Set(selected.flatMap((s) => s.athletes.map((a) => a.id))).size;
  const coaches = new Set(selected.flatMap((s) => s.coaches.map((c) => c.id))).size;

  const pick = (when: When, where: Where) => {
    const now = toRomeLocal(new Date());
    setQuick({ when, where });
    setChosen(
      new Set(
        sessions
          .filter(
            (s) =>
              (when === "giornata" || slotOf(s.start) === when) &&
              (where === null || s.court.surface === where) &&
              // quelli già finiti si sono giocati: restano fuori, ma si possono toccare
              `${day}T${s.end}` > now,
          )
          .map((s) => s.id),
      ),
    );
  };
  const toggle = (id: number) => {
    setQuick(null);
    setChosen((cur) => {
      const next = new Set(cur);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  return (
    <section className="card mx-auto max-w-4xl space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">🌧️ {t("Annulla per pioggia")}</h2>
          <p className="text-sm text-stone-600">{t("Scegli che cosa annullare. Puoi toccare anche i singoli allenamenti.")}</p>
        </div>
        <button className="px-1 text-xl text-stone-500" onClick={onClose} aria-label={t("Chiudi")}>×</button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Choice
          label={t("Quando")}
          options={[
            { value: "giornata" as When, text: t("Tutto il giorno") },
            { value: "mattina" as When, text: t("Mattina") },
            { value: "pomeriggio" as When, text: t("Pomeriggio") },
          ]}
          value={quick?.when}
          onPick={(when) => pick(when, quick?.where ?? null)}
        />
        {used.length > 1 && (
          <Choice
            label={t("Campi")}
            options={[
              { value: null as Where, text: t("Tutti i campi") },
              ...used.map((key) => ({ value: key as Where, text: surfaceName(surfaces, key, t) })),
            ]}
            value={quick?.where}
            onPick={(where) => pick(quick?.when ?? "giornata", where)}
          />
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {courts.map((court) => (
          <div key={court.id} className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: surfaceColor(surfaces, court.surface) }} />
              <span className="font-semibold">{court.name}</span>
              <span className="text-xs text-stone-500">{surfaceName(surfaces, court.surface, t)}</span>
            </div>
            {sessions.filter((s) => s.court.id === court.id).map((s) => {
              const n = s.athletes.length + (s.guests?.length ?? 0);
              return (
                <label
                  key={s.id}
                  className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2 py-1.5 text-sm ${
                    chosen.has(s.id) ? "border-brand-800 bg-gold-100" : "border-stone-300"
                  }`}
                >
                  <input type="checkbox" className="mt-1 accent-brand-800" checked={chosen.has(s.id)} onChange={() => toggle(s.id)} />
                  <span>
                    <span className="font-semibold tabular-nums">{s.start}–{s.end}</span>
                    <span className="block text-xs text-stone-600">
                      {[n === 1 ? t("1 atleta") : t("{n} atleti", { n }), ...s.coaches.map((c) => c.name)].join(" · ")}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        ))}
      </div>

      <label className="block">
        <span className="label">{t("Messaggio (facoltativo)")}</span>
        <input
          className="input"
          maxLength={CANCEL_MESSAGE_MAX}
          placeholder={t("es. Recuperiamo giovedì")}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e5e5e5] pt-3">
        <p className="text-sm text-stone-700">
          {selected.length > 0 &&
            t("Atleti da avvisare: {athletes}. Allenatori: {coaches}. La notifica arriva anche ai preparatori.", { athletes, coaches })}
        </p>
        <button
          className="btn"
          disabled={pending || !selected.length}
          onClick={() => run(() => cancelSessions(day, selected.map((s) => s.id), message), undefined, onClose)}
        >
          {selected.length === 1 ? t("Annulla 1 allenamento e avvisa") : t("Annulla {n} allenamenti e avvisa", { n: selected.length })}
        </button>
      </div>
    </section>
  );
}

function Choice<V extends string | null>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: { value: V; text: string }[];
  /** undefined: nessuna scelta in uso */
  value: V | undefined;
  onPick: (value: V) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <span className="label">{label}</span>
      <div className="flex flex-wrap rounded-lg bg-stone-100 p-0.5 text-sm">
        {options.map((o) => (
          <button
            key={o.value ?? ""}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onPick(o.value)}
            className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 ${o.value === value ? "bg-white font-medium shadow-sm" : "text-stone-600"}`}
          >
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}
