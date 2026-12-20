import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tennis Academy – Presenze e orari",
    short_name: "Academy",
    description: "Presenze giornaliere e orari di allenamento",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f6f2",
    theme_color: "#525456",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
