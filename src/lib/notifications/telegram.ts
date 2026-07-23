import type { AlertSeverity } from "@/lib/alerts/rules";

/**
 * Telegram delivery.
 *
 * Pairing flow: the user opens `t.me/<your_bot>`, sends `/start`, and the bot
 * replies with their numeric chat id — which they paste into Settings, landing
 * in `profiles.telegram_chat_id`. That is the whole handshake; there is no
 * webhook to run for outbound-only alerts.
 */

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

export const isTelegramConfigured = Boolean(BOT_TOKEN);

const SEVERITY_MARK: Record<AlertSeverity, string> = {
  critical: "🔴",
  warning: "🟠",
  info: "🔵",
};

export type TelegramAlert = {
  severity: AlertSeverity;
  symbol: string;
  title: string;
  detail: string;
  price: number;
  ruleName: string;
  timeframe: string;
};

/**
 * Sends one alert. Returns whether it was delivered — the caller records that
 * on the event row rather than throwing, because a Telegram outage must not
 * abort the evaluation pass for every other rule in the batch.
 */
export async function sendTelegramAlert(
  chatId: string,
  alert: TelegramAlert,
): Promise<boolean> {
  if (!BOT_TOKEN) return false;

  const text = [
    `${SEVERITY_MARK[alert.severity]} <b>${escapeHtml(alert.title)}</b>`,
    "",
    escapeHtml(alert.detail),
    "",
    `<b>${escapeHtml(alert.symbol)}</b> · ${escapeHtml(alert.timeframe)} · <code>${alert.price}</code>`,
    `<i>Rule: ${escapeHtml(alert.ruleName)}</i>`,
  ].join("\n");

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
        // Without a timeout a hung Telegram connection would stall the whole
        // cron invocation until the platform kills it.
        signal: AbortSignal.timeout(8_000),
      },
    );

    if (!response.ok) {
      console.error(
        `[telegram] send failed (${response.status})`,
        await response.text().catch(() => ""),
      );
      return false;
    }
    return true;
  } catch (error) {
    console.error("[telegram] send threw", error);
    return false;
  }
}

/**
 * `parse_mode: HTML` means an unescaped `<` in a symbol or rule name would
 * make Telegram reject the whole message.
 */
function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
