import { useEffect, useRef, useState } from "react";
import "./SessionItem.css";

const dateFormatter = new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short" });
const timeFormatter = new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit" });

export default function SessionItem({ session, isActive, onOpen, onRename, onDelete }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [titleDraft, setTitleDraft] = useState(session.title);
  const menuRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
        setConfirmingDelete(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [menuOpen]);

  useEffect(() => {
    if (renaming) inputRef.current?.select();
  }, [renaming]);

  const createdDate = new Date(session.created_at);

  function commitRename() {
    const trimmed = titleDraft.trim();
    setRenaming(false);
    if (trimmed && trimmed !== session.title) {
      onRename(session.id, trimmed);
    } else {
      setTitleDraft(session.title);
    }
  }

  return (
    <div className={`session-item ${isActive ? "session-item--active" : ""}`}>
      <button
        type="button"
        className="session-item__body"
        onClick={() => !renaming && onOpen(session.id)}
      >
        {renaming ? (
          <input
            ref={inputRef}
            className="session-item__input"
            value={titleDraft}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => setTitleDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitRename();
              if (event.key === "Escape") {
                setTitleDraft(session.title);
                setRenaming(false);
              }
            }}
            onBlur={commitRename}
          />
        ) : (
          <span className="session-item__title" title={session.title}>
            {session.title}
          </span>
        )}
        <span className="session-item__meta">
          {dateFormatter.format(createdDate)} · {timeFormatter.format(createdDate)} · {session.num_rows} filas
        </span>
      </button>

      <div className="session-item__menu" ref={menuRef}>
        <button
          type="button"
          className="session-item__menu-trigger"
          aria-label="Abrir opciones"
          aria-expanded={menuOpen}
          onClick={(event) => {
            event.stopPropagation();
            setMenuOpen((open) => !open);
            setConfirmingDelete(false);
          }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="3" r="1.4" fill="currentColor" />
            <circle cx="8" cy="8" r="1.4" fill="currentColor" />
            <circle cx="8" cy="13" r="1.4" fill="currentColor" />
          </svg>
        </button>

        {menuOpen && (
          <div className="session-item__dropdown" role="menu">
            {!confirmingDelete ? (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onOpen(session.id);
                    setMenuOpen(false);
                  }}
                >
                  Editar
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setRenaming(true);
                    setMenuOpen(false);
                  }}
                >
                  Cambiar nombre
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="session-item__danger"
                  onClick={() => setConfirmingDelete(true)}
                >
                  Eliminar
                </button>
              </>
            ) : (
              <div className="session-item__confirm">
                <span>¿Eliminar esta subida?</span>
                <div className="session-item__confirm-actions">
                  <button type="button" onClick={() => setConfirmingDelete(false)}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="session-item__danger"
                    onClick={() => {
                      onDelete(session.id);
                      setMenuOpen(false);
                      setConfirmingDelete(false);
                    }}
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
