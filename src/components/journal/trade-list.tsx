import { format, parseISO } from "date-fns";
import { NotebookPen } from "lucide-react";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/card";
import {
  isClosed,
  tradePnl,
  tradeR,
  tradeReturnPercent,
  type JournalTrade,
} from "@/lib/journal/types";
import {
  directionTextClass,
  formatCurrency,
  formatPercent,
  formatSignedCurrency,
} from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * The trade log.
 *
 * R is shown next to dollar P&L because it is the only column that lets two
 * differently-sized trades be compared honestly. It reads "—" when no stop was
 * recorded, which is itself the signal the insight engine picks up on.
 */
export function TradeList({ trades }: { trades: JournalTrade[] }) {
  if (trades.length === 0) {
    return (
      <EmptyState
        icon={NotebookPen}
        title="No trades logged yet"
        description="The analysis panel needs about five closed trades before it can tell signal from noise."
      />
    );
  }

  return (
    <>
      <div className="hidden sm:block">
        <Table>
          <THead>
            <TR>
              <TH>Trade</TH>
              <TH className="hidden lg:table-cell">Setup</TH>
              <TH className="hidden xl:table-cell">Feeling</TH>
              <TH numeric>Entry</TH>
              <TH numeric>Exit</TH>
              <TH numeric>R</TH>
              <TH numeric>P&amp;L</TH>
            </TR>
          </THead>
          <TBody>
            {trades.map((trade) => {
              const closed = isClosed(trade);
              const pnl = closed ? tradePnl(trade) : null;
              const r = closed ? tradeR(trade) : null;

              return (
                <TR key={trade.id} interactive>
                  <TD>
                    <TradeCell trade={trade} />
                  </TD>
                  <TD muted className="hidden lg:table-cell">
                    {trade.setup ?? "—"}
                  </TD>
                  <TD className="hidden xl:table-cell">
                    {trade.emotion ? (
                      <Badge tone={emotionTone(trade.emotion)}>
                        {trade.emotion}
                      </Badge>
                    ) : (
                      <span className="text-ink-faint">—</span>
                    )}
                  </TD>
                  <TD numeric muted>
                    {formatCurrency(trade.entryPrice)}
                  </TD>
                  <TD numeric muted>
                    {trade.exitPrice === null
                      ? "open"
                      : formatCurrency(trade.exitPrice)}
                  </TD>
                  <TD
                    numeric
                    className={r === null ? "text-ink-faint" : directionTextClass(r)}
                  >
                    {r === null ? "—" : `${r > 0 ? "+" : ""}${r.toFixed(2)}R`}
                  </TD>
                  <TD
                    numeric
                    className={cn("font-medium", pnl === null ? "text-ink-faint" : directionTextClass(pnl))}
                  >
                    {pnl === null ? "—" : formatSignedCurrency(pnl)}
                    {closed && (
                      <span className="block text-[11px] opacity-70">
                        {formatPercent(tradeReturnPercent(trade))}
                      </span>
                    )}
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </div>

      <ul className="divide-y divide-border-subtle sm:hidden">
        {trades.map((trade) => {
          const pnl = isClosed(trade) ? tradePnl(trade) : null;
          return (
            <li key={trade.id} className="flex items-center gap-3 px-4 py-3">
              <TradeCell trade={trade} />
              <div className="ml-auto text-right">
                <p
                  className={cn(
                    "font-mono text-sm tabular",
                    pnl === null ? "text-ink-faint" : directionTextClass(pnl),
                  )}
                >
                  {pnl === null ? "open" : formatSignedCurrency(pnl)}
                </p>
                <p className="text-[11px] text-ink-faint">
                  {trade.setup ?? "no setup"}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function TradeCell({ trade }: { trade: JournalTrade }) {
  return (
    <div className="flex items-center gap-2.5">
      <Badge tone={trade.side === "long" ? "gain" : "loss"}>{trade.side}</Badge>
      <span>
        <span className="font-medium">{trade.symbol}</span>
        <span className="block text-[11px] text-ink-faint">
          {format(parseISO(trade.entryAt), "MMM d, HH:mm")}
        </span>
      </span>
    </div>
  );
}

/** Colors the states that correlate with bad decisions, without moralizing. */
function emotionTone(emotion: string) {
  const risky = ["fomo", "revenge", "greedy", "anxious"];
  return risky.includes(emotion.toLowerCase()) ? "loss" : "neutral";
}
