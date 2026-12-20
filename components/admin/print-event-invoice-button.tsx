"use client";

import { useState } from "react";

export interface EventInvoicePrintData {
  invoiceNumber: string;
  eventTitle: string;
  eventScheduleWib: string;
  locationName: string;
  clientName: string;
  clientContact?: string | null;
  statusLabel: "Lunas" | "DP" | "Belum Bayar";
  payments: {
    date: string;
    label: string;
    description: string;
    amount: number;
  }[];
  totalPaid: number;
}

function escapeHtml(value: string | number): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function PrintEventInvoiceButton({
  data,
}: {
  data: EventInvoicePrintData;
}) {
  const [notice, setNotice] = useState<string | null>(null);

  const handlePrint = () => {
    setNotice(null);
    const win = window.open("", "_blank", "width=820,height=740");
    if (!win) {
      setNotice("Izinkan popup browser untuk mencetak bukti event.");
      return;
    }

    const printedAt =
      new Date().toLocaleString("id-ID", {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "Asia/Jakarta",
      }) + " WIB";

    const statusColor =
      data.statusLabel === "Lunas"
        ? "#15803D"
        : data.statusLabel === "DP"
          ? "#B45309"
          : "#475569";
    const statusBg =
      data.statusLabel === "Lunas"
        ? "#DCFCE7"
        : data.statusLabel === "DP"
          ? "#FEF3C7"
          : "#F1F5F9";

    const paymentRows =
      data.payments.length > 0
        ? data.payments
            .map(
              (p, idx) => `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${escapeHtml(p.date)}</td>
            <td>${escapeHtml(p.label)}</td>
            <td>${escapeHtml(p.description)}</td>
            <td style="text-align:right;font-weight:600;">${escapeHtml(formatRupiah(p.amount))}</td>
          </tr>`
            )
            .join("")
        : `<tr><td colspan="5" style="text-align:center;color:#64748B;padding:18px;">Belum ada pembayaran tercatat untuk event ini.</td></tr>`;

    win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Bukti Event - ${escapeHtml(data.invoiceNumber)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0F172A; margin: 32px; font-size: 13px; line-height: 1.5; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0E5176; padding-bottom: 16px; margin-bottom: 20px; }
  .brand { font-size: 18px; font-weight: bold; color: #0E5176; margin: 0; }
  .brand-sub { font-size: 11px; color: #64748B; margin: 2px 0 0; }
  .doc-meta { text-align: right; }
  .doc-title { font-size: 18px; font-weight: bold; margin: 0; color: #0F172A; }
  .doc-no { font-size: 12px; color: #475569; margin: 2px 0 6px; font-variant-numeric: tabular-nums; }
  .status-pill { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.05em; color: ${statusColor}; background: ${statusBg}; border: 1px solid ${statusColor}40; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
  .box { border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px 14px; background: #F8FAFC; }
  .box-label { font-size: 10px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.06em; color: #64748B; margin: 0 0 6px; }
  .box-main { font-size: 14px; font-weight: bold; color: #0F172A; margin: 0 0 2px; }
  .box-sub { font-size: 12px; color: #475569; margin: 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { background: #0E5176; color: #FFFFFF; font-size: 11px; font-weight: bold; text-align: left; padding: 9px 10px; border: 1px solid #0E5176; }
  td { padding: 9px 10px; border: 1px solid #E2E8F0; font-size: 12px; font-variant-numeric: tabular-nums; }
  .total-box { margin-top: 16px; margin-left: auto; width: 300px; border: 1px solid #CBD5E1; border-radius: 10px; overflow: hidden; }
  .total-row { display: flex; justify-content: space-between; padding: 10px 14px; background: #F1F5F9; font-size: 14px; font-weight: bold; font-variant-numeric: tabular-nums; }
  .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-top: 48px; text-align: center; font-size: 12px; color: #475569; }
  .sig-line { margin-top: 56px; border-top: 1px solid #94A3B8; padding-top: 6px; font-weight: bold; color: #0F172A; }
  .footer { margin-top: 32px; border-top: 1px solid #E2E8F0; padding-top: 10px; font-size: 11px; color: #64748B; display: flex; justify-content: space-between; }
  @media print {
    body { margin: 14px; }
    @page { margin: 12mm; }
  }
</style>
</head>
<body>
  <div class="header">
    <div>
      <p class="brand">ARTEFAX</p>
      <p class="brand-sub">Bukti Pemesanan &amp; Pembayaran Event</p>
    </div>
    <div class="doc-meta">
      <p class="doc-title">INVOICE / BUKTI EVENT</p>
      <p class="doc-no">${escapeHtml(data.invoiceNumber)}</p>
      <span class="status-pill">${escapeHtml(data.statusLabel)}</span>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <p class="box-label">Detail Event</p>
      <p class="box-main">${escapeHtml(data.eventTitle)}</p>
      <p class="box-sub">${escapeHtml(data.eventScheduleWib)}</p>
      <p class="box-sub">Lokasi: ${escapeHtml(data.locationName)}</p>
    </div>
    <div class="box">
      <p class="box-label">Informasi Klien</p>
      <p class="box-main">${escapeHtml(data.clientName)}</p>
      <p class="box-sub">${data.clientContact ? `WA: ${escapeHtml(data.clientContact)}` : "Kontak belum dicatat"}</p>
    </div>
  </div>

  <p class="box-label" style="margin-bottom:4px;">Rincian Pembayaran</p>
  <table>
    <thead>
      <tr>
        <th style="width:42px;text-align:center;">No</th>
        <th style="width:105px;">Tanggal</th>
        <th style="width:120px;">Jenis</th>
        <th>Keterangan</th>
        <th style="width:140px;text-align:right;">Nominal</th>
      </tr>
    </thead>
    <tbody>
      ${paymentRows}
    </tbody>
  </table>

  <div class="total-box">
    <div class="total-row">
      <span>Total Dibayar</span>
      <span>${escapeHtml(formatRupiah(data.totalPaid))}</span>
    </div>
  </div>

  <div class="signatures">
    <div>
      <p>Penerima / Admin</p>
      <div class="sig-line">Tim Artefax</div>
    </div>
    <div>
      <p>Klien</p>
      <div class="sig-line">${escapeHtml(data.clientName)}</div>
    </div>
  </div>

  <div class="footer">
    <span>Dicetak pada ${escapeHtml(printedAt)}</span>
    <span>Dokumen ini dicetak dari Web Artefax</span>
  </div>
</body>
</html>`);
    win.document.close();
    win.focus();
    window.setTimeout(() => {
      win.print();
    }, 200);
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handlePrint}
        className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3 text-xs font-semibold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-3.5 w-3.5 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="6 9 6 2 18 2 18 9" />
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
          <rect width="12" height="8" x="6" y="14" />
        </svg>
        <span>Cetak Bukti</span>
      </button>
      {notice && (
        <span className="text-[10px] font-medium text-danger-ink">
          {notice}
        </span>
      )}
    </div>
  );
}
