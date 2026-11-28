import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "HomeTech – Поддръжка",
  description: "Подайте запитване към екипа по поддръжка на HomeTech.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="bg">
      <body className={`${inter.variable} min-h-dvh bg-slate-50 text-slate-900 antialiased`}>
        <header className="border-b border-slate-200 bg-white">
          <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-900 text-sm text-white">HT</span>
              <span>HomeTech Поддръжка</span>
            </Link>
            <div className="flex items-center gap-4 text-sm">
              <Link href="/track" className="text-slate-600 hover:text-slate-900">
                Проследи запитване
              </Link>
              <Link href="/dashboard" prefetch={false} className="text-slate-400 hover:text-slate-700">
                За служители
              </Link>
            </div>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
