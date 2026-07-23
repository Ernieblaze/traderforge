"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

export type SettingsState = { error: string | null; saved: boolean };

/**
 * Saves notification settings.
 *
 * The Telegram chat id is the numeric id the bot reports back after the user
 * sends it `/start` — not their @username, which the Bot API can't message.
 * Validated as digits (optionally negative, for group chats) so a pasted
 * username fails here with a useful message instead of silently never
 * delivering an alert.
 */
export async function saveNotificationSettings(
  _prev: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in.", saved: false };

  const raw = String(formData.get("telegramChatId") ?? "").trim();

  if (raw && !/^-?\d{5,20}$/.test(raw)) {
    return {
      error:
        "That doesn't look like a chat id. It's a number like 123456789 — send /start to the bot and it will tell you yours.",
      saved: false,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      // Empty string clears it — that's how a user turns Telegram off.
      telegram_chat_id: raw || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    console.error("[settings] saveNotificationSettings", error);
    return { error: "Could not save your settings.", saved: false };
  }

  revalidatePath("/settings");
  return { error: null, saved: true };
}
