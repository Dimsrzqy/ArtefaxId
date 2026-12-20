import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { StatePanel } from "@/components/ui/state-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Pagination, paginateList } from "@/components/ui/pagination";
import { AdminPageHero } from "@/components/admin/page-hero";
import { ExportButtons } from "@/components/admin/export-buttons";
import { TableToolbar } from "@/components/admin/table-toolbar";
import type { EventChecklistItem } from "@/components/karyawan/event-equipment-checklist";
import { EventEquipmentModal } from "@/components/karyawan/event-equipment-modal";
import { fetchExternalItemsByEventIds } from "@/lib/supabase/external-items-db";
import { fetchChecklistSnapshotsByEventIds } from "@/lib/supabase/checklist-db";
import { getEffectiveEventStatus } from "@/lib/schedule";
import type { ExternalEventItem } from "@/lib/external-items";

interface LoanRow {
  id: string;
  item_id: string;
  event_id: string | null;
  employee_id: string;
  qty: number;
  borrowed_at: string;
  returned_at: string | null;
  return_condition: "baik" | "rusak" | null;
  items: { code: string; name: string } | null;
  events: {
    id: string;
    title: string;
    starts_at: string;
    ends_at: string;
    notes: string | null;
    status: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
  } | null;
}

interface ProfileName {
  id: string;
  full_name: string;
}

interface DisplayLoanEntry {
  key: string;
  kind: "event" | "personal";
  eventId: string | null;
  eventStatus: "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";
  checklistItems: EventChecklistItem[];
  title: string;
  subtitle: string;
  borrowerLabel: string;
  totalQty: number;
  borrowedAt: string;
  isFullyReturned: boolean;
  hasActiveLoan: boolean;
  hasDamagedReturn: boolean;
  returnedItemCount: number;
  totalItemCount: number;
  searchableText: string;
}

