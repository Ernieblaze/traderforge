import type { Metadata } from "next";
import { SiteHeader } from "@/components/marketing/site-header";
import { Hero } from "@/components/marketing/hero";
import { MarketTicker } from "@/components/marketing/market-ticker";
import { Features } from "@/components/marketing/features";
import { Pricing } from "@/components/marketing/pricing";
import { ReferralBand } from "@/components/marketing/referral-band";
import { Faq } from "@/components/marketing/faq";
import { ClosingCta } from "@/components/marketing/closing-cta";
import { SiteFooter } from "@/components/marketing/site-footer";
import { getAppUser } from "@/lib/auth/user";

/**
 * Public landing page — the front door.
 *
 * Lives at `/`, outside the `(app)` route group, so it renders with the site's
 * fonts and theme but none of the app chrome (sidebar, topbar). This is what a
 * logged-out visitor sees first, instead of being bounced straight to a bare
 * login screen.
 *
 * It stays viewable when signed in — the CTAs just flip to "Go to Dashboard" —
 * so a returning user can revisit pricing or the referral pitch anytime. The
 * dashboard itself remains gated by the proxy; nothing here exposes app data.
 */
export const metadata: Metadata = {
  title: "TraderForge — Trade with discipline",
  description:
    "A premium trading workspace: an honest trade journal, position sizing that keeps you in the game, and analytics that show your real edge. Free to start.",
  openGraph: {
    title: "TraderForge — Trade with discipline",
    description:
      "Journal, risk sizing, and performance analytics for traders who treat it like a business.",
  },
};

export default async function LandingPage() {
  // Drives the CTA targets. Cheap: one auth check for the whole page.
  const user = await getAppUser();
  const isAuthed = Boolean(user);

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader isAuthed={isAuthed} />

      <main className="flex-1">
        <Hero isAuthed={isAuthed} />
        <MarketTicker />
        <Features />
        <Pricing isAuthed={isAuthed} />
        <ReferralBand isAuthed={isAuthed} />
        <Faq />
        <ClosingCta isAuthed={isAuthed} />
      </main>

      <SiteFooter />
    </div>
  );
}
