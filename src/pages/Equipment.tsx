import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "../api/client";
import { hasRole, useAuth } from "../auth";
import type { Equipment, Sensor } from "../api/types";
import { Badge, ConfirmDialog, Empty, ErrorNote, Loading, SIGNAL_TYPE_LABELS } from "../components/ui";

// Форма: id === null — создание, иначе редактирование.
interface EquipmentFormState {
  id: number | null;
  name: string;
  equipment_type: string;
  location: string;
  status: boolean;
  description: string;
}

const EMPTY_FORM: EquipmentFormState = {
  id: null,
  name: "",
  equipment_type: "",
  location: "",
  status: true,
  description: "",
};

type StatusFilter = "all" | "active" | "archived";

export function Equipment() {
  const { role } = useAuth();
  const canManage = hasRole(role, "Engineer", "Admin");
  const canDelete = role === "Admin";

  const [items, setItems] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [form, setForm] = useState<EquipmentFormState | null>(null);
  const [formError, setFormError] = useState<unknown>(null);
  const [expanded, setExpanded] = useState<number[]>([]);
  const [sensorsByEquipment, setSensorsByEquipment] = useState<Record<number, Sensor[] | undefined>>({});
  // Подтверждение деактивации (вместо window.confirm).
  const [confirmRemove, setConfirmRemove] = useState<Equipment | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api
      .listEquipment({
        search: search.trim() || undefined,
        status: statusFilter === "all" ? undefined : statusFilter === "active",
      })
      .then((data) => {
        setItems(data);
        setError(null);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [search, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const submitForm = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setFormError(null);
    const payload = {
      name: form.name,
      equipment_type: form.equipment_type,
      location: form.location,
      status: form.status,
      description: form.description.trim() || null,
    };
    try {
      if (form.id === null) await api.createEquipment(payload);
      else await api.updateEquipment(form.id, payload);
      setForm(null);
      load();
    } catch (err) {
      setFormError(err);
    }
  };

  const removeItem = (item: Equipment) => {
    setConfirmRemove(item);
  };

  const confirmRemoveItem = async () => {
    if (!confirmRemove) return;
    const item = confirmRemove;
    setConfirmRemove(null);
    try {
      await api.deleteEquipment(item.id);
      load();
    } catch (err) {
      setError(err);
    }
  };

  const toggleSensors = async (equipmentId: number) => {
    if (expanded.includes(equipmentId)) {
      setExpanded(expanded.filter((id) => id !== equipmentId));
      return;
    }
    setExpanded([...expanded, equipmentId]);
    try {
      const data = await api.listEquipmentSensors(equipmentId);
      setSensorsByEquipment((prev) => ({ ...prev, [equipmentId]: data }));
    } catch (err) {
      setError(err);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>Оборудование</h1>
        {canManage && (
          <button type="button" className="btn btn--primary" onClick={() => setForm(EMPTY_FORM)}>
            Добавить оборудование
          </button>
        )}
      </div>

      <ErrorNote error={error} />

      {confirmRemove && (
        <ConfirmDialog
          title="Деактивация оборудования"
          message={`Деактивировать оборудование «${confirmRemove.name}»? История сохранится в архиве.`}
          confirmLabel="Деактивировать"
          onConfirm={confirmRemoveItem}
          onCancel={() => setConfirmRemove(null)}
        />
      )}

      {form && (
        <section className="card">
          <h2>{form.id === null ? "Регистрация оборудования" : `Редактирование: ${form.name}`}</h2>
          <form onSubmit={submitForm}>
            <div className="form-grid">
              <label className="field">
                <span>Наименование</span>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </label>
              <label className="field">
                <span>Тип</span>
                <input
                  value={form.equipment_type}
                  onChange={(e) => setForm({ ...form, equipment_type: e.target.value })}
                  placeholder="например, паровая турбина"
                  required
                />
              </label>
              <label className="field">
                <span>Местоположение</span>
                <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required />
              </label>
              <label className="field">
                <span>Статус</span>
                <select
                  value={form.status ? "active" : "archived"}
                  onChange={(e) => setForm({ ...form, status: e.target.value === "active" })}
                >
                  <option value="active">Активно</option>
                  <option value="archived">Архив</option>
                </select>
              </label>
              <label className="field field--full">
                <span>Описание</span>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                />
              </label>
            </div>
            <ErrorNote error={formError} />
            <div className="row-actions">
              <button type="submit" className="btn btn--primary">
                Сохранить
              </button>
              <button type="button" className="btn" onClick={() => setForm(null)}>
                Отмена
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="card">
        <form className="filters" onSubmit={(event) => event.preventDefault()}>
          <label className="field">
            <span>Поиск</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Наименование, тип, местоположение"
            />
          </label>
          <label className="field">
            <span>Статус</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}>
              <option value="all">Все</option>
              <option value="active">Активные</option>
              <option value="archived">Архив</option>
            </select>
          </label>
        </form>

        {loading ? (
          <Loading />
        ) : items.length === 0 ? (
          <Empty>Оборудование не найдено.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Наименование</th>
                  <th>Тип</th>
                  <th>Местоположение</th>
                  <th>Статус</th>
                  <th>Описание</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.id}</td>
                    <td>{item.name}</td>
                    <td>{item.equipment_type}</td>
                    <td>{item.location}</td>
                    <td>
                      <Badge tone={item.status ? "ok" : "neutral"}>{item.status ? "Активно" : "Архив"}</Badge>
                    </td>
                    <td className="cell-muted">{item.description ?? "—"}</td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="btn btn--small" onClick={() => toggleSensors(item.id)}>
                          {expanded.includes(item.id) ? "Скрыть датчики" : "Датчики"}
                        </button>
                        {canManage && (
                          <button
                            type="button"
                            className="btn btn--small"
                            onClick={() =>
                              setForm({
                                id: item.id,
                                name: item.name,
                                equipment_type: item.equipment_type,
                                location: item.location,
                                status: item.status,
                                description: item.description ?? "",
                              })
                            }
                          >
                            Изменить
                          </button>
                        )}
                        {canDelete && (
                          <button type="button" className="btn btn--small" onClick={() => removeItem(item)}>
                            В архив
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {expanded.map((equipmentId) => {
              const data = sensorsByEquipment[equipmentId];
              return (
                <div key={equipmentId} className="sub-table">
                  {!data ? (
                    <Loading />
                  ) : data.length === 0 ? (
                    <Empty>У оборудования нет датчиков.</Empty>
                  ) : (
                    <table className="table">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Датчик</th>
                          <th>Тип параметра</th>
                          <th>Диапазон</th>
                          <th>Включён</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.map((sensor) => (
                          <tr key={sensor.id}>
                            <td>{sensor.id}</td>
                            <td>{sensor.name}</td>
                            <td>
                              {SIGNAL_TYPE_LABELS[sensor.signal_type] ?? sensor.signal_type} ({sensor.unit})
                            </td>
                            <td>
                              {sensor.min_value} … {sensor.max_value}
                            </td>
                            <td>
                              <Badge tone={sensor.is_enabled ? "ok" : "neutral"}>
                                {sensor.is_enabled ? "да" : "нет"}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}