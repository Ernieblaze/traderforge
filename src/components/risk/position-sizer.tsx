"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Calculator, TriangleAlert } from "lucide-react";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { calculatePosition } from "@/lib/risk/calculator";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Position size calculator.
 *
 * Recomputes on every keystroke rather than behind a "Calculate" button —
 * this is a tool for exploring "what if my stop were here instead", and a
 * submit step turns that into a chore. The math is `calculatePosition`, which
 * is pure and lives in `lib/risk/` so it can be tested away from the UI.
 *
 * Inputs are strings, not numbers: a controlled numeric input that coerces
 * mid-typing fights the user (typing "0.5" passes through the empty string
 * and "0."). Coercion happens once, at calculation time.
 */
export function PositionSizer({
  balance,
  defaultRiskPercent,
  maxPositionPercent,
}: {
  balance: number;
  defaultRiskPercent: number;
  maxPositionPercent: number;
}) {
  const [riskPercent, setRiskPercent] = useState(String(defaultRiskPercent));
  const [entry, setEntry] = useState("");
  const [stop, setStop] = useState("");
  const [target, setTarget] = useState("");

  const result = useMemo(
    () =>
      calculatePosition({
        balance,
        riskPercent: Number(riskPercent),
        entry: Number(entry),
        stop: Number(stop),
        target: target === "" ? null : Number(target),
        maxPositionPercent,
      }),
    [balance, riskPercent, entry, stop, target, maxPositionPercent],
  );

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Position sizer"
        icon={Calculator}
        hint="Sized from your stop, not a fixed notional"
        action={
          result && (
            <Badge tone={result.direction === "long" ? "gain" : "loss"}>
              {result.direction}
            </Badge>
          )
        }
      />

      <CardBody className="flex flex-1 flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Risk"
            suffix="%"
            value={riskPercent}
            onChange={setRiskPercent}
            step="0.1"
          />
          <NumberField
            label="Entry"
            value={entry}
            onChange={setEntry}
            placeholder="0.00"
          />
          <NumberField
            label="Stop loss"
            value={stop}
            onChange={setStop}
            placeholder="0.00"
          />
          <NumberField
            label="Target"
            hint="optional"
            value={target}
            onChange={setTarget}
            placeholder="0.00"
          />
        </div>

        {/* Quick-risk chips — the values people actually use. */}
        <div className="flex flex-wrap gap-1.5">
          {[0.25, 0.5, 1, 2].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setRiskPercent(String(preset))}
              className={cn(
                "rounded-lg px-2.5 py-1 font-mono text-xs font-medium ring-1 transition-colors",
                Number(riskPercent) === preset
                  ? "bg-gain-soft text-gain ring-gain/30"
                  : "text-ink-faint ring-border-subtle hover:text-ink-muted hover:ring-border-strong",
              )}
            >
              {preset}%
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {result ? (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="mt-auto flex flex-col gap-3"
            >
              <div className="rounded-xl bg-canvas/60 p-4 ring-1 ring-border-subtle">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-faint">
                  Position size
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular text-gain">
                  <AnimatedNumber
                    value={result.positionSize}
                    format="units"
                  />
                  <span className="ml-1.5 text-sm font-normal text-ink-muted">
                    units
                  </span>
                </p>
                <p className="mt-1 font-mono text-xs text-ink-faint tabular">
                  {formatCurrency(result.notional)} notional ·{" "}
                  {result.notionalPercent.toFixed(1)}% of account
                </p>
              </div>

              <dl className="grid grid-cols-3 gap-2">
                <Metric
                  label="At risk"
                  value={formatCurrency(result.riskAmount)}
                  tone="loss"
                />
                <Metric
                  label="Per unit"
                  value={formatCurrency(result.riskPerUnit)}
                />
                <Metric
                  label="R:R"
                  value={
                    result.rewardToRisk === null
                      ? "—"
                      : `${result.rewardToRisk.toFixed(2)}:1`
                  }
                  tone={
                    result.rewardToRisk !== null && result.rewardToRisk >= 2
                      ? "gain"
                      : undefined
                  }
                />
              </dl>

              {result.cappedByPositionLimit && (
                <p className="flex items-start gap-2 rounded-lg bg-warn/10 px-3 py-2.5 text-xs text-warn ring-1 ring-inset ring-warn/25">
                  <TriangleAlert className="mt-px size-3.5 shrink-0" />
                  <span>
                    Capped by your {maxPositionPercent}% position limit. Your
                    stop is tight enough that pure risk sizing would need{" "}
                    <span className="font-mono">
                      {result.uncappedPositionSize.toFixed(2)}
                    </span>{" "}
                    units — more concentration than your rules allow.
                  </span>
                </p>
              )}

              {result.rewardToRisk !== null && result.rewardToRisk < 1 && (
                <p className="rounded-lg bg-loss-soft px-3 py-2.5 text-xs text-loss ring-1 ring-inset ring-loss/25">
                  Your target is closer than your stop. You would need to be
                  right more than{" "}
                  {((1 / (1 + result.rewardToRisk)) * 100).toFixed(0)}% of the
                  time just to break even.
                </p>
              )}
            </motion.div>
          ) : (
            <motion.p
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mt-auto rounded-xl bg-canvas/40 px-4 py-6 text-center text-xs text-ink-faint ring-1 ring-border-subtle"
            >
              {balance <= 0
                ? "Set your account balance above to size positions."
                : "Enter an entry and a stop to size the position."}
            </motion.p>
          )}
        </AnimatePresence>
      </CardBody>
    </Card>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "gain" | "loss";
}) {
  return (
    <div className="rounded-lg bg-elevated/50 px-3 py-2">
      <dt className="text-[10px] uppercase tracking-wider text-ink-faint">
        {label}
      </dt>
      <dd
        className={cn(
          "mt-0.5 font-mono text-sm font-medium tabular",
          tone === "loss" && "text-loss",
          tone === "gain" && "text-gain",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function NumberField({
  label,
  hint,
  suffix,
  value,
  onChange,
  step = "any",
  placeholder,
}: {
  label: string;
  hint?: string;
  suffix?: string;
  value: string;
  onChange: (value: string) => void;
  step?: string;
  placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-ink-muted">
        {label}
        {hint && <span className="ml-1.5 text-ink-faint">{hint}</span>}
      </span>
      <div className="relative">
        <input
          type="number"
          inputMode="decimal"
          step={step}
          min="0"
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className={cn(
            "w-full rounded-lg bg-canvas px-3 py-2 font-mono text-sm text-ink tabular ring-1 ring-border-subtle transition-colors",
            "placeholder:text-ink-faint hover:ring-border-strong focus:outline-none focus:ring-2 focus:ring-gain",
            suffix && "pr-8",
          )}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-faint">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
}
