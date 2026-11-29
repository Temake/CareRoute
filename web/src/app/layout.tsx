import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { SessionProvider, UserMenu } from "@/components/session";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "CareRoute",
  description: "Healthcare resource intelligence and coordination — 10Alytics Hackathon 2026 prototype",
};

const nav = [
  { href: "/", label: "Overview" },
  { href: "/regions", label: "Regional pressure" },
  { href: "/find", label: "Find care" },
  { href: "/referrals", label: "Referrals" },
  { href: "/operations", label: "Operations" },
  { href: "/optimizer", label: "Supply optimizer" },
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} min-h-screen font-sans antialiased`}>
        <SessionProvider>
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 text-lg font-semibold text-brand-700">
              <span className="grid h-7 w-7 place-items-center rounded-md bg-brand-600 text-sm text-white">CR</span>
              CareRoute
            </Link>
            <nav className="flex flex-wrap gap-1 text-sm">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-md px-3 py-1.5 text-slate-700 hover:bg-brand-50 hover:text-brand-700">
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto"><UserMenu /></div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-4 text-xs text-slate-500">
            Prototype for the 10Alytics Global Hackathon 2026 (Health Track). Regional analytics use the simulated official
            dataset; facilities, stock and patients are synthetic. CareRoute is decision support — it does not diagnose,
            triage or guarantee live availability. In an emergency call 999.
          </div>
        </footer>
        </SessionProvider>
      </body>
    </html>
  );
}
