import type { Priority, RiskLevel } from "@prisma/client";
import { label } from "@/src/lib/format";
import { Badge } from "./ui/badge";

const RISK: Record<RiskLevel, string> = {
  MINIMAL: "bg-risk-minimal-bg text-risk-minimal-text",
  LOW: "bg-risk-low-bg text-risk-low-text",
  MEDIUM: "bg-risk-medium-bg text-risk-medium-text",
  HIGH: "bg-risk-high-bg text-risk-high-text",
  CRITICAL: "bg-risk-critical-bg text-risk-critical-text",
};

export const riskFill = (level: RiskLevel) => `var(--risk-${level.toLowerCase()}-fill)`;

// The level is always written out; colour only repeats it.
export function RiskBadge({ level, score }: { level: RiskLevel | null; score?: number | null }) {
  if (!level) return <Badge variant="secondary" className="text-muted-foreground">Not assessed</Badge>;
  return (
    <Badge className={`${RISK[level]} tabular-nums`}>
      {score != null && <span>{Math.round(score)}</span>}
      {label(level)} risk
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const level: RiskLevel = priority === "URGENT" ? "CRITICAL" : priority;
  return <Badge className={RISK[level]}>{label(priority)}</Badge>;
}

export function Tag({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "warn" | "danger";
}) {
  const tones = {
    neutral: "bg-secondary text-secondary-foreground",
    warn: "bg-warn-bg text-warn-text",
    danger: "bg-danger-bg text-destructive",
  };
  return <Badge className={tones[tone]}>{children}</Badge>;
}