export default async function AdminPeminjamanPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string; q?: string; status?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const query = resolvedParams.q?.trim().toLowerCase() ?? "";
  const statusFilter = resolvedParams.status ?? "all";

  const supabase = createAdminClient() ?? (await createClient());

  if (!supabase) {
    return (
      <StatePanel
        variant="error"
        title="Supabase belum terhubung"
        description="Lengkapi konfigurasi Supabase di .env.local."
      />
    );
  }

  const [loansRes, profilesRes] = await Promise.all([
    supabase
      .from("loans")
      .select(
        "id, item_id, event_id, employee_id, qty, borrowed_at, returned_at, return_condition, items (code, name), events (id, title, starts_at, ends_at, notes, status)"
      )
      .order("borrowed_at", { ascending: false })
      .returns<LoanRow[]>(),
    supabase.from("profiles").select("id, full_name").returns<ProfileName[]>(),
  ]);

  if (loansRes.error) {
    return (
      <StatePanel
        variant="error"
        title="Gagal memuat data peminjaman"
        description={loansRes.error.message}
      />
    );
  }

  const nameMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.full_name])
  );
  const allLoans = loansRes.data ?? [];
  const activeCount = allLoans.filter((l) => !l.returned_at).length;
  const returnedGoodCount = allLoans.filter(
    (l) => Boolean(l.returned_at) && l.return_condition !== "rusak"
  ).length;
  const returnedDamagedCount = allLoans.filter(
    (l) => Boolean(l.returned_at) && l.return_condition === "rusak"
  ).length;

  const eventGroups = new Map<string, LoanRow[]>();
  const personalEntries: DisplayLoanEntry[] = [];

  for (const loan of allLoans) {
    if (loan.event_id) {
      const list = eventGroups.get(loan.event_id) ?? [];
      list.push(loan);
      eventGroups.set(loan.event_id, list);
      continue;
    }

    const borrower = nameMap.get(loan.employee_id) ?? "Karyawan";
    const isReturned = Boolean(loan.returned_at);
    personalEntries.push({
      key: `loan:${loan.id}`,
      kind: "personal",
      eventId: null,
      eventStatus: "terjadwal",
      checklistItems: [],
      title: loan.items?.name ?? "Barang Inventori",
      subtitle: `${loan.items?.code ?? "-"} • Non-Event`,
      borrowerLabel: borrower,
      totalQty: loan.qty,
      borrowedAt: loan.borrowed_at,
      isFullyReturned: isReturned,
      hasActiveLoan: !isReturned,
      hasDamagedReturn: isReturned && loan.return_condition === "rusak",
      returnedItemCount: isReturned ? 1 : 0,
      totalItemCount: 1,
      searchableText: [
        borrower,
        loan.items?.name ?? "",
        loan.items?.code ?? "",
      ]
        .join(" ")
        .toLowerCase(),
    });
  }

  const eventNoteInputs = Array.from(eventGroups.entries()).map(
    ([eventId, groupLoans]) => ({
      id: eventId,
      notes: groupLoans[0]?.events?.notes ?? null,
    })
  );

  let externalByEvent = new Map<string, ExternalEventItem[]>();
  let checklistByEvent = new Map<
    string,
    Awaited<ReturnType<typeof fetchChecklistSnapshotsByEventIds>> extends Map<
      string,
      infer V
    >
      ? V
      : never
  >();

  if (eventNoteInputs.length > 0) {
    const [extMap, checkMap] = await Promise.all([
      fetchExternalItemsByEventIds(supabase, eventNoteInputs),
      fetchChecklistSnapshotsByEventIds(supabase, eventNoteInputs),
    ]);
    externalByEvent = extMap;
    checklistByEvent = checkMap;
  }

  const eventEntries: DisplayLoanEntry[] = Array.from(eventGroups.entries()).map(
    ([eventId, groupLoans]) => {
      const eventMeta = groupLoans[0]?.events ?? null;
      const eventTitle = eventMeta?.title ?? "Event";
      const eventStatus = eventMeta
        ? getEffectiveEventStatus(eventMeta)
        : "terjadwal";
      const checkSnap = checklistByEvent.get(eventId);
      const groupExternals = externalByEvent.get(eventId) ?? [];

      const checklistItems: EventChecklistItem[] = [
        ...groupLoans.map((l) => ({
          targetType: "loan" as const,
          targetId: l.id,
          itemId: l.item_id,
          code: l.items?.code ?? null,
          name: l.items?.name ?? "Barang",
          qty: l.qty,
          note: null,
          ready: Boolean(checkSnap?.readyLoanIds.has(l.id)),
          returned: Boolean(l.returned_at),
          returnCondition: l.return_condition,
        })),
        ...groupExternals.map((ext) => {
          const ret = checkSnap?.returnedExternalMap.get(ext.id);
          return {
            targetType: "external" as const,
            targetId: ext.id,
            code: null,
            name: ext.name,
            qty: ext.qty,
            note: ext.note,
            ready: Boolean(checkSnap?.readyExternalIds.has(ext.id)),
            returned: Boolean(ret),
            returnCondition: ret?.condition ?? null,
          };
        }),
      ];

      const borrowerNames = Array.from(
        new Set(groupLoans.map((l) => nameMap.get(l.employee_id) ?? "Karyawan"))
      );
      const totalQty = groupLoans.reduce((sum, l) => sum + l.qty, 0);
      const returnedItemCount = groupLoans.filter((l) =>
        Boolean(l.returned_at)
      ).length;
      const isFullyReturned = returnedItemCount === groupLoans.length;
      const hasDamagedReturn = groupLoans.some(
        (l) => Boolean(l.returned_at) && l.return_condition === "rusak"
      );
      const earliestBorrowedAt = groupLoans.reduce((min, l) =>
        new Date(l.borrowed_at).getTime() < new Date(min).getTime()
          ? l.borrowed_at
          : min
      , groupLoans[0].borrowed_at);

      const previewNames = groupLoans
        .slice(0, 2)
        .map((l) => l.items?.name ?? "Barang")
        .join(", ");
      const remaining = Math.max(groupLoans.length - 2, 0);

      return {
        key: `event:${eventId}`,
        kind: "event",
        eventId,
        eventStatus,
        checklistItems,
        title: eventTitle,
        subtitle: `Event • ${groupLoans.length} jenis alat (${previewNames}${remaining > 0 ? `, +${remaining}` : ""})`,
        borrowerLabel:
          borrowerNames.length > 1
            ? `${borrowerNames[0]} +${borrowerNames.length - 1}`
            : borrowerNames[0] ?? "Tim",
        totalQty,
        borrowedAt: earliestBorrowedAt,
        isFullyReturned,
        hasActiveLoan: !isFullyReturned,
        hasDamagedReturn,
        returnedItemCount,
        totalItemCount: groupLoans.length,
        searchableText: [
          eventTitle,
          ...borrowerNames,
          ...groupLoans.map((l) => l.items?.name ?? ""),
          ...groupLoans.map((l) => l.items?.code ?? ""),
        ]
          .join(" ")
          .toLowerCase(),
      };
    }
  );

  const combinedEntries = [...eventEntries, ...personalEntries].sort(
    (a, b) =>
      new Date(b.borrowedAt).getTime() - new Date(a.borrowedAt).getTime()
  );

  const filtered = combinedEntries.filter((entry) => {
    const matchStatus =
      statusFilter === "all" ||
      (statusFilter === "dibawa" && entry.hasActiveLoan) ||
      (statusFilter === "kembali" && entry.isFullyReturned);
    const matchQuery = !query || entry.searchableText.includes(query);
    return matchStatus && matchQuery;
  });

  const activeEntryCount = combinedEntries.filter((e) => e.hasActiveLoan).length;
  const returnedEntryCount = combinedEntries.filter(
    (e) => e.isFullyReturned
  ).length;

  const { pagedItems, currentPage, totalItems } = paginateList(
    filtered,
    resolvedParams.page,
    15
  );

  const exportRows = filtered.map((entry, idx) => {
    const statusLabel = entry.hasActiveLoan
      ? entry.kind === "event" && entry.returnedItemCount > 0
        ? `Dibawa (${entry.returnedItemCount}/${entry.totalItemCount})`
        : "Dibawa"
      : entry.hasDamagedReturn
        ? "Kembali (Rusak)"
        : "Kembali (Baik)";
    return [
      idx + 1,
      entry.title,
      entry.subtitle,
      entry.borrowerLabel,
      entry.totalQty,
      `${new Date(entry.borrowedAt).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Jakarta",
      })} WIB`,
      statusLabel,
    ];
  });
  const totalExportQty = filtered.reduce((sum, e) => sum + e.totalQty, 0);

  return (
    <div className="space-y-6">
      <AdminPageHero
        section="Operasional"
        title="Peminjaman & Pengembalian"
        description="Pantau barang inventori yang sedang dibawa karyawan dan riwayat kondisi pengembaliannya. Barang event dikelompokkan per event."
        rightSlot={
          <ExportButtons
            title="Laporan Peminjaman & Pengembalian"
            subtitle={
              statusFilter === "all"
                ? "Semua status peminjaman"
                : `Filter status: ${statusFilter === "dibawa" ? "Sedang Dibawa" : "Sudah Kembali"}`
            }
            filename={`laporan-peminjaman-${new Date().toISOString().slice(0, 10)}`}
            columns={[
              { label: "No", align: "center" },
              { label: "Barang / Event" },
              { label: "Keterangan" },
              { label: "Peminjam / PIC" },
              { label: "Jumlah", align: "right" },
              { label: "Waktu Bawa (WIB)" },
              { label: "Status" },
            ]}
            rows={exportRows}
            summaryRows={[
              { label: "Total Baris", value: String(filtered.length) },
              { label: "Total Unit", value: String(totalExportQty) },
            ]}
          />
        }
        icon={
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m7 16-4-4 4-4" />
            <path d="M3 12h14a4 4 0 0 1 0 8h-1" />
          </svg>
        }
        stats={[
          { label: "Total Catatan", value: allLoans.length, hint: "Seluruh riwayat bawa", tone: "brand" },
          { label: "Sedang Dibawa", value: activeCount, hint: "Belum dikembalikan", tone: "warning" },
          { label: "Kembali Baik", value: returnedGoodCount, hint: "Kondisi normal", tone: "success" },
          { label: "Kembali Rusak", value: returnedDamagedCount, hint: "Perlu tindak lanjut", tone: "danger" },
        ]}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
        <TableToolbar
          basePath="/admin/peminjaman"
          searchPlaceholder="Cari nama barang, peminjam, atau event..."
          currentQuery={resolvedParams.q ?? ""}
          currentFilter={statusFilter}
          filters={[
            { value: "all", label: "Semua", count: combinedEntries.length },
            { value: "dibawa", label: "Sedang Dibawa", count: activeEntryCount },
            { value: "kembali", label: "Sudah Kembali", count: returnedEntryCount },
          ]}
        />

        {filtered.length === 0 ? (
          <div className="p-6">
            <StatePanel
              variant="empty"
              title={
                allLoans.length === 0
                  ? "Belum ada catatan peminjaman"
                  : "Tidak ada catatan yang sesuai filter"
              }
              description={
                allLoans.length === 0
                  ? "Peminjaman barang yang dicatat oleh karyawan atau admin akan tampil di sini."
                  : "Coba ubah filter status atau kata kunci pencarian Anda."
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[1.5fr_1fr_80px_1.05fr_135px_56px] gap-4 border-b border-border bg-surface-muted/80 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted lg:grid">
              <span>Barang &amp; Event</span>
              <span>Peminjam / PIC</span>
              <span>Jumlah</span>
              <span>Waktu Bawa (WIB)</span>
              <span>Status</span>
              <span className="text-right">Aksi</span>
            </div>
            <ul className="divide-y divide-border">
              {pagedItems.map((entry) => {
                const tone = entry.hasActiveLoan
                  ? "warning"
                  : entry.hasDamagedReturn
                    ? "danger"
                    : "success";
                const label = entry.hasActiveLoan
                  ? entry.kind === "event" && entry.returnedItemCount > 0
                    ? `Dibawa (${entry.returnedItemCount}/${entry.totalItemCount})`
                    : "Dibawa"
                  : entry.hasDamagedReturn
                    ? "Kembali (Rusak)"
                    : "Kembali (Baik)";

                return (
                  <li
                    key={entry.key}
                    className="grid grid-cols-1 gap-2 px-5 py-4 transition-colors duration-150 hover:bg-surface-muted/40 lg:grid-cols-[1.5fr_1fr_80px_1.05fr_135px_56px] lg:items-center lg:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {entry.title}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        {entry.subtitle}
                      </p>
                    </div>
                    <p className="text-sm font-medium text-ink">
                      {entry.borrowerLabel}
                    </p>
                    <p className="text-sm font-semibold tabular-nums text-ink">
                      {entry.totalQty}
                    </p>
                    <p className="text-xs tabular-nums text-ink-muted">
                      {new Date(entry.borrowedAt).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Jakarta",
                      })}{" "}
                      WIB
                    </p>
                    <div>
                      <StatusBadge tone={tone}>{label}</StatusBadge>
                    </div>
                    <div className="flex lg:justify-end">
                      {entry.eventId ? (
                        <EventEquipmentModal
                          eventId={entry.eventId}
                          eventTitle={entry.title}
                          eventStatus={entry.eventStatus}
                          items={entry.checklistItems}
                          canCheck={false}
                          showReturnControls={false}
                          buttonLabel="Detail Barang Event"
                          triggerVariant="icon"
                        />
                      ) : (
                        <span className="text-xs text-ink-muted">-</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pagination
              totalItems={totalItems}
              currentPage={currentPage}
              pageSize={15}
              basePath="/admin/peminjaman"
              extraParams={{ q: resolvedParams.q, status: resolvedParams.status }}
            />
          </>
        )}
      </div>
    </div>
  );
}
