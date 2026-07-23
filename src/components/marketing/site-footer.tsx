import Link from "next/link";

/** Marketing footer. Links are anchors within the page + the sign-in route. */
export function SiteFooter() {
  const columns: { title: string; links: [string, string][] }[] = [
    {
      title: "Product",
      links: [
        ["Features", "#features"],
        ["Pricing", "#pricing"],
        ["Referrals", "#referrals"],
      ],
    },
    {
      title: "Account",
      links: [
        ["Sign in", "/login"],
        ["Dashboard", "/dashboard"],
      ],
    },
    {
      title: "Legal",
      links: [
        ["Terms", "/terms"],
        ["Privacy", "/privacy"],
      ],
    },
  ];

  return (
    <footer className="border-t border-border-subtle">
      <div className="mx-auto max-w-6xl px-5 py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-gain to-emerald-700 text-sm font-bold text-canvas">
                TF
              </span>
              <span className="text-[15px] font-semibold tracking-tight">
                Trader<span className="text-gold">Forge</span>
              </span>
            </Link>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-ink-faint">
              A premium workspace for traders who treat it like a business —
              journal, risk, and the analytics that show your real edge.
            </p>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-faint">
                {column.title}
              </p>
              <ul className="mt-3 flex flex-col gap-2">
                {column.links.map(([label, href]) => (
                  <li key={label}>
                    <Link
                      href={href}
                      className="text-sm text-ink-muted transition-colors hover:text-ink"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border-subtle pt-6 sm:flex-row">
          <p className="text-xs text-ink-faint">
            © {new Date().getUTCFullYear()} TraderForge. All rights reserved.
          </p>
          <p className="text-xs text-ink-faint">
            Trading involves risk. Nothing here is financial advice.
          </p>
        </div>
      </div>
    </footer>
  );
}
