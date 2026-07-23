import { cn } from "@/lib/utils";

/**
 * Base surface for every panel in the app.
 *
 * `interactive` adds the lift-on-hover treatment — use it for cards that are
 * clickable or that summarize a drill-down, not for static containers.
 */
export function Card({
  className,
  interactive = false,
  ...props
}: React.ComponentProps<"div"> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        "panel overflow-hidden rounded-xl",
        interactive && "panel-interactive",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  title,
  hint,
  action,
  icon: Icon,
  className,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 border-b border-border-subtle px-5 py-3.5",
        className,
      )}
    >
      {Icon && <Icon className="size-4 shrink-0 text-ink-faint" />}
      <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
      {hint && <p className="truncate text-xs text-ink-faint">{hint}</p>}
      {action && <div className="ml-auto shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("p-5", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 border-t border-border-subtle px-5 py-3",
        className,
      )}
      {...props}
    />
  );
}

/** Centered placeholder for a card with nothing to show yet. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-elevated text-ink-faint">
        <Icon className="size-4.5" />
      </span>
      <p className="text-sm font-medium">{title}</p>
      {description && (
        <p className="max-w-xs text-xs text-ink-faint">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
