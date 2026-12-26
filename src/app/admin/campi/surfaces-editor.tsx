"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useT } from "@/components/lang";
import { SURFACE_COLORS, SURFACE_NAME_MAX, isStandardSurface, surfaceColor, surfaceName, type SurfaceInfo } from "@/lib/surfaces";
import { addSurface, deleteSurface, setSurfaceActive, updateSurface, type SurfaceResult } from "./actions";

type Run = (action: () => Promise<SurfaceResult>, done?: () => void) => void;

/** Superfici utilizzabili per i nuovi campi: si spuntano, se ne aggiungono altre. */
export function SurfacesEditor({ surfaces }: { surfaces: SurfaceInfo[] }) {
  const t = useT();
  const [name, setName] = useState("");
  const [color, setColor] = useState(SURFACE_COLORS[0]);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [shown, toggle] = useOptimistic(surfaces, (list, change: { key: string; active: boolean }) =>
    list.map((s) => (s.key === change.key ? { ...s, active: change.active } : s)),
  );

  const run: Run = (action, done) =>
    startTransition(async () => {
      const res = await action();
      setError("error" in res ? res.error : null);
      if ("ok" in res) done?.();
    });

  return (
    <section className="card space-y-3 text-sm">
      <div>
        <h2 className="font-semibold">{t("Superfici utilizzabili")}</h2>
        <p className="text-xs text-stone-600">
          {t("Quelle spuntate si possono scegliere quando crei un campo. Togliere la spunta non cambia i campi che ci sono già.")}
        </p>
      </div>
      <ul className="divide-y divide-stone-100">
        {shown.map((s) => (
          <li key={s.key} className="py-2">
            <div className="flex items-center justify-between gap-3">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={s.active}
                  onChange={(e) => {
                    const active = e.target.checked;
                    run(() => {
                      toggle({ key: s.key, active });
                      return setSurfaceActive(s.key, active);
                    });
                  }}
                />
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: surfaceColor(surfaces, s.key) }} />
                {surfaceName(surfaces, s.key, t)}
              </label>
              {!isStandardSurface(s.key) && editing !== s.key && (
                <button type="button" className="text-xs text-stone-600 underline" onClick={() => setEditing(s.key)}>
                  {t("Modifica")}
                </button>
              )}
            </div>
            {editing === s.key && <EditSurface surface={s} pending={pending} run={run} onClose={() => setEditing(null)} />}
          </li>
        ))}
      </ul>
      {error && <p className="text-red-700" role="alert">{error}</p>}
      <form
        className="flex flex-wrap items-center gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addSurface(name, color), () => setName(""));
        }}
      >
        <input
          className="input w-48 py-1"
          required
          maxLength={SURFACE_NAME_MAX}
          aria-label={t("Nuova superficie")}
          placeholder={t("Nuova superficie")}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <ColorPicker value={color} onChange={setColor} />
        <button className="btn-secondary py-1" disabled={pending}>{t("Aggiungi")}</button>
      </form>
    </section>
  );
}

function EditSurface({ surface, pending, run, onClose }: { surface: SurfaceInfo; pending: boolean; run: Run; onClose: () => void }) {
  const t = useT();
  const [name, setName] = useState(surface.name);
  const [color, setColor] = useState(surface.color ?? SURFACE_COLORS[0]);
  return (
    <form
      className="mt-2 flex flex-wrap items-center gap-3 rounded-lg bg-stone-50 p-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateSurface(surface.key, name, color), onClose);
      }}
    >
      <input
        className="input w-48 py-1"
        required
        maxLength={SURFACE_NAME_MAX}
        aria-label={t("Nome della superficie")}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <ColorPicker value={color} onChange={setColor} />
      <button className="btn-secondary py-1" disabled={pending}>{t("Salva")}</button>
      <button type="button" className="text-xs text-stone-600 underline" onClick={onClose}>{t("Annulla")}</button>
      <button
        type="button"
        className="text-xs text-red-700 underline"
        disabled={pending}
        onClick={() => confirm(t("Eliminare la superficie “{name}”?", { name: surface.name })) && run(() => deleteSurface(surface.key), onClose)}
      >
        {t("Elimina")}
      </button>
    </form>
  );
}

function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  const t = useT();
  return (
    <div className="flex gap-1.5" role="group" aria-label={t("Colore")}>
      {SURFACE_COLORS.map((c, i) => (
        <button
          key={c}
          type="button"
          aria-label={`${t("Colore")} ${i + 1}`}
          aria-pressed={c === value}
          onClick={() => onChange(c)}
          className={`h-6 w-6 rounded-full ${c === value ? "ring-2 ring-stone-900 ring-offset-2" : ""}`}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  );
}
