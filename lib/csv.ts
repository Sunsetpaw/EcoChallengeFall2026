/**
 * @file lib/csv.ts
 * @description Client-side RFC 4180 CSV export utility used by Admin Users
 *   tables and detail views.
 */

const ESCAPED_DOUBLE_QUOTE = "\"\"";

function escapeClientCsvCell(rawValue: unknown): string {
  const stringValue = String(rawValue ?? "").replace(
    /"/g,
    ESCAPED_DOUBLE_QUOTE,
  );
  return `"${stringValue}"`;
}

/**
 * Triggers a browser CSV file download from tabular object records using RFC
 * 4180 CRLF line endings and a UTF-8 BOM for Microsoft Excel compatibility.
 *
 * @param filename - Target download filename (e.g. "greenstep_users.csv").
 * @param rows - Array of flat key-value row records to serialize.
 */
export function downloadCsv(
  filename: string,
  rows: Record<string, unknown>[],
): void {
  if (typeof window === "undefined" || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvContent =
    "\uFEFF" +
    [
      headers.map(escapeClientCsvCell).join(","),
      ...rows.map((row) =>
        headers.map((header) => escapeClientCsvCell(row[header])).join(","),
      ),
    ].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
