import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "../api/client";
import { useAuth } from "../auth";
import type { User } from "../api/types";
import { Badge, ConfirmDialog, Empty, ErrorNote, Loading, formatTime } from "../components/ui";

// Идентификаторы ролей заданы сидом в Backend main.py (Operator=1, Engineer=2, Admin=3);
// отдельного эндпоинта списка ролей в API нет.
const ROLE_OPTIONS = [
  { id: 1, label: "Оператор" },
  { id: 2, label: "Инженер" },
  { id: 3, label: "Администратор" },
];

interface UserFormState {
  username: string;
  full_name: string;
  password: string;
  role_id: number;
  is_active: boolean;
}

const EMPTY_FORM: UserFormState = {
  username: "",
  full_name: "",
  password: "",
  role_id: 1,
  is_active: true,
};

export function Users() {
  const { user: currentUser } = useAuth();

  const [items, setItems] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [form, setForm] = useState<UserFormState | null>(null);
  const [formError, setFormError] = useState<unknown>(null);
  // Подтверждение блокировки/разблокировки (вместо window.confirm).
  const [confirm, setConfirm] = useState<{ item: User; action: string } | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api
      .listUsers()
      .then((data) => {
        setItems(data);
        setError(null);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitForm = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setFormError(null);
    try {
      await api.createUser(form);
      setForm(null);
      load();
    } catch (err) {
      setFormError(err);
    }
  };

  const patchUser = async (id: number, patch: { is_active?: boolean; role_id?: number }) => {
    try {
      await api.updateUser(id, patch);
      load();
    } catch (err) {
      setError(err);
    }
  };

  const toggleActive = (item: User) => {
    setConfirm({ item, action: item.is_active ? "Заблокировать" : "Разблокировать" });
  };

  const confirmToggle = async () => {
    if (!confirm) return;
    const { item } = confirm;
    setConfirm(null);
    await patchUser(item.id, { is_active: !item.is_active });
  };

  return (
    <>
      <div className="page-head">
        <h1>Пользователи</h1>
        <button type="button" className="btn btn--primary" onClick={() => setForm(EMPTY_FORM)}>
          Добавить пользователя
        </button>
      </div>

      <ErrorNote error={error} />

      {confirm && (
        <ConfirmDialog
          title={`${confirm.action} пользователя`}
          message={`${confirm.action} пользователя «${confirm.item.username}»?\n${
            confirm.action === "Заблокировать"
              ? "Пользователь не сможет войти в систему, пока его не разблокируют."
              : "Пользователь снова сможет войти в систему."
          }`}
          confirmLabel={confirm.action}
          onConfirm={confirmToggle}
          onCancel={() => setConfirm(null)}
        />
      )}

      {form && (
        <section className="card">
          <h2>Новый пользователь</h2>
          <form onSubmit={submitForm}>
            <div className="form-grid">
              <label className="field">
                <span>Имя пользователя</span>
                <input
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  minLength={3}
                  required
                />
              </label>
              <label className="field">
                <span>ФИО</span>
                <input
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  required
                />
              </label>
              <label className="field">
                <span>Пароль</span>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  minLength={8}
                  required
                />
              </label>
              <label className="field">
                <span>Роль</span>
                <select value={form.role_id} onChange={(e) => setForm({ ...form, role_id: Number(e.target.value) })}>
                  {ROLE_OPTIONS.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Состояние</span>
                <select
                  value={form.is_active ? "active" : "blocked"}
                  onChange={(e) => setForm({ ...form, is_active: e.target.value === "active" })}
                >
                  <option value="active">Активен</option>
                  <option value="blocked">Заблокирован</option>
                </select>
              </label>
            </div>
            <ErrorNote error={formError} />
            <div className="row-actions">
              <button type="submit" className="btn btn--primary">
                Создать
              </button>
              <button type="button" className="btn" onClick={() => setForm(null)}>
                Отмена
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="card">
        {loading ? (
          <Loading />
        ) : items.length === 0 ? (
          <Empty>Пользователей нет.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Пользователь</th>
                  <th>ФИО</th>
                  <th>Роль</th>
                  <th>Состояние</th>
                  <th>Создан</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.id}</td>
                    <td>{item.username}</td>
                    <td>{item.full_name}</td>
                    <td>
                      {/* Себя переключить нельзя — иначе админ потеряет доступ. */}
                      <select
                        value={item.role.id}
                        onChange={(e) => patchUser(item.id, { role_id: Number(e.target.value) })}
                        disabled={item.id === currentUser?.id}
                      >
                        {ROLE_OPTIONS.map((role) => (
                          <option key={role.id} value={role.id}>
                            {role.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <Badge tone={item.is_active ? "ok" : "neutral"}>
                        {item.is_active ? "Активен" : "Заблокирован"}
                      </Badge>
                    </td>
                    <td>{formatTime(item.created_at)}</td>
                    <td>
                      <div className="row-actions">
                        {item.id !== currentUser?.id && (
                          <button type="button" className="btn btn--small" onClick={() => toggleActive(item)}>
                            {item.is_active ? "Заблокировать" : "Разблокировать"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}