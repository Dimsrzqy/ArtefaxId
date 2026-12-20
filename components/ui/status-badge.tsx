import type { ReactNode } from "react";

type StatusTone = "success" | "warning" | "danger" | "neutral";

const TONE_CLASSES: Record<StatusTone, string> = {
  success: "bg-success-bg text-success-ink border-success-ink/20",
  warning: "bg-warning-bg text-warning-ink border-warning-ink/25",
  danger: "bg-danger-bg text-danger-ink border-danger-ink/20",
  neutral: "bg-surface-muted text-ink-muted border-border",
};

interface StatusBadgeProps {
  tone: StatusTone;
  children: ReactNode;
}

export function StatusBadge({ tone, children }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}
