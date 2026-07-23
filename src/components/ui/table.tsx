import { cn } from "@/lib/utils";

/**
 * Table primitives with the trading defaults baked in: tabular figures,
 * hairline row dividers, right-aligned numeric columns.
 *
 * These are server components — no interactivity, so no client bundle cost.
 * Wrap in `<TableScroll>` if a table can genuinely exceed the viewport; prefer
 * a stacked card list on mobile (see `PositionsTable`) over horizontal scroll.
 */

export function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <table
      className={cn("w-full border-collapse text-sm tabular", className)}
      {...props}
    />
  );
}

export function TableScroll({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return <div className={cn("overflow-x-auto", className)} {...props} />;
}

export function THead({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      className={cn(
        "text-left text-[11px] uppercase tracking-[0.1em] text-ink-faint",
        className,
      )}
      {...props}
    />
  );
}

export function TBody(props: React.ComponentProps<"tbody">) {
  return <tbody {...props} />;
}

export function TR({
  className,
  interactive = false,
  ...props
}: React.ComponentProps<"tr"> & { interactive?: boolean }) {
  return (
    <tr
      className={cn(
        "border-t border-border-subtle first:border-t-0",
        interactive && "transition-colors duration-150 hover:bg-elevated/60",
        className,
      )}
      {...props}
    />
  );
}

export function TH({
  className,
  numeric = false,
  ...props
}: React.ComponentProps<"th"> & { numeric?: boolean }) {
  return (
    <th
      scope="col"
      className={cn(
        "px-5 py-2.5 font-medium",
        numeric && "text-right",
        className,
      )}
      {...props}
    />
  );
}

export function TD({
  className,
  numeric = false,
  muted = false,
  ...props
}: React.ComponentProps<"td"> & { numeric?: boolean; muted?: boolean }) {
  return (
    <td
      className={cn(
        "px-5 py-3",
        numeric && "text-right font-mono",
        muted && "text-ink-muted",
        className,
      )}
      {...props}
    />
  );
}
