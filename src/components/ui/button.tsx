import { Slot } from "@/components/ui/slot";
import { cn } from "@/lib/utils";

/**
 * The only button in the app.
 *
 * Variants are semantic, not decorative: pick `gain` for confirming a buy,
 * `loss` for a sell/close, `gold` for upgrade + billing CTAs. That keeps the
 * trading color language consistent without each page re-deciding it.
 */

const VARIANTS = {
  primary:
    "bg-gain text-canvas font-semibold hover:bg-emerald-400 active:bg-emerald-500 shadow-lg shadow-gain/20 hover:shadow-gain/30",
  secondary:
    "bg-elevated text-ink ring-1 ring-border-subtle hover:ring-border-strong hover:bg-elevated/70",
  ghost: "text-ink-muted hover:bg-elevated hover:text-ink",
  outline:
    "ring-1 ring-border-strong text-ink hover:bg-elevated hover:ring-ink-faint",
  gold: "bg-gold text-canvas font-semibold hover:brightness-110 shadow-lg shadow-gold/20",
  loss: "bg-loss text-white font-semibold hover:brightness-110 shadow-lg shadow-loss/20",
} as const;

const SIZES = {
  sm: "h-8 gap-1.5 px-3 text-xs rounded-lg",
  md: "h-9.5 gap-2 px-4 text-sm rounded-lg",
  lg: "h-11 gap-2 px-5 text-sm rounded-xl",
  icon: "size-9 rounded-lg",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;
export type ButtonSize = keyof typeof SIZES;

export function Button({
  variant = "secondary",
  size = "md",
  asChild = false,
  className,
  ...props
}: React.ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Render as the single child element — use to style a `<Link>`. */
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap",
        // A short, slightly springy press keeps buttons feeling physical.
        "transition-[background-color,box-shadow,transform,color] duration-200 ease-[var(--ease-out-expo)]",
        "active:scale-[0.97]",
        "disabled:pointer-events-none disabled:opacity-45",
        "[&_svg]:size-4 [&_svg]:shrink-0",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
}
