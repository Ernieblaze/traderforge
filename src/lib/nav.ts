import {
  LayoutDashboard,
  CandlestickChart,
  Wallet,
  BookOpen,
  Bell,
  CreditCard,
  Gauge,
  Gift,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /**
   * Gets its own tab in the mobile bottom bar. Capped at four so the bar plus
   * the "More" trigger stays within comfortable thumb targets on a small phone.
   */
  primary?: boolean;
  /** Gated behind an admin role; hidden for regular traders. */
  adminOnly?: boolean;
};

export type NavSection = {
  title: string;
  items: NavItem[];
};

/**
 * Single source of truth for navigation.
 * The desktop sidebar, the mobile bottom bar, the "More" sheet and the page
 * header titles all read from here, so a route is added in exactly one place.
 */
export const NAV_SECTIONS: NavSection[] = [
  {
    title: "Trading",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, primary: true },
      { label: "Markets", href: "/markets", icon: CandlestickChart, primary: true },
      { label: "Journal", href: "/journal", icon: BookOpen, primary: true },
      // Risk is the fourth tab rather than Portfolio: a trader checks position
      // sizing many times a day and a holdings list rarely.
      { label: "Risk", href: "/risk", icon: Gauge, primary: true },
      { label: "Portfolio", href: "/portfolio", icon: Wallet },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "Alerts", href: "/alerts", icon: Bell },
      { label: "Referrals", href: "/referrals", icon: Gift },
      { label: "Billing", href: "/billing", icon: CreditCard },
      { label: "Settings", href: "/settings", icon: Settings },
      { label: "Admin", href: "/admin", icon: ShieldCheck, adminOnly: true },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((s) => s.items);

/** Tabs in the mobile bottom bar. */
export const MOBILE_PRIMARY_ITEMS = NAV_ITEMS.filter((i) => i.primary);

/** Everything else — surfaced through the mobile "More" sheet. */
export const MOBILE_SECONDARY_ITEMS = NAV_ITEMS.filter((i) => !i.primary);

/** Resolve the page title for a pathname, e.g. `/markets/BTC` -> "Markets". */
export function titleForPath(pathname: string) {
  const match = NAV_ITEMS.filter((i) => isActivePath(pathname, i.href)).sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
  return match?.label ?? "TraderForge";
}

/** True when `href` is the active route (exact, or a parent of the current). */
export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
