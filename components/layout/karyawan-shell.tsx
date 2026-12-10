"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface KaryawanShellProps {
  userName: string;
  children: ReactNode;
}

const MOBILE_NAV = [
  { href: "/karyawan/job", label: "Job Saya", key: "job" },
  { href: "/karyawan/barang", label: "Barang Saya", key: "barang" },
  { href: "/karyawan/profil", label: "Profil", key: "profil" },
] as const;

function NavIcon({ itemKey }: { itemKey: "job" | "barang" | "profil" }) {
  if (itemKey === "job") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
      </svg>
    );
  }
  if (itemKey === "barang") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5" />
        <path d="M12 22V12" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M20 21a8 8 0 1 0-16 0" />
    </svg>
  );
}

export function KaryawanShell({ userName, children }: KaryawanShellProps) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-bg pb-24 sm:pb-0">
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-xs font-bold text-accent-ink"
            >
              A
            </span>
            <span className="text-sm font-semibold text-ink">Web Artefax</span>
          </div>

          <nav
            aria-label="Navigasi Karyawan Desktop"
            className="hidden items-center gap-1 sm:flex"
          >
            {MOBILE_NAV.map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-lg px-3.5 text-sm font-medium transition-colors duration-150 ${
                    isActive
                      ? "bg-brand text-brand-ink"
                      : "text-ink-muted hover:bg-surface-muted hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <span className="max-w-36 truncate text-xs font-medium text-ink-muted sm:hidden">
            {userName}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-5">
        {children}
      </main>

      <nav
        aria-label="Navigasi Karyawan"
        className="fixed inset-x-4 bottom-3 z-30 mx-auto max-w-md rounded-full border border-border bg-surface/95 px-2 py-1.5 shadow-lg backdrop-blur-sm sm:hidden"
      >
        <ul className="grid grid-cols-3 gap-1">
          {MOBILE_NAV.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-full px-2 text-[11px] font-semibold transition-colors duration-150 ${
                    isActive
                      ? "bg-accent text-accent-ink"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  <NavIcon itemKey={item.key} />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
