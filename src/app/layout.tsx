import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { LangProvider } from "@/components/lang";
import { getLang, getT } from "@/lib/i18n/server";
import { Nav } from "@/components/nav";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: `Galimberti Tennis Academy – ${t("Presenze e orari")}`,
    description: t("Presenze giornaliere e orari di allenamento della tennis academy"),
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#525456",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Saira+Semi+Condensed:wght@500;600;700&display=swap"
        />
      </head>
      <body className="min-h-full flex flex-col bg-paper font-sans text-stone-900">
        <header className="relative z-30 border-b-4 border-gold-500 bg-brand-700 text-white print:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
            <Link href="/" className="font-display text-base leading-tight font-bold uppercase tracking-wide sm:text-lg">
              Galimberti <span className="text-gold-500">Tennis Academy</span>
            </Link>
            <Suspense fallback={null}>
              <Nav />
            </Suspense>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 print:max-w-none print:p-0">
          <Suspense fallback={null}>
            <Localized>{children}</Localized>
          </Suspense>
        </main>
      </body>
    </html>
  );
}

async function Localized({ children }: { children: React.ReactNode }) {
  return <LangProvider lang={await getLang()}>{children}</LangProvider>;
}
