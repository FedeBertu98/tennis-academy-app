import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { LangProvider } from "@/components/lang";
import { getLang, getT } from "@/lib/i18n/server";
import { ContractNotice } from "@/components/contract-notice";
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
  themeColor: "#1a1a1a",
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
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2">
            <Link href="/" className="shrink-0">
              <Image
                src="/logo-academy.svg"
                alt="Galimberti Tennis Academy"
                width={155}
                height={80}
                loading="eager"
                className="h-12 w-auto sm:h-14"
              />
            </Link>
            <Suspense fallback={null}>
              <Nav />
            </Suspense>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 print:max-w-none print:p-0">
          <Suspense fallback={null}>
            <ContractNotice />
          </Suspense>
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
