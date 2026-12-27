"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Numero rosso sull'icona dell'app nella schermata Home: mentre l'app è aperta segue quello del menu,
 * ad app chiusa lo aggiornano le notifiche (public/sw.js). Dove non è previsto non succede nulla.
 */
export function AppBadge({ count }: { count: number }) {
  const router = useRouter();

  useEffect(() => {
    const show = () => navigator.setAppBadge?.(count).catch(() => {});
    show();
    // Riaprendo l'app dal telefono la pagina è quella di prima: si ricarica con le novità arrivate nel frattempo
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [count, router]);

  return null;
}
