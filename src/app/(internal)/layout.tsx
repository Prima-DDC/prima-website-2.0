import type { Metadata } from "next";
import { Public_Sans, Source_Serif_4 } from "next/font/google";
import { ConfirmProvider } from "@/components/ConfirmDialog";
import { RegisterServiceWorker } from "@/components/RegisterServiceWorker";
import { AuthHashHandler } from "@/features/auth/AuthHashHandler";
import "../globals.css";

const publicSans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin", "latin-ext"],
});

const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "PRIMA Workspace",
  description: "PRIMA Due Diligence Consult internal workspace.",
  robots: { index: false, follow: false },
  // The workspace keeps the plain mark; only the public site dresses up.
  icons: { icon: "/icon.png", apple: "/icon.png" },
};

export default function InternalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${publicSans.variable} ${sourceSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-mist/40">
        <RegisterServiceWorker />
        {/* Adopts a session from hash-token links (implicit-flow fallback) so
            invite/recovery links still work if a template ever reverts to the
            Supabase default. No-op unless the URL hash carries a token. */}
        <AuthHashHandler />
        <ConfirmProvider>{children}</ConfirmProvider>
      </body>
    </html>
  );
}
