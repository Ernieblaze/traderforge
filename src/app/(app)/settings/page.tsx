import type { Metadata } from "next";
import { Bell, User as UserIcon } from "lucide-react";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { NotificationForm } from "@/components/settings/notification-form";
import { getAppUser } from "@/lib/auth/user";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isTelegramConfigured } from "@/lib/notifications/telegram";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await getAppUser();

  let telegramChatId: string | null = null;
  if (isSupabaseConfigured && user) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("profiles")
      .select("telegram_chat_id")
      .eq("id", user.id)
      .maybeSingle();
    telegramChatId = data?.telegram_chat_id ?? null;
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Stagger className="flex flex-col gap-5">
        <StaggerItem>
          <Card>
            <CardHeader title="Account" icon={UserIcon} />
            <CardBody className="flex flex-wrap items-center gap-x-8 gap-y-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                  Name
                </p>
                <p className="mt-0.5 text-sm font-medium">
                  {user?.name ?? "Not signed in"}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                  Email
                </p>
                <p className="mt-0.5 text-sm">{user?.email ?? "—"}</p>
              </div>
              {user?.isAdmin && (
                <Badge tone="gold" className="ml-auto">
                  Admin
                </Badge>
              )}
            </CardBody>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <NotificationForm
            telegramChatId={telegramChatId}
            botConfigured={isTelegramConfigured}
          />
        </StaggerItem>

        <StaggerItem>
          <Card>
            <CardHeader title="Connecting Telegram" icon={Bell} />
            <CardBody className="flex flex-col gap-2 text-xs leading-relaxed text-ink-muted">
              <p>
                <strong className="text-ink">1.</strong> Open your TraderForge
                bot in Telegram and send it <code className="font-mono">/start</code>.
              </p>
              <p>
                <strong className="text-ink">2.</strong> It replies with your
                numeric chat id. Paste that above — not your @username, which
                the Bot API cannot message.
              </p>
              <p>
                <strong className="text-ink">3.</strong> Tick “Send to
                Telegram” on any alert rule. The evaluator delivers to this
                chat id when that rule fires.
              </p>
              <p className="text-ink-faint">
                Alerts are outbound only, so there is no webhook to expose and
                nothing listening on your account.
              </p>
            </CardBody>
          </Card>
        </StaggerItem>
      </Stagger>
    </div>
  );
}
