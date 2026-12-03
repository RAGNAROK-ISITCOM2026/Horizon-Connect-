import type { Metadata, Viewport } from "next";
import { Doto, Space_Grotesk, Space_Mono } from "next/font/google";
import "./globals.css";

// COPY of website/app/layout.tsx font setup (owner: website) — change it there first.
// Three voices only: dots (Doto, with its ROND axis), grotesque, mono. latin-ext so French accents never
// fall back mid-word.
const doto = Doto({
  variable: "--font-doto",
  subsets: ["latin", "latin-ext"],
  axes: ["ROND"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  weight: ["400", "700"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ragnarok — Serveur de l'école",
  description: "Consommation électrique, charge et température des PC de l'école, en direct.",
  // An internal admin page: nothing here should be indexed.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#050506",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${doto.variable} ${spaceGrotesk.variable} ${spaceMono.variable} antialiased`}>
      {/* No body background: html paints night-0, so the fixed LED wall (z -10) shows through. */}
      <body className="min-h-svh font-sans text-ink">
        <a className="skip-link" href="#contenu">Aller au contenu</a>
        {children}
        <div className="grain" aria-hidden="true" />
      </body>
    </html>
  );
}
