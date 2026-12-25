import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { getToken } from "../api/client";
import { useAuth } from "../auth";
import { ErrorNote } from "../components/ui";

// Вход в систему. Самостоятельной регистрации нет: учётные записи создаёт администратор
// (Backend не предоставляет публичного эндпоинта регистрации).
export function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  // Уже авторизован — на Dashboard.
  if (getToken()) return <Navigate to="/" replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(username, password);
      // После успешного входа пользователь появляется в контексте —
      // компонент перерендерится и выше сработает редирект на "/".
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="card login-card" onSubmit={onSubmit}>
        <h1>IMS — вход в систему</h1>
        <p className="hint">Система мониторинга промышленного оборудования</p>
        <label className="field">
          <span>Имя пользователя</span>
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label className="field">
          <span>Пароль</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <ErrorNote error={error} />
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? "Вход…" : "Войти"}
        </button>
        <p className="hint">Учётные записи создаёт администратор: самостоятельной регистрации нет.</p>
      </form>
    </div>
  );
}