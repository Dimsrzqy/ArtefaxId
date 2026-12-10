import type { ReactNode } from "react";

interface StatePanelProps {
  variant: "empty" | "loading" | "error";
  title: string;
  description: string;
  action?: ReactNode;
}

export function StatePanel({
  variant,
  title,
  description,
  action,
}: StatePanelProps) {
  const isError = variant === "error";
  const borderClass = isError
    ? "border-danger-ink/25 bg-danger-bg/40"
    : "border-border bg-surface";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex min-h-56 flex-col items-center justify-center rounded-2xl border px-6 py-12 text-center shadow-[0_2px_10px_rgba(15,23,42,0.04)] ${borderClass}`}
    >
      <div className="flex max-w-md flex-col items-center gap-3">
        {variant === "loading" && (
          <span
            aria-hidden="true"
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface-muted"
          >
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-brand" />
          </span>
        )}

        {variant === "empty" && (
          <span
            aria-hidden="true"
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface-muted text-brand"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
              <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
            </svg>
          </span>
        )}

        {isError && (
          <span
            aria-hidden="true"
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-danger-bg text-danger-ink"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" x2="12" y1="8" y2="12" />
              <line x1="12" x2="12.01" y1="16" y2="16" />
            </svg>
          </span>
        )}

        <div className="space-y-1.5">
          <h3
            className={`text-base font-semibold ${
              isError ? "text-danger-ink" : "text-ink"
            }`}
          >
            {title}
          </h3>
          <p className="text-sm leading-6 text-ink-muted">{description}</p>
        </div>

        {action ? <div className="pt-2">{action}</div> : null}
      </div>
    </div>
  );
}
