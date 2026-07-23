import { cn } from "@/lib/utils";

const TONES = {
  gain: "bg-gain",
  warn: "bg-warn",
  loss: "bg-loss",
  gold: "bg-gold",
  info: "bg-info",
} as const;

export type MeterTone = keyof typeof TONES;

/**
 * Horizontal usage bar for risk limits (margin used, daily loss, exposure).
 *
 * Exposed as a real `progressbar` so screen readers announce the number — the
 * color alone must never be the only signal that a limit is close.
 */
export function Meter({
  value,
  max = 100,
  tone = "gain",
  label,
  className,
}: {
  value: number;
  max?: number;
  tone?: MeterTone;
  label: string;
  className?: string;
}) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full bg-elevated",
        className,
      )}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-700 ease-[var(--ease-out-expo)]",
          TONES[tone],
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/** Green under 60% of a limit, amber to 85%, red above. */
export function toneForUsage(pct: number): MeterTone {
  if (pct >= 85) return "loss";
  if (pct >= 60) return "warn";
  return "gain";
}
