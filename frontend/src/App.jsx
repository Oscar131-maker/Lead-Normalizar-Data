import { useEffect, useRef, useState } from "react";
import Sidebar from "./components/Sidebar.jsx";
import UploadPanel from "./components/UploadPanel.jsx";
import DataTable from "./components/DataTable.jsx";
import Toast from "./components/Toast.jsx";
import LoginPage from "./components/LoginPage.jsx";
import {
  deleteSession,
  fetchMe,
  fetchSessionMeta,
  fetchSessionRows,
  fetchSessions,
  login,
  logout,
  markRowCopied,
  renameSession,
  uploadFile,
} from "./api.js";
import "./App.css";

const ROWS_PAGE_SIZE = 500;

export default function App() {
  const [authStatus, setAuthStatus] = useState("checking"); // checking | in | out
  const [sessions, setSessions] = useState([]);
  const [activeMeta, setActiveMeta] = useState(null);
  const [activeRows, setActiveRows] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [listError, setListError] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimeoutRef = useRef(null);
  const loadingSessionRef = useRef(null);

  useEffect(() => {
    fetchMe()
      .then(() => setAuthStatus("in"))
      .catch(() => setAuthStatus("out"));
    return () => {
      clearTimeout(toastTimeoutRef.current);
      loadingSessionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (authStatus === "in") loadSessions();
  }, [authStatus]);

  function resetWorkspace() {
    loadingSessionRef.current = null;
    setSessions([]);
    setActiveId(null);
    setActiveMeta(null);
    setActiveRows([]);
  }

  // If a session cookie expires mid-use, any API call will start
  // returning 401 — bounce back to the login screen instead of leaving
  // the user staring at a broken table.
  function handleAuthError(err) {
    if (err?.status === 401) {
      resetWorkspace();
      setAuthStatus("out");
      return true;
    }
    return false;
  }

  async function handleLogin(username, password) {
    await login(username, password);
    setAuthStatus("in");
  }

  async function handleLogout() {
    try {
      await logout();
    } catch {
      // Even if the request fails, drop the client-side session state.
    }
    resetWorkspace();
    setAuthStatus("out");
  }

  // Fetches rows in fixed-size pages and appends them as they arrive,
  // instead of waiting on one giant response. If the user opens a
  // different session mid-load, `loadingSessionRef` no longer matches
  // and the stale loop stops updating state.
  async function loadRowsProgressively(sessionId, total) {
    loadingSessionRef.current = sessionId;
    let offset = 0;
    while (offset < total && loadingSessionRef.current === sessionId) {
      try {
        const page = await fetchSessionRows(sessionId, offset, ROWS_PAGE_SIZE);
        if (loadingSessionRef.current !== sessionId) return;
        if (!page.rows.length) break;
        setActiveRows((prev) => [...prev, ...page.rows]);
        offset += page.rows.length;
      } catch (err) {
        if (loadingSessionRef.current === sessionId && !handleAuthError(err)) setListError(err.message);
        return;
      }
    }
  }

  // Optimistic UI update + persisted write, so the "already copied"
  // highlight survives reloads/revisits (it lives in the DB, not just
  // in this component's state).
  function handleRowCopied(rowIndex, copied = true) {
    setActiveRows((prev) =>
      prev.map((row) => (row.index === rowIndex ? { ...row, copied } : row))
    );
    if (activeId) {
      markRowCopied(activeId, rowIndex, copied).catch((err) => setListError(err.message));
    }
  }

  async function loadSessions() {
    setLoadingList(true);
    setListError(null);
    try {
      const data = await fetchSessions();
      setSessions(data);
    } catch (err) {
      if (!handleAuthError(err)) setListError(err.message);
    } finally {
      setLoadingList(false);
    }
  }

  async function handleOpen(id) {
    setActiveId(id);
    setActiveMeta(null);
    setActiveRows([]);
    setLoadingMeta(true);
    try {
      const meta = await fetchSessionMeta(id);
      setActiveMeta(meta);
      loadRowsProgressively(id, meta.num_rows);
    } catch (err) {
      if (!handleAuthError(err)) setListError(err.message);
    } finally {
      setLoadingMeta(false);
    }
  }

  async function handleUpload(file) {
    setUploading(true);
    setUploadError(null);
    try {
      const meta = await uploadFile(file);
      setActiveMeta(meta);
      setActiveRows([]);
      setActiveId(meta.id);
      loadRowsProgressively(meta.id, meta.num_rows);
      await loadSessions();
    } catch (err) {
      if (!handleAuthError(err)) setUploadError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleRename(id, title) {
    try {
      await renameSession(id, title);
      setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, title } : s)));
      setActiveMeta((prev) => (prev && prev.id === id ? { ...prev, title } : prev));
    } catch (err) {
      setListError(err.message);
    }
  }

  async function handleDelete(id) {
    try {
      await deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeId === id) {
        loadingSessionRef.current = null;
        setActiveId(null);
        setActiveMeta(null);
        setActiveRows([]);
      }
    } catch (err) {
      setListError(err.message);
    }
  }

  function showToast({ message, preview }) {
    clearTimeout(toastTimeoutRef.current);
    const trimmed =
      typeof preview === "string" ? preview.split("\n").slice(0, 4).join("\n") : String(preview);
    setToast({ message, preview: trimmed });
    toastTimeoutRef.current = setTimeout(() => setToast(null), 2200);
  }

  if (authStatus === "checking") {
    return <div className="app-loading app-loading--fullpage">Cargando…</div>;
  }

  if (authStatus === "out") {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="app-shell">
      <Sidebar
        sessions={sessions}
        activeId={activeId}
        onOpen={handleOpen}
        onRename={handleRename}
        onDelete={handleDelete}
        onLogout={handleLogout}
        onUploadClick={() => {
          loadingSessionRef.current = null;
          setActiveId(null);
          setActiveMeta(null);
          setActiveRows([]);
        }}
      />

      <main className="app-main">
        {listError && <div className="app-banner app-banner--error">{listError}</div>}

        {activeMeta && !loadingMeta ? (
          <DataTable
            key={activeMeta.id}
            meta={activeMeta}
            rows={activeRows}
            onCopied={showToast}
            onRowCopied={handleRowCopied}
          />
        ) : loadingMeta ? (
          <div className="app-loading">Cargando tabla…</div>
        ) : (
          <UploadPanel onUpload={handleUpload} uploading={uploading} error={uploadError} />
        )}
      </main>

      <Toast message={toast?.message} preview={toast?.preview} />
    </div>
  );
}
