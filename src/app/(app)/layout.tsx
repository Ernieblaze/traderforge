import { Sidebar } from "@/components/nav/sidebar";
import { MobileNav } from "@/components/nav/mobile-nav";
import { Topbar } from "@/components/nav/topbar";
import { getAppUser } from "@/lib/auth/user";
import { countUnreadAlerts } from "@/lib/alerts/queries";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { MOCK_ALERTS } from "@/lib/mock-data";

/**
 * Authenticated app shell.
 *
 * `(app)` is a route group: it wraps every signed-in page with the sidebar and
 * bottom nav without adding an `/app` segment to any URL. Marketing pages and
 * `/login` live outside it and stay chrome-free.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAppUser();

  // Real count once the database is wired up; the demo alerts keep the badge
  // meaningful while the app is being worked on without a backend.
  const unreadAlerts = isSupabaseConfigured
    ? await countUnreadAlerts()
    : MOCK_ALERTS.filter((a) => !a.read).length;

  return (
    <div className="flex min-h-dvh">
      <Sidebar isAdmin={user?.isAdmin} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar user={user} unreadAlerts={unreadAlerts} />
        {/* Bottom padding clears the fixed mobile tab bar. */}
        <main className="flex-1 px-4 pb-24 pt-5 lg:px-6 lg:pb-8">
          {children}
        </main>
      </div>

      <MobileNav isAdmin={user?.isAdmin} />
    </div>
  );
}
