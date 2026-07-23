import { cn } from "@/lib/utils";

const TONES = {
  neutral: "bg-elevated text-ink-muted ring-border-subtle",
  gain: "bg-gain-soft text-gain ring-gain/25",
  loss: "bg-loss-soft text-loss ring-loss/25",
  gold: "bg-gold-soft text-gold ring-gold/25",
  info: "bg-info/15 text-info ring-info/25",
  warn: "bg-warn/15 text-warn ring-warn/25",
} as const;

export type BadgeTone = keyof typeof TONES;

/** Small status pill — long/short, alert severity, plan tier. */
export function Badge({
  tone = "neutral",
  className,
  ...props
}: React.ComponentProps<"span"> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset",
        "[&_svg]:size-3",
        TONES[tone],
        className,
      )}
      {...props}
    />
  );
}

/** Maps a signed number to the matching badge tone. */
export function toneForDelta(value: number): BadgeTone {
  return value > 0 ? "gain" : value < 0 ? "loss" : "neutral";
}
