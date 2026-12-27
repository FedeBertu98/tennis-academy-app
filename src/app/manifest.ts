import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Galimberti Tennis Academy",
    short_name: "Galimberti TA",
    description: "Presenze giornaliere e orari di allenamento",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1a1a1a",
    icons: [
      // se cambia il disegno, cambiare anche il nome dei file: Android aggiorna l'icona solo con un indirizzo nuovo
      { src: "/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/app-icon-512.png", sizes: "512x512", type: "image/png" },
      // per Android, che ritaglia l'icona in tondo: logo più piccolo, dentro la zona sicura
      { src: "/app-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
