"use client";

import { useEffect, useState } from "react";
import type { Key } from "@/lib/i18n";
import { useT } from "./lang";
import { removePushSubscription, savePushSubscription } from "@/app/notifiche-actions";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type State = "loading" | "unsupported" | "ios-install" | "off" | "on" | "denied";

export function PushToggle({
  prompt = "Ricevi una notifica quando esce l'orario",
  hideWhenOn = false,
}: {
  /** invito mostrato quando le notifiche sono spente */
  prompt?: Key;
  /** non mostra nulla se sono già attive (il dispositivo viene comunque riallineato all'utente) */
  hideWhenOn?: boolean;
}) {
  const t = useT();
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setState(ios && !standalone ? "ios-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        // riallinea il server (es. dopo un cambio di account sullo stesso telefono)
        await savePushSubscription(JSON.parse(JSON.stringify(sub)));
        setState("on");
      } else setState("off");
    })().catch(() => setState("unsupported"));
  }, []);

  if (!key || state === "loading" || state === "unsupported" || (state === "on" && hideWhenOn)) return null;

  if (state === "ios-install")
    return (
      <div className="rounded-lg bg-sky-50 p-3 text-sm text-sky-900 print:hidden">
        📲 {t("Per ricevere le notifiche su iPhone: tocca")} <strong>{t("Condividi")}</strong>{" "}
        {t("(il quadrato con la freccia) →")} <strong>{t("Aggiungi alla schermata Home")}</strong>
        {t(", poi apri l'app dall'icona e attiva le notifiche.")}
      </div>
    );

  if (state === "denied")
    return (
      <p className="text-xs text-stone-500 print:hidden">
        {t("Le notifiche sono bloccate: puoi riattivarle dalle impostazioni del browser per questo sito.")}
      </p>
    );

  async function enable() {
    setBusy(true);
    setError(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState(perm === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key!),
      });
      const res = await savePushSubscription(JSON.parse(JSON.stringify(sub)));
      if ("error" in res) setError(res.error ?? null);
      else setState("on");
    } catch {
      setError(t("Non è stato possibile attivare le notifiche su questo dispositivo."));
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await removePushSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setState("off");
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 text-sm shadow-sm print:hidden">
      <span>
        {state === "on" ? `🔔 ${t("Notifiche attive su questo dispositivo")}` : `🔕 ${t(prompt)}`}
      </span>
      {state === "on" ? (
        <button className="text-xs text-stone-500 underline" disabled={busy} onClick={disable}>{t("Disattiva")}</button>
      ) : (
        <button className="btn py-1" disabled={busy} onClick={enable}>{t("Attiva notifiche")}</button>
      )}
      {error && <p className="w-full text-xs text-red-700">{error}</p>}
    </div>
  );
}
