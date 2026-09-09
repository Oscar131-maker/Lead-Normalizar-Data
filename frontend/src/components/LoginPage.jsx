import { useState } from "react";
import "./LoginPage.css";

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!username.trim() || !password || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onLogin(username.trim(), password);
    } catch (err) {
      setError(err.message || "No se pudo iniciar sesión.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit} autoComplete="on">
        <div className="login-card__brand">
          <span className="login-card__brand-mark">DN</span>
          <span className="login-card__brand-name">Normalizador</span>
        </div>

        <h1>Iniciar sesión</h1>
        <p className="login-card__lede">
          Accede con las credenciales configuradas para esta instancia.
        </p>

        <label className="login-card__field">
          <span>Usuario</span>
          <input
            type="text"
            name="username"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoFocus
            required
          />
        </label>

        <label className="login-card__field">
          <span>Contraseña</span>
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>

        {error && <p className="login-card__error">{error}</p>}

        <button type="submit" className="login-card__submit" disabled={submitting}>
          {submitting ? "Verificando…" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
