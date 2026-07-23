import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import type { InsightReport } from "@/lib/journal/insights";
import {
  byEmotion,
  bySetup,
  groupPerformance,
  type GroupPerformance,
} from "@/lib/journal/stats";
import type { JournalTrade } from "@/lib/journal/types";

/**
 * Optional LLM narrative on top of the deterministic analysis.
 *
 * The division of labour is deliberate and worth stating plainly: the
 * statistics in `insights.ts` are the analysis. Claude does **not** compute
 * anything here — it is handed the already-computed findings and asked to
 * write the coaching paragraph a human would write around them.
 *
 * Doing it this way means the numbers can never be hallucinated, the feature
 * degrades to "still works, just less prose" without an API key, and the cost
 * is one small request per refresh rather than one per page view.
 */

export const isAiInsightsEnabled = Boolean(process.env.ANTHROPIC_API_KEY);

export type AiNarrative = {
  headline: string;
  summary: string;
  /** Ranked, concrete things to change. */
  priorities: { title: string; why: string }[];
  encouragement: string;
};

/**
 * Response schema. Structured outputs mean the response is guaranteed to
 * parse — no defensive JSON scraping of a prose reply.
 */
const NARRATIVE_SCHEMA = {
  type: "object",
  properties: {
    headline: {
      type: "string",
      description: "One sentence, under 90 characters, stating the single most important takeaway.",
    },
    summary: {
      type: "string",
      description: "Two or three sentences summarizing how this trader is actually performing.",
    },
    priorities: {
      type: "array",
      description: "One to three ranked changes, most impactful first.",
      items: {
        type: "object",
        properties: {
          title: { type: "string", description: "The change, stated as an instruction." },
          why: { type: "string", description: "One sentence tying it to the data provided." },
        },
        required: ["title", "why"],
        additionalProperties: false,
      },
    },
    encouragement: {
      type: "string",
      description: "One sentence naming something the trader is genuinely doing well.",
    },
  },
  required: ["headline", "summary", "priorities", "encouragement"],
  additionalProperties: false,
} as const;

const SYSTEM_PROMPT = `You are a trading performance coach reviewing a trader's journal.

You are given statistics and findings that have ALREADY been computed from their trade log. Your job is to interpret them, not to recompute them.

Rules:
- Never invent a number. Only cite figures present in the data you are given.
- Never predict markets or recommend specific trades. You are reviewing behavior, not forecasting.
- Be direct. If the data says they are losing money, say so in the first sentence.
- Prioritize behavioral and risk-management changes over strategy changes — those are what the data can actually support.
- If the sample is small, say the conclusions are provisional.
- Write to the trader as "you". No preamble, no hedging boilerplate.`;

export async function generateNarrative(
  report: InsightReport,
  trades: JournalTrade[],
): Promise<AiNarrative | null> {
  if (!isAiInsightsEnabled) return null;

  const client = new Anthropic();

  try {
    const response = await client.messages.create({
      model: "claude-opus-4-8",
      max_tokens: 16000,
      // Adaptive thinking: Claude decides how much reasoning this warrants.
      // There is no token budget to tune on this model family.
      thinking: { type: "adaptive" },
      output_config: {
        effort: "medium",
        format: { type: "json_schema", schema: NARRATIVE_SCHEMA },
      },
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: buildPrompt(report, trades),
        },
      ],
    });

    const block = response.content.find((b) => b.type === "text");
    if (!block || block.type !== "text") return null;

    return JSON.parse(block.text) as AiNarrative;
  } catch (error) {
    // The deterministic report is always rendered; the narrative is additive.
    // A provider outage must degrade the panel, not break the page.
    console.error("[journal] narrative generation failed", error);
    return null;
  }
}

/**
 * Builds the user turn.
 *
 * Sends aggregates, never the raw trade log — it is smaller, cheaper, and
 * keeps individual entry prices and personal notes out of the request.
 */
function buildPrompt(report: InsightReport, trades: JournalTrade[]) {
  const { stats } = report;

  const lines = [
    "## Overall statistics",
    `Closed trades: ${stats.closedTrades} (${stats.openTrades} still open)`,
    `Net P&L: ${stats.netPnl.toFixed(2)}`,
    `Win rate: ${stats.winRate.toFixed(1)}%`,
    `Profit factor: ${stats.profitFactor?.toFixed(2) ?? "n/a (no losing trades yet)"}`,
    `Average win: ${stats.averageWin.toFixed(2)} | Average loss: ${stats.averageLoss.toFixed(2)}`,
    `Expectancy per trade: ${stats.expectancy.toFixed(2)}`,
    `Average R: ${stats.averageR?.toFixed(2) ?? "n/a (stops not recorded)"}`,
    `Max drawdown: ${stats.maxDrawdown.toFixed(2)}`,
    `Longest win streak: ${stats.longestWinStreak} | Longest loss streak: ${stats.longestLossStreak}`,
    `Average hold: ${Math.round(stats.averageHoldMinutes)} minutes`,
    "",
    "## Performance by setup",
    formatGroups(groupPerformance(trades, bySetup)),
    "",
    "## Performance by emotional state at entry",
    formatGroups(groupPerformance(trades, byEmotion)),
    "",
    "## Findings already identified by the rules engine",
    report.insights
      .map((i) => `- [${i.tone}] ${i.title} — ${i.detail}`)
      .join("\n") || "- none",
    "",
    "Write the review.",
  ];

  return lines.join("\n");
}

function formatGroups(groups: GroupPerformance[]) {
  if (groups.length === 0) return "- not recorded";
  return groups
    .map(
      (g) =>
        `- ${g.key}: ${g.trades} trades, ${g.winRate.toFixed(0)}% win rate, net ${g.netPnl.toFixed(2)}, ${g.expectancy.toFixed(2)} per trade`,
    )
    .join("\n");
}
