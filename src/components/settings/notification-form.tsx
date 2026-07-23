"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, Check, Loader2, Send } from "lucide-react";
import {
  saveNotificationSettings,
  type SettingsState,
} from "@/lib/settings/actions";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardBody, CardFooter } from "@/components/ui/card";

export function NotificationForm({
  telegramChatId,
  botConfigured,
}: {
  telegramChatId: string | null;
  botConfigured: boolean;
}) {
  const [state, formAction] = useActionState<SettingsState, FormData>(
    saveNotificationSettings,
    { error: null, saved: false },
  );

  return (
    <form action={formAction}>
      <Card>
        <CardHeader
          title="Notifications"
          icon={Send}
          hint="Where alert triggers get delivered"
        />

        <CardBody className="flex flex-col gap-4">
          {state.error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-loss-soft px-3 py-2.5 text-xs text-loss ring-1 ring-inset ring-loss/25"
            >
              <AlertTriangle className="mt-px size-3.5 shrink-0" />
              {state.error}
            </p>
          )}
          {state.saved && !state.error && (
            <p
              role="status"
              className="flex items-center gap-2 rounded-lg bg-gain-soft px-3 py-2.5 text-xs text-gain ring-1 ring-inset ring-gain/25"
            >
              <Check className="size-3.5" />
              Saved.
            </p>
          )}

          {!botConfigured && (
            <p className="rounded-lg bg-warn/10 px-3 py-2.5 text-xs text-warn ring-1 ring-inset ring-warn/25">
              <code className="font-mono">TELEGRAM_BOT_TOKEN</code> isn&apos;t
              set on the server, so nothing will be delivered yet. You can
              still save your chat id.
            </p>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-ink-muted">
              Telegram chat id
              <span className="ml-1.5 text-ink-faint">
                leave blank to disable
              </span>
            </span>
            <input
              name="telegramChatId"
              inputMode="numeric"
              autoComplete="off"
              defaultValue={telegramChatId ?? ""}
              placeholder="123456789"
              className="w-full rounded-lg bg-canvas px-3 py-2 font-mono text-sm tabular ring-1 ring-border-subtle transition-colors placeholder:font-sans placeholder:text-ink-faint hover:ring-border-strong focus:outline-none focus:ring-2 focus:ring-gain"
            />
          </label>
        </CardBody>

        <CardFooter>
          <SaveButton />
        </CardFooter>
      </Card>
    </form>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending} className="ml-auto">
      {pending ? <Loader2 className="animate-spin" /> : <Check />}
      {pending ? "Saving…" : "Save"}
    </Button>
  );
}
