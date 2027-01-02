/* Client-side exports (SRS §7): CSV / Excel / JSON / print-to-PDF.
   No dependency, no server: works in demo preview and live mode alike.
   Excel export is an .xls HTML table Excel/LibreOffice open natively;
   CSV carries a UTF-8 BOM so Urdu titles open correctly in Excel. */
export type ExportRow = Record<string, string | number | null | undefined>;

const escCsv = (v: string | number | null | undefined) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // spreadsheet formula-injection guard
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const escHtml = (v: string | number | null | undefined) =>
  (/^[=+\-@]/.test(String(v ?? "")) ? "'" : "") + String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const stamp = () => new Date().toISOString().slice(0, 10);

export function exportCsv(base: string, rows: ExportRow[]) {
  if (!rows.length) return false;
  const cols = Object.keys(rows[0]);
  const body = [cols.join(","), ...rows.map((r) => cols.map((c) => escCsv(r[c])).join(","))].join("\r\n");
  download(`${base}-${stamp()}.csv`, "﻿" + body, "text/csv;charset=utf-8");
  return true;
}

export function exportExcel(base: string, title: string, rows: ExportRow[]) {
  if (!rows.length) return false;
  const cols = Object.keys(rows[0]);
  const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body>
<h3>${escHtml(title)} — ${stamp()}</h3><table border="1"><thead><tr>${cols.map((c) => `<th>${escHtml(c)}</th>`).join("")}</tr></thead>
<tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td>${escHtml(r[c])}</td>`).join("")}</tr>`).join("")}</tbody></table>
<p>Verify details from the official notice before bidding.</p></body></html>`;
  download(`${base}-${stamp()}.xls`, html, "application/vnd.ms-excel;charset=utf-8");
  return true;
}

export function exportJson(base: string, rows: ExportRow[]) {
  if (!rows.length) return false;
  download(`${base}-${stamp()}.json`, JSON.stringify(rows, null, 2), "application/json;charset=utf-8");
  return true;
}

/** Opens a clean print window; user picks "Save as PDF" in the print dialog. */
export function exportPrintPdf(title: string, rows: ExportRow[]) {
  if (!rows.length) return false;
  const cols = Object.keys(rows[0]);
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><title>${escHtml(title)}</title><meta charset="utf-8">
<style>body{font-family:system-ui,sans-serif;color:#0F7A70;margin:24px}h1{font-size:18px}
table{border-collapse:collapse;width:100%;font-size:11px}th,td{border:1px solid #F5F7FB;padding:5px 7px;text-align:left;vertical-align:top}
th{background:#E6F5F3}p{color:#356DF3;font-size:11px}</style></head><body>
<h1>${escHtml(title)}</h1><p>Exported ${stamp()} · TenderPulse Pakistan · Verify details from the official notice before bidding.</p>
<table><thead><tr>${cols.map((c) => `<th>${escHtml(c)}</th>`).join("")}</tr></thead>
<tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td>${escHtml(r[c])}</td>`).join("")}</tr>`).join("")}</tbody></table>
<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
  return true;
}
