import { useMemo } from "react";
import { formatRowForClipboard } from "../utils/formatRow.js";
import { useVirtualRows } from "../hooks/useVirtualRows.js";
import "./DataTable.css";

const ROW_HEIGHT = 40;
const INDEX_COL_WIDTH = 56;
const DATA_COL_WIDTH = 200;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_REGEX = /^(https?:\/\/)?(www\.)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/\S*)?$/;

function normalizeUrl(url) {
  if (/^https?:\/\//i.test(url)) return url;
  return `https://${url}`;
}

function DataCell({ value, onCopied }) {
  const str = String(value ?? "");
  const isEmail = EMAIL_REGEX.test(str);
  const isUrl = !isEmail && URL_REGEX.test(str);

  if (isEmail) {
    return (
      <div className="data-table__cell data-table__cell--email" title={str}>
        <input
          className="data-table__cell-input"
          type="text"
          readOnly
          value={str}
          onClick={(e) => e.stopPropagation()}
        />
        <button
          className="data-table__cell-action"
          onClick={(e) => {
            e.stopPropagation();
            navigator.clipboard.writeText(str).then(() =>
              onCopied?.({ message: "Correo copiado", preview: str })
            );
          }}
          title="Copiar correo"
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
            <rect x="5" y="5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.4"/>
            <path d="M3 11V4a1 1 0 0 1 1-1h7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
          </svg>
        </button>
      </div>
    );
  }

  if (isUrl) {
    return (
      <div className="data-table__cell data-table__cell--url" title={str}>
        <input
          className="data-table__cell-input"
          type="text"
          readOnly
          value={str}
          onClick={(e) => e.stopPropagation()}
        />
        <button
          className="data-table__cell-action"
          onClick={(e) => {
            e.stopPropagation();
            window.open(normalizeUrl(str), "_blank", "noopener,noreferrer");
          }}
          title="Abrir enlace"
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
            <path d="M6 4h6v6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M12 4L4 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
          </svg>
        </button>
      </div>
    );
  }

  return (
    <div className="data-table__cell" title={str}>
      {str}
    </div>
  );
}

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
    onRowCopied?.(index, true);
    onCopied?.({ message: "Fila copiada", preview: text });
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
                      <>
                        <svg className="data-table__check" width="13" height="13" viewBox="0 0 16 16" fill="none">
                          <path
                            d="M3 8.5l3.5 3.5L13 4"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <button
                          className="data-table__unmark"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRowCopied?.(index, false);
                          }}
                          title="Desmarcar fila"
                        >
                          <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                            <path
                              d="M4 4l8 8M12 4l-8 8"
                              stroke="currentColor"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                            />
                          </svg>
                        </button>
                      </>
                    ) : (
                      <span>{index + 1}</span>
                    )}
                  </div>
                  {row
                    ? columns.map((column) => (
                        <DataCell key={column} value={row.data[column]} onCopied={onCopied} />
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
