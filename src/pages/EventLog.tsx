import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "../api/client";
import type { Equipment, EventLogEntry } from "../api/types";
import { Empty, ErrorNote, Loading, formatTime } from "../components/ui";

const PAGE_SIZE = 100;

interface AppliedFilters {
  start: string;
  end: string;
  eventType: string;
  equipmentId: string;
}

const EMPTY_FILTERS: AppliedFilters = { start: "", end: "", eventType: "", equipmentId: "" };

// Русские подписи типов событий API (в API значения остаются на английском).
const EVENT_TYPE_LABELS: Record<string, string> = {
  user_login_success: "Вход в систему",
  user_login_failure: "Ошибка входа",
  user_created: "Создание пользователя",
  user_updated: "Изменение пользователя",
  equipment_created: "Создание оборудования",
  equipment_updated: "Изменение оборудования",
  equipment_deleted: "Удаление оборудования",
  sensor_created: "Создание датчика",
  sensor_updated: "Изменение датчика",
  sensor_enabled: "Включение датчика",
  sensor_disabled: "Выключение датчика",
  emulation_started: "Запуск эмуляции",
  emulation_stopped: "Остановка эмуляции",
  emulation_failed: "Сбой эмуляции",
  telemetry_received: "Показание датчика",
  alert_triggered: "Обнаружение отклонения",
};

export function EventLog() {
  const [entries, setEntries] = useState<EventLogEntry[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [page, setPage] = useState(1);
  // Значения полей формы; применённые фильтры — отдельным состоянием (кнопка «Применить»).
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [applied, setApplied] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    api
      .listEquipment()
      .then(setEquipment)
      .catch(() => {
        /* справочник не критичен */
      });
  }, []);

  const load = useCallback((appliedFilters: AppliedFilters, pageNumber: number) => {
    setLoading(true);
    api
      .listEvents({
        start: appliedFilters.start ? new Date(appliedFilters.start).toISOString() : undefined,
        end: appliedFilters.end ? new Date(appliedFilters.end).toISOString() : undefined,
        event_type: appliedFilters.eventType.trim() || undefined,
        equipment_id: appliedFilters.equipmentId ? Number(appliedFilters.equipmentId) : undefined,
        page: pageNumber,
      })
      .then((data) => {
        setEntries(data);
        setError(null);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load(applied, page);
  }, [load, applied, page]);

  const onApply = (event: FormEvent) => {
    event.preventDefault();
    setApplied(filters);
    setPage(1);
  };

  const onReset = () => {
    setFilters(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  };

  return (
    <>
      <div className="page-head">
        <h1>Журнал событий</h1>
      </div>

      <section className="card card--auto">
        <form className="filters" onSubmit={onApply}>
          <label className="field">
            <span>С</span>
            <input
              type="datetime-local"
              value={filters.start}
              onChange={(e) => setFilters({ ...filters, start: e.target.value })}
            />
          </label>
          <label className="field">
            <span>По</span>
            <input type="datetime-local" value={filters.end} onChange={(e) => setFilters({ ...filters, end: e.target.value })} />
          </label>
          <label className="field">
            <span>Тип события</span>
            <select
              value={filters.eventType}
              onChange={(e) => setFilters({ ...filters, eventType: e.target.value })}
            >
              <option value="">Все</option>
              {Object.entries(EVENT_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Оборудование</span>
            <select value={filters.equipmentId} onChange={(e) => setFilters({ ...filters, equipmentId: e.target.value })}>
              <option value="">Все</option>
              {equipment.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <div className="row-actions">
            <button type="submit" className="btn btn--primary btn--small">
              Применить
            </button>
            <button type="button" className="btn btn--small" onClick={onReset}>
              Сбросить
            </button>
          </div>
        </form>

        <ErrorNote error={error} />

        {loading ? (
          <Loading />
        ) : entries.length === 0 ? (
          <Empty>Событий нет.</Empty>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Время</th>
                    <th>Тип</th>
                    <th>Польз.</th>
                    <th>Оборуд.</th>
                    <th>Датчик</th>
                    <th>Детали</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.id}>
                      <td>{formatTime(entry.created_at)}</td>
                      <td>{EVENT_TYPE_LABELS[entry.event_type] ?? entry.event_type}</td>
                      <td>{entry.user_id ?? "—"}</td>
                      <td>{entry.equipment_id ?? "—"}</td>
                      <td>{entry.sensor_id ?? "—"}</td>
                      <td className="cell-muted" title={entry.details ? JSON.stringify(entry.details) : undefined}>
                        {entry.details ? JSON.stringify(entry.details).slice(0, 120) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <button type="button" className="btn btn--small" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Назад
              </button>
              <span>Стр. {page}</span>
              <button
                type="button"
                className="btn btn--small"
                disabled={entries.length < PAGE_SIZE}
                onClick={() => setPage(page + 1)}
              >
                Вперёд
              </button>
            </div>
          </>
        )}
      </section>
    </>
  );
}