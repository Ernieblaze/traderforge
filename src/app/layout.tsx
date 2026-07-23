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
  // Two entries so the browser UI (address bar) matches the active theme.
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#05070c" },
    { media: "(prefers-color-scheme: light)", color: "#f4f6fb" },
  ],
  // Full-bleed on mobile so the bottom nav can sit in the safe area.
  viewportFit: "cover",
};

/**
 * Runs before first paint to set the saved theme, preventing a flash of the
 * wrong one. Dark is the default when nothing is stored. Kept tiny and
 * dependency-free because it blocks rendering — it must be instant.
 */
const THEME_INIT = `
(function(){try{var t=localStorage.getItem('tf-theme');if(t!=='light'&&t!=='dark'){t='dark';}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='dark';}})();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      // The init script sets data-theme before hydration; React would otherwise
      // warn that the server markup (default) differs from the client.
      suppressHydrationWarning
      className={`${inter.variable} ${mono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
