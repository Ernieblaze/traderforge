import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Variable fonts — no `weight` needed, and the whole range ships in one file.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

// Monospace with tabular figures, used for prices, P&L and order tables.
const mono = JetBrains_Mono({
  variable: "--font-mono-numeric",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ),
  title: {
    default: "TraderForge — Trade with an edge",
    template: "%s · TraderForge",
  },
  description:
    "A premium trading workspace: live markets, portfolio analytics and a disciplined trade journal in one dashboard.",
  applicationName: "TraderForge",
  keywords: ["trading", "portfolio", "markets", "trade journal", "analytics"],
  openGraph: {
    type: "website",
    siteName: "TraderForge",
    title: "TraderForge — Trade with an edge",
    description:
      "Live markets, portfolio analytics and a disciplined trade journal in one dashboard.",
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#05070c",
  colorScheme: "dark",
  // Full-bleed on mobile so the bottom nav can sit in the safe area.
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
