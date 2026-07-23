import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TradeForm } from "@/components/journal/trade-form";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Log a trade" };

export default function NewTradePage() {
  return (
    <div className="mx-auto w-full max-w-2xl">
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link href="/journal">
          <ArrowLeft />
          Back to journal
        </Link>
      </Button>

      <TradeForm />
    </div>
  );
}
