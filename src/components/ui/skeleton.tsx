import { cn } from "@/lib/utils";

/** Shimmering placeholder. Pair with `loading.tsx` for route-level fallbacks. */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      className={cn("skeleton rounded-md", className)}
      {...props}
    />
  );
}

/** Full-card placeholder matching the height of a `<StatCard />`. */
export function StatCardSkeleton() {
  return (
    <div className="panel flex flex-col gap-3 rounded-xl p-5">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="h-7 w-32" />
      <Skeleton className="h-3 w-24" />
    </div>
  );
}
