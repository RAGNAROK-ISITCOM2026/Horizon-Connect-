import type { Metadata, Viewport } from "next";
import { Doto, Space_Grotesk, Space_Mono } from "next/font/google";
import "./globals.css";

// Three voices only: dots (Doto, with its ROND axis for round vs square dots), grotesque, mono.
// latin-ext is kept for Doto and Space Grotesk so French accents never fall back mid-word.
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

const DESCRIPTION =
  "Ragnarok repère les PC qu'une école a oublié d'éteindre, vérifie que personne n'en a besoin, puis les éteint. Nuit de l'Info 2026, défi ALUCO.";

// No openGraph image: an absolute image URL needs metadataBase, and no public host is configured yet
// (hard-coding one is not allowed). Add it once the deployment URL exists.
export const metadata: Metadata = {
  title: "Ragnarok — Éteindre l'école, la nuit",
  description: DESCRIPTION,
  openGraph: {
    title: "Ragnarok — Éteindre l'école, la nuit",
    description: DESCRIPTION,
    locale: "fr_FR",
    type: "website",
    siteName: "Ragnarok",
  },
};

export const viewport: Viewport = {
  themeColor: "#050506",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${doto.variable} ${spaceGrotesk.variable} ${spaceMono.variable} antialiased`}>
      <body className="min-h-svh bg-night-0 font-sans text-ink">
        <a className="skip-link" href="#contenu">Aller au contenu</a>
        <a className="skip-link" href="#boite">Passer l&apos;histoire</a>
        {children}
        <div className="grain" aria-hidden="true" />
      </body>
    </html>
  );
}
