// Builds the "Columna: Valor" block per line, mirroring how the user
// wants a spreadsheet row to paste — one labeled field per line instead
// of a single run-on string with no column context.
export function formatRowForClipboard(columns, row) {
  return columns
    .map((column) => `${column}: ${row[column] ?? ""}`)
    .join("\n");
}
