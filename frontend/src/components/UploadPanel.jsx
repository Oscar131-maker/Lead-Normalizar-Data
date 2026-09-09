import { useCallback, useRef, useState } from "react";
import "./UploadPanel.css";

const ACCEPTED = [".xlsx", ".xls", ".csv"];

export default function UploadPanel({ onUpload, uploading, error }) {
  const [isDragOver, setIsDragOver] = useState(false);
  const inputRef = useRef(null);

  const handleFiles = useCallback(
    (files) => {
      const file = files?.[0];
      if (!file) return;
      const isAccepted = ACCEPTED.some((ext) => file.name.toLowerCase().endsWith(ext));
      if (!isAccepted) return;
      onUpload(file);
    },
    [onUpload]
  );

  return (
    <div className="upload-panel">
      <div className="upload-panel__intro">
        <p className="upload-panel__eyebrow">Columna 1 | Columna 2 | Columna 3</p>
        <h1>De la fila a un texto que se puede pegar en cualquier parte.</h1>
        <p className="upload-panel__lede">
          Sube tu exportable en <strong>.xlsx</strong> o <strong>.csv</strong>. Cada fila se
          convierte en un bloque de <em>Columna: Valor</em>, listo para pegar sin perder de
          vista qué dato es cuál.
        </p>
      </div>

      <div
        className={`upload-panel__dropzone ${isDragOver ? "upload-panel__dropzone--active" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragOver(false);
          handleFiles(event.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          hidden
          onChange={(event) => handleFiles(event.target.files)}
        />
        {uploading ? (
          <p className="upload-panel__status">Procesando archivo…</p>
        ) : (
          <>
            <div className="upload-panel__icon">
              <svg width="28" height="28" viewBox="0 0 16 16" fill="none">
                <path d="M8 2v9M4 6l4-4 4 4M3 13h10" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <p className="upload-panel__cta">Arrastra tu archivo aquí o haz clic para elegirlo</p>
            <p className="upload-panel__hint">.xlsx, .xls o .csv</p>
          </>
        )}
      </div>

      {error && <p className="upload-panel__error">{error}</p>}
    </div>
  );
}
