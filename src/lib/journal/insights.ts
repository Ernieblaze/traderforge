import {
  byEmotion,
  bySetup,
  bySymbol,
  byWeekday,
  computeStats,
  groupPerformance,
  type GroupPerformance,
  type JournalStats,
} from "@/lib/journal/stats";
import { isClosed, tradeR, type JournalTrade } from "@/lib/journal/types";

/**
 * Deterministic performance analysis.
 *
 * This is the engine behind the "insights" panel. It is **statistics, not a
 * language model** — every finding below is a rule with an explicit threshold,
 * so it is reproducible, free, instant, and can be unit-tested. The optional
 * Claude narrative in `ai.ts` reads these findings; it does not replace them.
 *
 * The recurring guard is `MIN_SAMPLE`. Telling someone their "breakout setup
 * has a 100% win rate" off two trades is worse than saying nothing — it is a
 * confident statement about noise, and they may size up on it.
 */

const MIN_SAMPLE = 5;

export type InsightTone = "positive" | "negative" | "neutral";

export type Insight = {
  id: string;
  tone: InsightTone;
  title: string;
  detail: string;
  /** What to actually do about it. */
  action?: string;
};

export type InsightReport = {
  headline: string;
  stats: JournalStats;
  insights: Insight[];
  /** Enough data for the findings to mean anything? */
  sufficientData: boolean;
};

