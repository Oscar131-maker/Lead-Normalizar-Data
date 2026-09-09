import { useRef } from "react";
import SessionItem from "./SessionItem.jsx";
import { useResizableSidebar } from "../hooks/useResizableSidebar.js";
import "./Sidebar.css";

export default function Sidebar({ sessions, activeId, onOpen, onRename, onDelete, onUploadClick, onLogout }) {
  const { width, isDragging, startDrag } = useResizableSidebar();
  const asideRef = useRef(null);

  return (
    <aside
      ref={asideRef}
      className={`sidebar ${isDragging ? "sidebar--dragging" : ""}`}
      style={{ width }}
    >
      <div className="sidebar__header">
        <div className="sidebar__brand">
          <span className="sidebar__brand-mark">DN</span>
          <span className="sidebar__brand-name">Normalizador</span>
        </div>
        <button type="button" className="sidebar__upload-btn" onClick={onUploadClick}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
            <path d="M8 2v9M4 6l4-4 4 4M3 13h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Subir archivo
        </button>
      </div>

      <div className="sidebar__list-label">Subidas recientes</div>
      <div className="sidebar__list">
        {sessions.length === 0 && (
          <p className="sidebar__empty">Aún no subes ningún archivo.</p>
        )}
        {sessions.map((session) => (
          <SessionItem
            key={session.id}
            session={session}
            isActive={session.id === activeId}
            onOpen={onOpen}
            onRename={onRename}
            onDelete={onDelete}
          />
        ))}
      </div>

      <div className="sidebar__footer">
        <button type="button" className="sidebar__logout-btn" onClick={onLogout}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
            <path
              d="M6 2H3.5A1.5 1.5 0 0 0 2 3.5v9A1.5 1.5 0 0 0 3.5 14H6M11 11l3-3-3-3M14 8H6"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Cerrar sesión
        </button>
      </div>

      <div
        className="sidebar__resize-handle"
        onMouseDown={startDrag}
        onTouchStart={startDrag}
        role="separator"
        aria-orientation="vertical"
        aria-label="Ajustar ancho de la barra lateral"
      />
    </aside>
  );
}
