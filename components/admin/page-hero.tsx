import type { ReactNode } from "react";

export interface StatItem {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "brand" | "accent" | "success" | "warning" | "danger" | "neutral";
}

interface AdminPageHeroProps {
  section: string;
  title: string;
  description: string;
  icon: ReactNode;
  rightSlot?: ReactNode;
  stats?: StatItem[];
}

const TONE_ICON_BOX: Record<NonNullable<StatItem["tone"]>, string> = {
  brand: "border-brand/20 bg-brand/10 text-brand",
  accent: "border-accent/25 bg-accent/12 text-accent",
  success: "border-success-ink/25 bg-success-bg text-success-ink",
  warning: "border-warning-ink/25 bg-warning-bg text-warning-ink",
  danger: "border-danger-ink/25 bg-danger-bg text-danger-ink",
  neutral: "border-border bg-surface-muted text-ink-muted",
};

const TONE_TOP_BAR: Record<NonNullable<StatItem["tone"]>, string> = {
  brand: "bg-gradient-to-r from-[#007BA7] to-[#0E5176]",
  accent: "bg-accent",
  success: "bg-success-ink",
  warning: "bg-warning-ink",
  danger: "bg-danger-ink",
  neutral: "bg-border",
};

const TONE_CARD_WASH: Record<NonNullable<StatItem["tone"]>, string> = {
  brand: "from-[#F0F7FB] via-surface to-surface",
  accent: "from-[#EFF8FC] via-surface to-surface",
  success: "from-[#F0FDF4] via-surface to-surface",
  warning: "from-[#FFFBEB] via-surface to-surface",
  danger: "from-[#FEF2F2] via-surface to-surface",
  neutral: "from-surface-muted/60 via-surface to-surface",
};

function StatToneIcon({ tone }: { tone: NonNullable<StatItem["tone"]> }) {
  if (tone === "success") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    );
  }
  if (tone === "warning") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    );
  }
  if (tone === "danger") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
        <line x1="12" x2="12" y1="9" y2="13" />
        <line x1="12" x2="12.01" y1="17" y2="17" />
      </svg>
    );
  }
  if (tone === "accent") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3v18h18" />
        <path d="m19 9-5 5-4-4-3 3" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="7" height="7" x="3" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="14" rx="1" />
      <rect width="7" height="7" x="3" y="14" rx="1" />
    </svg>
  );
}

export function AdminPageHero({
  title,
  description,
  icon,
  rightSlot,
  stats,
}: AdminPageHeroProps) {
  const gridCols =
    stats && stats.length === 3
      ? "sm:grid-cols-3"
      : "sm:grid-cols-2 xl:grid-cols-4";

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
            {title}
          </h1>
          <p className="text-sm text-ink-muted">{description}</p>
        </div>
        {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
      </header>

      {stats && stats.length > 0 && (
        <section
          aria-label={`Ringkasan ${title}`}
          className={`grid grid-cols-1 gap-4 ${gridCols}`}
        >
          {stats.map((stat, index) => {
            const tone = stat.tone ?? "neutral";
            return (
              <article
                key={stat.label}
                className={`group flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-gradient-to-br ${TONE_CARD_WASH[tone]} shadow-[0_3px_14px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-brand/30 hover:shadow-[0_8px_22px_rgba(14,81,118,0.08)]`}
              >
                <div className={`h-1 w-full ${TONE_TOP_BAR[tone]}`} aria-hidden="true" />
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                        {stat.label}
                      </p>
                      <p className="truncate text-3xl font-bold leading-tight tracking-tight tabular-nums text-ink sm:text-[34px]">
                        {stat.value}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border shadow-xs ${TONE_ICON_BOX[tone]}`}
                    >
                      {index === 0 ? icon : <StatToneIcon tone={tone} />}
                    </span>
                  </div>

                  {stat.hint && (
                    <p className="mt-3.5 border-t border-border/70 pt-2.5 text-xs font-medium text-ink-muted">
                      {stat.hint}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
