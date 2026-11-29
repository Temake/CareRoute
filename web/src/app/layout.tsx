import type { Metadata } from "next";
import "@fontsource-variable/montserrat";
import AppShell from "@/components/AppShell";
import { SessionProvider } from "@/components/session";
import "./globals.css";

export const metadata: Metadata = {
  title: "CareRoute",
  description: "Healthcare resource intelligence and coordination — 10Alytics Hackathon 2026 prototype",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <SessionProvider>
          <AppShell>{children}</AppShell>
        </SessionProvider>
      </body>
    </html>
  );
}
