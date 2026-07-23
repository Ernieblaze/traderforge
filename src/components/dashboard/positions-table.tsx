import {
  positionPnl,
  positionPnlPercent,
  positionValue,
  type Position,
} from "@/types";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  directionTextClass,
  formatCurrency,
  formatPercent,
  formatSignedCurrency,
} from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Open positions.
 *
 * Two renderings of the same rows: a real table from `sm` up, stacked rows
 * below it — a horizontally scrolling table with six numeric columns is
 * miserable on a phone, and the two least useful columns are the ones that
 * would survive the scroll.
 */
export function PositionsTable({ positions }: { positions: Position[] }) {
  return (
    <>
      <div className="hidden sm:block">
        <Table>
          <THead>
            <TR>
              <TH>Symbol</TH>
              <TH numeric>Qty</TH>
              <TH numeric>Entry</TH>
              <TH numeric>Last</TH>
              <TH numeric className="hidden md:table-cell">
                Value
              </TH>
              <TH numeric>P&amp;L</TH>
            </TR>
          </THead>
          <TBody>
            {positions.map((p) => {
              const pnl = positionPnl(p);
              return (
                <TR key={p.id} interactive>
                  <TD>
                    <SymbolCell position={p} />
                  </TD>
                  <TD numeric muted>
                    {p.quantity}
                  </TD>
                  <TD numeric muted>
                    {formatCurrency(p.entryPrice)}
                  </TD>
                  <TD numeric>{formatCurrency(p.lastPrice)}</TD>
                  <TD numeric muted className="hidden md:table-cell">
                    {formatCurrency(positionValue(p))}
                  </TD>
                  <TD numeric className={cn("font-medium", directionTextClass(pnl))}>
                    {formatSignedCurrency(pnl)}
                    <span className="block text-[11px] opacity-70">
                      {formatPercent(positionPnlPercent(p))}
                    </span>
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </div>

      <ul className="divide-y divide-border-subtle sm:hidden">
        {positions.map((p) => {
          const pnl = positionPnl(p);
          return (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3">
              <SymbolCell position={p} />
              <div className="ml-auto text-right">
                <p className="font-mono text-sm tabular">
                  {formatCurrency(p.lastPrice)}
                </p>
                <p
                  className={cn(
                    "font-mono text-xs tabular",
                    directionTextClass(pnl),
                  )}
                >
                  {formatSignedCurrency(pnl)} ·{" "}
                  {formatPercent(positionPnlPercent(p))}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function SymbolCell({ position }: { position: Position }) {
  return (
    <div className="flex items-center gap-2.5">
      <Badge tone={position.side === "long" ? "gain" : "loss"}>
        {position.side}
      </Badge>
      <span>
        <span className="font-medium">{position.symbol}</span>
        <span className="block text-[11px] text-ink-faint">
          {position.name}
        </span>
      </span>
    </div>
  );
}
