const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

async function handleResponse(res) {
  if (!res.ok) {
    let detail = `Error ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // response had no JSON body
    }
    const error = new Error(detail);
    error.status = res.status;
    throw error;
  }
  if (res.status === 204) return null;
  return res.json();
}

// `credentials: "include"` on every call so the httpOnly session cookie
// set by /api/auth/login is sent back on every request — this is what
// keeps the API protected without any token handling in JS (safe from
// XSS token theft, since client-side code never touches the cookie).
function apiFetch(path, options = {}) {
  return fetch(`${API_URL}${path}`, { credentials: "include", ...options }).then(handleResponse);
}

function apiFetchJson(path, options = {}) {
  return apiFetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
}

export async function login(username, password) {
  return apiFetchJson("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function logout() {
  return apiFetch("/api/auth/logout", { method: "POST" });
}

export async function fetchMe() {
  return apiFetch("/api/auth/me");
}

export async function fetchSessions() {
  return apiFetch("/api/sessions");
}

export async function fetchSessionMeta(id) {
  return apiFetch(`/api/sessions/${id}`);
}

export async function fetchSessionRows(id, offset, limit) {
  return apiFetch(`/api/sessions/${id}/rows?offset=${offset}&limit=${limit}`);
}

export async function markRowCopied(id, rowIndex, copied = true) {
  return apiFetchJson(`/api/sessions/${id}/rows/${rowIndex}`, {
    method: "PATCH",
    body: JSON.stringify({ copied }),
  });
}

export async function uploadFile(file) {
  const formData = new FormData();
  formData.append("file", file);
  return apiFetch("/api/sessions/upload", { method: "POST", body: formData });
}

export async function renameSession(id, title) {
  return apiFetchJson(`/api/sessions/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
}

export async function deleteSession(id) {
  return apiFetch(`/api/sessions/${id}`, { method: "DELETE" });
}
