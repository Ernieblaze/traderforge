import Link from "next/link";
import { ChevronRight, Eye, Plus } from "lucide-react";
import { Card, CardHeader, CardFooter, EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkline } from "@/components/ui/sparkline";
import { directionTextClass, formatCurrency, formatPercent } from "@/lib/format";
import type { WatchlistItem } from "@/types";
import { cn } from "@/lib/utils";

/**
 * Top of the watchlist, with a trend line per row.
 *
 * Rendered as a list rather than a `<table>` on purpose — each row is a single
 * link target, and a list keeps the tap area unambiguous on mobile without
 * needing the dual table/card treatment `PositionsTable` uses.
 */
export function WatchlistPreview({ items }: { items: WatchlistItem[] }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Watchlist"
        icon={Eye}
        hint={`${items.length} symbols`}
        action={
          <Button asChild size="sm" variant="ghost" aria-label="Add symbol">
            <Link href="/markets">
              <Plus />
            </Link>
          </Button>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={Eye}
          title="Nothing on your watchlist"
          description="Track symbols to see price, trend and alerts at a glance."
          action={
            <Button asChild size="sm" variant="outline">
              <Link href="/markets">Browse markets</Link>
            </Button>
          }
        />
      ) : (
        <ul className="flex-1 divide-y divide-border-subtle">
          {items.slice(0, 5).map((item) => (
            <WatchRow key={item.id} item={item} />
          ))}
        </ul>
      )}

      <CardFooter>
        <Button asChild variant="ghost" size="sm" className="ml-auto">
          <Link href="/markets">
            Open markets
            <ChevronRight />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}

function WatchRow({ item }: { item: WatchlistItem }) {
  const up = item.changePercent >= 0;

  return (
    <li>
      <Link
        href={`/markets/${item.symbol}`}
        className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-elevated/50"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{item.symbol}</p>
          <p className="truncate text-[11px] text-ink-faint">{item.name}</p>
        </div>

        {/* Hidden on the narrowest phones where the numbers matter more. */}
        <span className="hidden shrink-0 xs:block">
          <Sparkline
            data={item.trend}
            direction={up ? "up" : "down"}
            width={72}
            height={26}
          />
        </span>

        <div className="w-24 shrink-0 text-right">
          <p className="font-mono text-sm tabular">
            {formatCurrency(item.price)}
          </p>
          <p
            className={cn(
              "font-mono text-xs tabular",
              directionTextClass(item.changePercent),
            )}
          >
            {formatPercent(item.changePercent)}
          </p>
        </div>
      </Link>
    </li>
  );
}