export function analyzeJournal(trades: JournalTrade[]): InsightReport {
  const stats = computeStats(trades);
  const closed = trades.filter(isClosed);
  const insights: Insight[] = [];

  if (closed.length < MIN_SAMPLE) {
    return {
      headline: `${closed.length} closed trade${closed.length === 1 ? "" : "s"} logged`,
      stats,
      insights: [
        {
          id: "need-data",
          tone: "neutral",
          title: "Not enough history yet",
          detail: `Analysis needs at least ${MIN_SAMPLE} closed trades before any pattern is distinguishable from luck. You have ${closed.length}.`,
          action: "Keep logging — especially the setup and how you felt.",
        },
      ],
      sufficientData: false,
    };
  }

  // --- Edge: does the system make money at all? ---------------------------
  if (stats.profitFactor !== null) {
    if (stats.profitFactor >= 1.5) {
      insights.push({
        id: "profit-factor-strong",
        tone: "positive",
        title: `Profit factor is ${stats.profitFactor.toFixed(2)}`,
        detail: `You make $${stats.profitFactor.toFixed(2)} for every $1.00 lost. Anything above 1.5 is a genuine edge worth protecting.`,
        action: "Focus on consistency of size rather than finding new setups.",
      });
    } else if (stats.profitFactor < 1) {
      insights.push({
        id: "profit-factor-weak",
        tone: "negative",
        title: `Profit factor is ${stats.profitFactor.toFixed(2)}`,
        detail: `Losses currently outweigh wins. Net result across ${stats.closedTrades} trades is ${money(stats.netPnl)}.`,
        action:
          "Before adding size, cut to the single setup with the best expectancy below.",
      });
    }
  }

  // --- Payoff geometry: win rate vs. reward-to-risk -----------------------
  // A low win rate is only a problem if the winners aren't big enough to
  // cover it — those two numbers only mean something together.
  if (stats.averageLoss > 0) {
    const payoff = stats.averageWin / stats.averageLoss;
    const breakEvenRate = (1 / (1 + payoff)) * 100;

    if (stats.winRate < breakEvenRate - 5) {
      insights.push({
        id: "payoff-mismatch",
        tone: "negative",
        title: "Winners are too small for your hit rate",
        detail: `Your average win is ${payoff.toFixed(2)}x your average loss, which needs a ${breakEvenRate.toFixed(0)}% win rate to break even — you're at ${stats.winRate.toFixed(0)}%.`,
        action: "Either hold winners longer or tighten stops. Both fix the gap.",
      });
    } else if (payoff >= 2 && stats.winRate >= 40) {
      insights.push({
        id: "payoff-strong",
        tone: "positive",
        title: "Your payoff ratio is doing the work",
        detail: `Average win is ${payoff.toFixed(2)}x average loss at a ${stats.winRate.toFixed(0)}% hit rate. You don't need to be right often.`,
      });
    }
  }

  // --- Setups -------------------------------------------------------------
  const setups = groupPerformance(trades, bySetup).filter(
    (g) => g.trades >= MIN_SAMPLE,
  );
  const best = setups[0];
  const worst = setups[setups.length - 1];

  if (best && best.netPnl > 0) {
    insights.push({
      id: `setup-best-${best.key}`,
      tone: "positive",
      title: `"${best.key}" is your most profitable setup`,
      detail: describeGroup(best),
      action: "This is the one to size up on, not the one you find exciting.",
    });
  }

  if (worst && worst !== best && worst.netPnl < 0) {
    insights.push({
      id: `setup-worst-${worst.key}`,
      tone: "negative",
      title: `"${worst.key}" is costing you money`,
      detail: describeGroup(worst),
      action: `Stop trading it for 30 days and re-measure. Removing it would have moved you to ${money(stats.netPnl - worst.netPnl)}.`,
    });
  }

  // --- Emotional state ----------------------------------------------------
  // The highest-value column in the journal: it is the only one that points
  // at a change in behavior rather than a change in strategy.
  const emotions = groupPerformance(trades, byEmotion).filter(
    (g) => g.trades >= MIN_SAMPLE,
  );
  const worstEmotion = emotions[emotions.length - 1];

  if (worstEmotion && worstEmotion.netPnl < 0) {
    insights.push({
      id: `emotion-${worstEmotion.key}`,
      tone: "negative",
      title: `Trades tagged "${worstEmotion.key}" lose money`,
      detail: describeGroup(worstEmotion),
      action: `Add a pre-trade check: if you feel ${worstEmotion.key}, don't take the entry.`,
    });
  }

  const bestEmotion = emotions[0];
  if (bestEmotion && bestEmotion !== worstEmotion && bestEmotion.netPnl > 0) {
    insights.push({
      id: `emotion-best-${bestEmotion.key}`,
      tone: "positive",
      title: `You trade best when "${bestEmotion.key}"`,
      detail: describeGroup(bestEmotion),
    });
  }

  // --- Risk discipline ----------------------------------------------------
  const withStops = closed.filter((t) => t.stopLoss != null).length;
  const stopRate = (withStops / closed.length) * 100;

  if (stopRate < 70) {
    insights.push({
      id: "missing-stops",
      tone: "negative",
      title: `${(100 - stopRate).toFixed(0)}% of trades had no stop recorded`,
      detail:
        "Without a stop there's no defined risk, so results can't be compared in R and one trade can undo a month.",
      action: "Record the stop at entry, even when it's mental.",
    });
  }

  const rValues = closed.map(tradeR).filter((r): r is number => r !== null);
  if (rValues.length >= MIN_SAMPLE) {
    const avgR = rValues.reduce((a, b) => a + b, 0) / rValues.length;
    // A single outsized loss is the classic signature of a moved stop.
    const blown = rValues.filter((r) => r < -1.5).length;

    if (blown > 0) {
      insights.push({
        id: "stops-exceeded",
        tone: "negative",
        title: `${blown} trade${blown === 1 ? "" : "s"} lost more than 1.5R`,
        detail:
          "Losing meaningfully more than planned usually means the stop was widened or skipped after entry.",
        action: "Set the stop as a resting order so the decision isn't live.",
      });
    } else if (avgR > 0.2) {
      insights.push({
        id: "r-positive",
        tone: "positive",
        title: `Average result is ${avgR.toFixed(2)}R`,
        detail: `Across ${rValues.length} trades with a defined stop, you make ${avgR.toFixed(2)} times your risk per trade.`,
      });
    }
  }

  // --- Drawdown -----------------------------------------------------------
  if (stats.maxDrawdown > 0 && stats.netPnl > 0) {
    const ratio = stats.maxDrawdown / stats.netPnl;
    if (ratio > 0.5) {
      insights.push({
        id: "drawdown-deep",
        tone: "negative",
        title: "Drawdowns are large relative to profit",
        detail: `Your worst peak-to-trough drop is ${money(stats.maxDrawdown)} against ${money(stats.netPnl)} of total profit.`,
        action: "Cut size, or add a daily loss limit that stops the day early.",
      });
    }
  }

  if (stats.longestLossStreak >= 5) {
    insights.push({
      id: "loss-streak",
      tone: "neutral",
      title: `Longest losing streak: ${stats.longestLossStreak} trades`,
      detail:
        "Plan for a streak at least this long recurring — it says nothing about whether the edge is broken.",
      action: "Decide the size you can hold through it before it happens.",
    });
  }

  // --- Timing and concentration -------------------------------------------
  const weekdays = groupPerformance(trades, byWeekday).filter(
    (g) => g.trades >= MIN_SAMPLE,
  );
  const worstDay = weekdays[weekdays.length - 1];
  if (worstDay && worstDay.netPnl < 0 && weekdays.length >= 3) {
    insights.push({
      id: `weekday-${worstDay.key}`,
      tone: "neutral",
      title: `${worstDay.key} is your weakest day`,
      detail: describeGroup(worstDay),
      action: "Worth checking what's different about your routine that day.",
    });
  }

  const symbols = groupPerformance(trades, bySymbol);
  const topSymbol = symbols[0];
  if (topSymbol && symbols.length >= 3) {
    const share = (topSymbol.trades / closed.length) * 100;
    if (share > 60) {
      insights.push({
        id: "concentration",
        tone: "neutral",
        title: `${share.toFixed(0)}% of your trades are ${topSymbol.key}`,
        detail:
          "Your results are effectively one instrument's results. That's fine if deliberate, risky if it isn't.",
      });
    }
  }

  return {
    headline: buildHeadline(stats),
    stats,
    insights,
    sufficientData: true,
  };
}

function buildHeadline(stats: JournalStats) {
  const direction = stats.netPnl >= 0 ? "up" : "down";
  const pf =
    stats.profitFactor !== null
      ? ` at a ${stats.profitFactor.toFixed(2)} profit factor`
      : "";
  return `${stats.closedTrades} closed trades, ${direction} ${money(Math.abs(stats.netPnl))}${pf}`;
}

function describeGroup(group: GroupPerformance) {
  return `${group.trades} trades, ${group.winRate.toFixed(0)}% win rate, ${money(group.netPnl)} net (${money(group.expectancy)} per trade).`;
}

function money(value: number) {
  const sign = value < 0 ? "-" : "";
  return `${sign}$${Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
