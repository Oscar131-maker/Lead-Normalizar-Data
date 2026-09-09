import { useMemo } from "react";
import { formatRowForClipboard } from "../utils/formatRow.js";
import { useVirtualRows } from "../hooks/useVirtualRows.js";
import "./DataTable.css";

const ROW_HEIGHT = 40;
const INDEX_COL_WIDTH = 56;
const DATA_COL_WIDTH = 200;

export default function DataTable({ meta, rows, onCopied, onRowCopied }) {
  const { columns, title, num_rows, num_cols, original_filename } = meta;

  const summary = useMemo(
    () => `${num_rows} filas · ${num_cols} columnas · ${original_filename}`,
    [num_rows, num_cols, original_filename]
  );

  const { containerRef, startIndex, endIndex, totalHeight } = useVirtualRows({
    rowHeight: ROW_HEIGHT,
    total: num_rows,
  });

  const gridTemplateColumns = `${INDEX_COL_WIDTH}px repeat(${columns.length}, ${DATA_COL_WIDTH}px)`;
  const totalWidth = INDEX_COL_WIDTH + columns.length * DATA_COL_WIDTH;

  async function handleCopyRow(row, index) {
    const text = formatRowForClipboard(columns, row.data);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard API can fail in insecure contexts; the persistent
      // active state below still confirms the click registered.
    }
    onRowCopied?.(index);
    onCopied?.(text);
  }

  const visibleRows = [];
  for (let index = startIndex; index < endIndex; index += 1) {
    visibleRows.push(index);
  }

  return (
    <div className="data-table-view">
      <header className="data-table-view__header">
        <h2>{title}</h2>
        <p className="data-table-view__meta">{summary}</p>
      </header>

      <div className="data-table-view__scroll" ref={containerRef}>
        <div className="data-table__inner" style={{ width: totalWidth }}>
          <div className="data-table__header-row" style={{ gridTemplateColumns }}>
            <div className="data-table__cell data-table__cell--index">#</div>
            {columns.map((column) => (
              <div className="data-table__cell" key={column} title={column}>
                {column}
              </div>
            ))}
          </div>

          <div className="data-table__body" style={{ height: totalHeight }}>
            {visibleRows.map((index) => {
              const row = rows[index];
              const isCopied = Boolean(row?.copied);
              return (
                <div
                  key={index}
                  className={`data-table__row ${isCopied ? "data-table__row--active" : ""}`}
                  style={{ gridTemplateColumns, top: index * ROW_HEIGHT, width: totalWidth }}
                  onClick={() => row && handleCopyRow(row, index)}
                  title={row ? "Copiar fila como Columna: Valor" : undefined}
                >
                  <div className="data-table__cell data-table__cell--index">
                    {isCopied ? (
                      <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                        <path
                          d="M3 8.5l3.5 3.5L13 4"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      <span>{index + 1}</span>
                    )}
                  </div>
                  {row
                    ? columns.map((column) => (
                        <div className="data-table__cell" key={column} title={row.data[column]}>
                          {row.data[column]}
                        </div>
                      ))
                    : (
                        <div className="data-table__cell data-table__cell--loading">Cargando…</div>
                      )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
