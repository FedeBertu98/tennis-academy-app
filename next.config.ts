import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // font e loghi letti da disco quando si crea il PDF dell'orario
  outputFileTracingIncludes: {
    "/orario/pdf": ["./src/lib/schedule-pdf/*.{ttf,png}"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
