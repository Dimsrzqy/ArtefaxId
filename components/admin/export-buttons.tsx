"use client";

import { useState } from "react";

export interface ExportColumn {
  label: string;
  align?: "left" | "right" | "center";
}

export interface ExportButtonsProps {
  title: string;
  subtitle?: string;
  filename: string;
  columns: ExportColumn[];
  rows: (string | number)[][];
  summaryRows?: { label: string; value: string }[];
}

function escapeHtml(value: string | number): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function safeSpreadsheetCell(value: string | number): string {
  const str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function ExportButtons({
  title,
  subtitle,
  filename,
  columns,
  rows,
  summaryRows,
}: ExportButtonsProps) {
  const [notice, setNotice] = useState<string | null>(null);

  const generatedAt = () =>
    new Date().toLocaleString("id-ID", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }) + " WIB";

  const handleExportExcel = () => {
    setNotice(null);
    const thead = columns
      .map(
        (col) =>
          `<th style="background:#0E5176;color:#FFFFFF;font-weight:bold;border:1px solid #CBD5E1;padding:8px 10px;text-align:${col.align ?? "left"};">${escapeHtml(col.label)}</th>`
      )
      .join("");

    const tbody = rows
      .map((row, idx) => {
        const bg = idx % 2 === 1 ? "#F8FAFC" : "#FFFFFF";
        const cells = row
          .map(
            (cell, colIdx) =>
              `<td style="background:${bg};border:1px solid #E2E8F0;padding:7px 10px;text-align:${columns[colIdx]?.align ?? "left"};">${escapeHtml(safeSpreadsheetCell(cell))}</td>`
          )
          .join("");
        return `<tr>${cells}</tr>`;
      })
      .join("");

    const summaryHtml =
      summaryRows && summaryRows.length > 0
        ? `<tfoot>${summaryRows
            .map(
              (s) =>
                `<tr><td colspan="${Math.max(columns.length - 1, 1)}" style="background:#F1F5F9;font-weight:bold;border:1px solid #CBD5E1;padding:8px 10px;text-align:right;">${escapeHtml(s.label)}</td><td style="background:#F1F5F9;font-weight:bold;border:1px solid #CBD5E1;padding:8px 10px;text-align:right;">${escapeHtml(safeSpreadsheetCell(s.value))}</td></tr>`
            )
            .join("")}</tfoot>`
        : "";

    const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" lang="id">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
</head>
<body style="font-family:Poppins,Arial,sans-serif;font-size:12px;color:#0F172A;">
  <h2 style="margin:0 0 4px;">${escapeHtml(title)}</h2>
  ${subtitle ? `<p style="margin:0 0 4px;color:#475569;">${escapeHtml(subtitle)}</p>` : ""}
  <p style="margin:0 0 12px;color:#64748B;">Diekspor: ${escapeHtml(generatedAt())} &bull; Total baris: ${rows.length}</p>
  <table style="border-collapse:collapse;width:100%;">
    <thead><tr>${thead}</tr></thead>
    <tbody>${tbody}</tbody>
    ${summaryHtml}
  </table>
</body>
</html>`;

    const blob = new Blob(["\uFEFF", html], {
      type: "application/vnd.ms-excel;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filename}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    setNotice(null);
    const win = window.open("", "_blank", "width=960,height=720");
    if (!win) {
      setNotice("Izinkan popup browser untuk mengekspor dan mencetak PDF.");
      return;
    }

    const thead = columns
      .map(
        (col) =>
          `<th style="text-align:${col.align ?? "left"};">${escapeHtml(col.label)}</th>`
      )
      .join("");

    const tbody = rows
      .map((row) => {
        const cells = row
          .map(
            (cell, colIdx) =>
              `<td style="text-align:${columns[colIdx]?.align ?? "left"};">${escapeHtml(cell)}</td>`
          )
          .join("");
        return `<tr>${cells}</tr>`;
      })
      .join("");

    const summaryHtml =
      summaryRows && summaryRows.length > 0
        ? `<div class="summary">${summaryRows
            .map(
              (s) =>
                `<div class="summary-row"><span>${escapeHtml(s.label)}</span><strong>${escapeHtml(s.value)}</strong></div>`
            )
            .join("")}</div>`
        : "";

    win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0F172A; margin: 28px; font-size: 12px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0E5176; padding-bottom: 12px; margin-bottom: 16px; }
  .brand { font-size: 11px; font-weight: bold; letter-spacing: 0.08em; text-transform: uppercase; color: #0E5176; margin-bottom: 4px; }
  h1 { font-size: 20px; margin: 0 0 4px; color: #0F172A; }
  .sub { font-size: 12px; color: #475569; margin: 0; }
  .meta { text-align: right; font-size: 11px; color: #64748B; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { background: #0E5176; color: #FFFFFF; font-size: 11px; font-weight: bold; padding: 8px 10px; border: 1px solid #0E5176; }
  td { padding: 7px 10px; border: 1px solid #E2E8F0; font-size: 11px; font-variant-numeric: tabular-nums; }
  tr:nth-child(even) td { background: #F8FAFC; }
  .summary { margin-top: 16px; margin-left: auto; width: 320px; border: 1px solid #CBD5E1; border-radius: 6px; overflow: hidden; }
  .summary-row { display: flex; justify-content: space-between; padding: 8px 12px; border-bottom: 1px solid #E2E8F0; font-size: 12px; font-variant-numeric: tabular-nums; }
  .summary-row:last-child { border-bottom: none; background: #F1F5F9; font-weight: bold; }
  @media print {
    body { margin: 14px; }
    @page { margin: 12mm; }
  }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Web Artefax</div>
      <h1>${escapeHtml(title)}</h1>
      ${subtitle ? `<p class="sub">${escapeHtml(subtitle)}</p>` : ""}
    </div>
    <div class="meta">
      <div>Dicetak: ${escapeHtml(generatedAt())}</div>
      <div>Total data: ${rows.length} baris</div>
    </div>
  </div>
  <table>
    <thead><tr>${thead}</tr></thead>
    <tbody>${tbody}</tbody>
  </table>
  ${summaryHtml}
</body>
</html>`);
    win.document.close();
    win.focus();
    window.setTimeout(() => {
      win.print();
    }, 200);
  };

  const disabled = rows.length === 0;

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={handleExportExcel}
          className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-success-ink/30 bg-success-bg px-3.5 text-xs font-semibold text-success-ink transition-colors hover:bg-success-ink hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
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
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <path d="M8 13h8" />
            <path d="M8 17h8" />
          </svg>
          <span>Export Excel</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={handleExportPdf}
          className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-danger-ink/30 bg-danger-bg px-3.5 text-xs font-semibold text-danger-ink transition-colors hover:bg-danger-ink hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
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
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <path d="M12 18v-6" />
            <path d="m9 15 3 3 3-3" />
          </svg>
          <span>Export PDF</span>
        </button>
      </div>
      {notice && (
        <p role="alert" className="text-[11px] font-medium text-danger-ink">
          {notice}
        </p>
      )}
    </div>
  );
}
