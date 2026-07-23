import type { Metadata } from "next";
import { Flame, Gauge, Layers, ShieldCheck } from "lucide-react";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { StatCard } from "@/components/dashboard/stat-card";
import { BalanceForm } from "@/components/risk/balance-form";
import { PositionSizer } from "@/components/risk/position-sizer";
import { ExposurePanel } from "@/components/risk/exposure-panel";
import { getRiskSettings } from "@/lib/risk/queries";
import {
  checkLimits,
  riskScore,
  summarizeExposure,
} from "@/lib/risk/calculator";
import { listTrades } from "@/lib/journal/queries";

export const metadata: Metadata = { title: "Risk" };

export default async function RiskPage() {
  const [settings, trades] = await Promise.all([
    getRiskSettings(),
    listTrades(),
  ]);

  const exposure = summarizeExposure(trades, settings.accountBalance);
  const limits = checkLimits(settings, exposure);
  const score = riskScore(settings, exposure);

  const riskPerTradeUsd =
    settings.accountBalance * (settings.riskPerTradePercent / 100);
  const dailyLimitUsd =
    settings.accountBalance * (settings.dailyLossLimitPercent / 100);

  return (
    <div className="mx-auto w-full max-w-7xl">
      <Stagger className="flex flex-col gap-5">
        <StaggerItem>
          <h2 className="text-lg font-semibold tracking-tight">
            Risk management
          </h2>
          <p className="text-sm text-ink-muted">
            Size positions from your stop, and see what every open trade costs
            you if they all go wrong at once.
          </p>
        </StaggerItem>

        <StaggerItem className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <StatCard
            label="Balance"
            value={settings.accountBalance}
            format="currency"
            icon={ShieldCheck}
          />
          <StatCard
            label="Risk / trade"
            value={riskPerTradeUsd}
            format="currency"
            icon={Layers}
          />
          <StatCard
            label="Open heat"
            value={exposure.totalOpenRisk}
            format="currency"
            icon={Flame}
          />
          <StatCard
            label="Risk score"
            value={score}
            format="integer"
            icon={Gauge}
          />
        </StaggerItem>

        <StaggerItem className="grid gap-4 xl:grid-cols-2">
          <PositionSizer
            balance={settings.accountBalance}
            defaultRiskPercent={settings.riskPerTradePercent}
            maxPositionPercent={settings.maxPositionPercent}
          />
          <ExposurePanel
            exposure={exposure}
            limits={limits}
            balance={settings.accountBalance}
          />
        </StaggerItem>

        <StaggerItem className="grid gap-4 xl:grid-cols-[1fr_1fr]">
          <BalanceForm settings={settings} />

          <Card>
            <CardHeader title="How these numbers work" />
            <CardBody className="flex flex-col gap-3 text-xs leading-relaxed text-ink-muted">
              <p>
                <strong className="text-ink">Position size</strong> comes from
                your stop distance, not from a fixed dollar amount. Risking 1%
                on a wide stop buys fewer units than 1% on a tight one — which
                is what makes results comparable in R across instruments.
              </p>
              <p>
                <strong className="text-ink">Open heat</strong> is the sum of
                every open position&apos;s risk. Six trades at 1% each is a 6%
                day if correlated markets turn together, and that correlation
                is exactly what happens on the days it matters.
              </p>
              <p>
                <strong className="text-ink">Daily loss limit</strong> is{" "}
                {settings.dailyLossLimitPercent}% —{" "}
                <span className="font-mono tabular">
                  ${dailyLimitUsd.toFixed(2)}
                </span>
                . Deciding that number while calm is the entire value of it.
              </p>
              <p className="text-ink-faint">
                Exposure reads your journal&apos;s open trades. A position
                without a recorded stop contributes nothing to heat, which is
                why the panel counts them separately rather than quietly
                treating them as risk-free.
              </p>
            </CardBody>
          </Card>
        </StaggerItem>
      </Stagger>
    </div>
  );
}
