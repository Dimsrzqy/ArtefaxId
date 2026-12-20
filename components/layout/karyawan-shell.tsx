"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { EditProfileModal } from "@/components/admin/edit-profile-modal";

interface KaryawanShellProps {
  userName: string;
  userEmail: string;
  userWhatsapp: string;
  activeLoansCount?: number;
  children: ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  group: "Operasional" | "Akun";
  icon: "job" | "barang" | "profil";
  badge?: number;
}

function SidebarIcon({ icon }: { icon: NavItem["icon"] }) {
  switch (icon) {
    case "job":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect width="18" height="18" x="3" y="4" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case "barang":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
        </svg>
      );
    case "profil":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
  }
}

export function KaryawanShell({
  userName,
  userEmail,
  userWhatsapp,
  activeLoansCount = 0,
  children,
}: KaryawanShellProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!drawerOpen && !profileMenuOpen && !logoutModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        setProfileMenuOpen(false);
        setLogoutModalOpen(false);
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileMenuOpen &&
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mousedown", handleClickOutside);
    };
  }, [drawerOpen, profileMenuOpen, logoutModalOpen]);

  const navItems: NavItem[] = [
    {
      href: "/karyawan/job",
      label: "Job Saya",
      group: "Operasional",
      icon: "job",
    },
    {
      href: "/karyawan/barang",
      label: "Barang Saya",
      group: "Operasional",
      icon: "barang",
      badge: activeLoansCount > 0 ? activeLoansCount : undefined,
    },
    {
      href: "/karyawan/profil",
      label: "Profil",
      group: "Akun",
      icon: "profil",
    },
  ];

  const activeNav = navItems.find((item) => pathname.startsWith(item.href)) ?? {
    group: "Operasional",
    label: "Job Saya",
  };

  const todayLabel = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav
      aria-label="Menu Karyawan"
      className="flex-1 space-y-5 overflow-y-auto px-3 py-5"
    >
      {(["Operasional", "Akun"] as const).map((group) => {
        const items = navItems.filter((item) => item.group === group);
        return (
          <div key={group} className="space-y-1.5">
            <p className="px-3 text-xs font-semibold text-ink">{group}</p>
            <ul className="space-y-1">
              {items.map((item) => {
                const isActive = pathname.startsWith(item.href);

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex min-h-11 items-center justify-between rounded-xl px-3.5 text-sm font-medium transition-all duration-150 ${
                        isActive
                          ? "bg-gradient-to-r from-[#0088BD] to-[#0E5176] text-white shadow-xs"
                          : "text-ink-muted hover:bg-surface-muted hover:text-ink"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <SidebarIcon icon={item.icon} />
                        <span>{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                            isActive
                              ? "bg-white/20 text-white"
                              : "bg-warning-bg text-warning-ink"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh flex-1 bg-bg">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-surface lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-border px-5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-ink"
          >
            A
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">
              Web Artefax
            </p>
            <p className="truncate text-xs text-ink-muted">Panel Karyawan</p>
          </div>
        </div>

        {renderNavLinks()}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 hidden h-16 items-center justify-between gap-4 border-b border-border bg-surface px-6 lg:flex">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-sm"
          >
            <span className="font-medium text-ink-muted">
              {activeNav.group}
            </span>
            <span aria-hidden="true" className="text-ink-muted/60">
              &rsaquo;
            </span>
            <span className="font-semibold text-ink">{activeNav.label}</span>
          </nav>

          <div className="flex items-center gap-3">
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                suppressHydrationWarning
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className={`flex cursor-pointer items-center gap-3 rounded-full border py-1 pl-4 pr-2 text-right transition-all duration-150 ${
                  profileMenuOpen
                    ? "border-brand/30 bg-surface-muted/70 shadow-xs"
                    : "border-border bg-surface hover:border-brand/25 hover:bg-surface-muted/50"
                }`}
              >
                <div className="min-w-0 leading-tight">
                  <p className="max-w-40 truncate text-xs font-bold uppercase tracking-wide text-ink">
                    {userName}
                  </p>
                  <p
                    suppressHydrationWarning
                    className="text-[11px] text-ink-muted"
                  >
                    {todayLabel}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#0088BD] to-[#0E5176] text-xs font-bold text-white"
                >
                  {userName.slice(0, 1).toUpperCase()}
                </span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className={`h-4 w-4 text-ink-muted transition-transform duration-150 ${
                    profileMenuOpen ? "rotate-180 text-ink" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  aria-label="Menu Profil"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-border bg-surface p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.12)]"
                >
                  <div className="flex items-center gap-2.5 rounded-xl bg-bg/70 px-3 py-2.5">
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-xs font-semibold text-brand-ink"
                    >
                      {userName.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {userName}
                      </p>
                      <p className="text-[11px] font-medium text-ink-muted">
                        Karyawan Aktif
                      </p>
                    </div>
                  </div>

                  <div className="my-1.5 border-t border-border" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setEditProfileOpen(true);
                    }}
                    className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-ink transition-colors hover:bg-surface-muted"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-muted text-brand"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="h-3.5 w-3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
                      </svg>
                    </span>
                    <span>Edit Profil</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setLogoutModalOpen(true);
                    }}
                    className="mt-0.5 flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-danger-ink transition-colors hover:bg-danger-bg/70"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-danger-bg text-danger-ink"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="h-3.5 w-3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" x2="9" y1="12" y2="12" />
                      </svg>
                    </span>
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-ink"
            >
              A
            </span>
            <span className="text-sm font-semibold text-ink">
              Web Artefax
            </span>
          </div>

          <button
            type="button"
            suppressHydrationWarning
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            aria-controls="karyawan-mobile-drawer"
            className="min-h-11 min-w-11 cursor-pointer rounded-md border border-border bg-surface px-3 text-sm font-medium text-ink hover:bg-surface-muted"
          >
            Menu
          </button>
        </header>

        {drawerOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <button
              type="button"
              aria-label="Tutup menu"
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-ink/40"
            />
            <div
              id="karyawan-mobile-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Navigasi Karyawan"
              className="relative z-50 flex w-72 max-w-[85vw] flex-col bg-surface shadow-lg"
            >
              <div className="flex h-16 items-center justify-between border-b border-border px-4">
                <span className="text-sm font-semibold text-ink">
                  Panel Karyawan
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="min-h-11 min-w-11 cursor-pointer rounded-md border border-border px-3 text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  Tutup
                </button>
              </div>

              {renderNavLinks(() => setDrawerOpen(false))}

              <div className="space-y-1.5 border-t border-border p-3">
                <p className="truncate px-3 pb-1 text-xs font-medium text-ink-muted">
                  {userName}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setEditProfileOpen(true);
                  }}
                  className="min-h-11 w-full cursor-pointer rounded-lg border border-border bg-surface px-3 text-left text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  Edit Profil
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setLogoutModalOpen(true);
                  }}
                  className="min-h-11 w-full cursor-pointer rounded-lg border border-danger-ink/25 bg-surface px-3 text-left text-sm font-medium text-danger-ink hover:bg-danger-bg/60"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="w-full flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>

      <EditProfileModal
        open={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        defaultName={userName}
        defaultWhatsapp={userWhatsapp}
        email={userEmail}
      />

      {logoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Tutup dialog logout"
            onClick={() => setLogoutModalOpen(false)}
            className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="karyawan-logout-confirm-title"
            className="relative z-10 w-full max-w-sm rounded-2xl border border-border bg-surface p-6 text-left shadow-xl"
          >
            <div className="flex items-start gap-3.5">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-bg text-danger-ink"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" x2="9" y1="12" y2="12" />
                </svg>
              </span>
              <div className="space-y-1">
                <h2
                  id="karyawan-logout-confirm-title"
                  className="text-base font-bold text-ink"
                >
                  Keluar dari Akun?
                </h2>
                <p className="text-xs leading-5 text-ink-muted">
                  Anda akan keluar dari sesi Panel Karyawan dan perlu login
                  kembali untuk mengakses jadwal serta barang.
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                className="min-h-10 cursor-pointer rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-muted"
              >
                Batal
              </button>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="min-h-10 cursor-pointer rounded-xl bg-danger-ink px-4 text-xs font-semibold text-white hover:bg-danger-ink/90"
                >
                  Ya, Logout
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
