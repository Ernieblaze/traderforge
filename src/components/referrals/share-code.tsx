"use client";

import { useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Copyable referral code + link.
 *
 * Client component only because it needs the clipboard and a transient "copied"
 * state — the values themselves are computed on the server and passed in.
 */
export function ShareCode({ code, link }: { code: string; link: string }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <CopyField label="Your code" value={code} mono icon={Check} />
      <CopyField label="Your link" value={link} icon={Link2} grow />
    </div>
  );
}

function CopyField({
  label,
  value,
  mono = false,
  grow = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  grow?: boolean;
  icon?: unknown;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      // Reset so the affordance is reusable; short enough to feel responsive.
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard can be blocked (insecure context, permissions). Select-to-copy
      // still works, so fail quietly rather than throwing an error at the user.
    }
  }

  return (
    <div className={cn("flex flex-col gap-1.5", grow && "flex-1")}>
      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-faint">
        {label}
      </span>
      <button
        type="button"
        onClick={copy}
        className="group flex items-center gap-2 rounded-lg bg-canvas px-3 py-2.5 text-left ring-1 ring-border-subtle transition-colors hover:ring-border-strong"
      >
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-sm",
            mono && "font-mono tracking-wide",
          )}
        >
          {value}
        </span>
        {copied ? (
          <Check className="size-4 shrink-0 text-gain" />
        ) : (
          <Copy className="size-4 shrink-0 text-ink-faint transition-colors group-hover:text-ink-muted" />
        )}
      </button>
    </div>
  );
}
