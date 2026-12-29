import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GreenPulse AI — Crop Advisory & Agronomic Safety Assistant",
  description:
    "Localized, citation-grounded AI agriculture crop advisory with RAG extension notes, deterministic CIBRC safety guardrails, evapotranspiration scheduling, and offline-first PWA support.",
  manifest: "/manifest.json",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#1B4332",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans bg-canvas text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
