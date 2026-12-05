/**
 * CSV text that opens correctly in Excel and Google Sheets. The file starts with a byte-order mark so Bengali letters
 * survive, and a cell that begins with = + - or @ gets a leading apostrophe so a spreadsheet never runs it as a formula
 * (names and messages come from visitors, so this matters).
 */
export function toCsv(rows: readonly (readonly (string | number)[])[]): string {
  const cell = (value: string | number) => {
    let s = String(value).replace(/\r?\n/g, " ");
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return `﻿${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`;
}

/** Saves rows as a .csv file through the browser's normal download. */
export function downloadCsv(filename: string, rows: readonly (readonly (string | number)[])[]): void {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
