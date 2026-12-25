import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "../api/client";
import { useTelemetryFeed } from "../api/ws";
import { hasRole, useAuth } from "../auth";
import { SIGNAL_TYPES, SIGNAL_UNITS, type Equipment, type Sensor, type SignalType, type SignalUnit } from "../api/types";
import { Badge, Empty, ErrorNote, Loading, SIGNAL_TYPE_LABELS, formatTime, formatValue } from "../components/ui";

// Поля формы — строки (значение из input), при отправке приводим через Number().
interface SensorFormState {
  id: number | null;
  equipment_id: number;
  name: string;
  signal_type: SignalType;
  unit: SignalUnit;
  min_value: string;
  max_value: string;
  warning_threshold: string;
  critical_threshold: string;
  sampling_interval: string;
  is_enabled: boolean;
}

const emptyForm = (equipmentId: number): SensorFormState => ({
  id: null,
  equipment_id: equipmentId,
  name: "",
  signal_type: "temperature",
  unit: "C",
  min_value: "",
  max_value: "",
  warning_threshold: "",
  critical_threshold: "",
  sampling_interval: "60",
  is_enabled: true,
});

interface RowMessage {
  text: string;
  tone: "ok" | "error";
}

export function Sensors() {
  const { role } = useAuth();
  const canManage = hasRole(role, "Engineer", "Admin");
  const { latest } = useTelemetryFeed();

  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [form, setForm] = useState<SensorFormState | null>(null);
  const [formError, setFormError] = useState<unknown>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [rowMessages, setRowMessages] = useState<Record<number, RowMessage>>({});

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([api.listSensors(), api.listEquipment()])
      .then(([sensorList, equipmentList]) => {
        setSensors(sensorList);
        setEquipment(equipmentList);
        setError(null);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const equipmentById = new Map(equipment.map((item) => [item.id, item]));

  const submitForm = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setFormError(null);
    const payload = {
      equipment_id: form.equipment_id,
      name: form.name,
      signal_type: form.signal_type,
      unit: form.unit,
      min_value: Number(form.min_value),
      max_value: Number(form.max_value),
      warning_threshold: Number(form.warning_threshold),
      critical_threshold: Number(form.critical_threshold),
      sampling_interval: Number(form.sampling_interval),
      is_enabled: form.is_enabled,
    };
    try {
      if (form.id === null) await api.createSensor(payload);
      else await api.updateSensor(form.id, payload);
      setForm(null);
      load();
    } catch (err) {
      setFormError(err);
    }
  };

  // Запуск/остановка эмуляции. Backend: start → 409, если сессия уже идёт или датчик выключен;
  // stop → 404, если нет запущенной сессии. Показываем сообщение из ответа.
  const runAction = async (sensor: Sensor, action: "start" | "stop") => {
    setPendingId(sensor.id);
    try {
      const result =
        action === "start" ? await api.startEmulation(sensor.id) : await api.stopEmulation(sensor.id);
      setRowMessages((prev) => ({
        ...prev,
        [sensor.id]: {
          text:
            action === "start"
              ? `Эмуляция запущена (сессия ${result.session_id}).`
              : "Эмуляция остановлена.",
          tone: "ok",
        },
      }));
    } catch (err) {
      setRowMessages((prev) => ({
        ...prev,
        [sensor.id]: { text: err instanceof Error ? err.message : String(err), tone: "error" },
      }));
    } finally {
      setPendingId(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>Датчики</h1>
        {canManage && (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setForm(emptyForm(equipment[0]?.id ?? 0))}
            disabled={equipment.length === 0}
          >
            Добавить датчик
          </button>
        )}
      </div>

      <ErrorNote error={error} />

      {form && (
        <section className="card">
          <h2>{form.id === null ? "Создание датчика" : `Редактирование: ${form.name}`}</h2>
          <form onSubmit={submitForm}>
            <div className="form-grid">
              <label className="field">
                <span>Оборудование</span>
                <select
                  value={form.equipment_id}
                  onChange={(e) => setForm({ ...form, equipment_id: Number(e.target.value) })}
                >
                  {equipment.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Наименование</span>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </label>
              <label className="field">
                <span>Тип параметра</span>
                <select
                  value={form.signal_type}
                  onChange={(e) => setForm({ ...form, signal_type: e.target.value as SignalType })}
                >
                  {SIGNAL_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {SIGNAL_TYPE_LABELS[type] ?? type}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Единица измерения</span>
                <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value as SignalUnit })}>
                  {SIGNAL_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Мин. значение</span>
                <input type="number" step="any" value={form.min_value} onChange={(e) => setForm({ ...form, min_value: e.target.value })} required />
              </label>
              <label className="field">
                <span>Макс. значение</span>
                <input type="number" step="any" value={form.max_value} onChange={(e) => setForm({ ...form, max_value: e.target.value })} required />
              </label>
              <label className="field">
                <span>Порог предупреждения</span>
                <input type="number" step="any" value={form.warning_threshold} onChange={(e) => setForm({ ...form, warning_threshold: e.target.value })} required />
              </label>
              <label className="field">
                <span>Критический порог</span>
                <input type="number" step="any" value={form.critical_threshold} onChange={(e) => setForm({ ...form, critical_threshold: e.target.value })} required />
              </label>
              <label className="field">
                <span>Интервал генерации, с</span>
                <input type="number" step="1" min={1} value={form.sampling_interval} onChange={(e) => setForm({ ...form, sampling_interval: e.target.value })} required />
              </label>
              <label className="field">
                <span>Включён</span>
                <select value={form.is_enabled ? "yes" : "no"} onChange={(e) => setForm({ ...form, is_enabled: e.target.value === "yes" })}>
                  <option value="yes">да</option>
                  <option value="no">нет</option>
                </select>
              </label>
            </div>
            <p className="hint">
              Сервер проверит: минимум &lt; максимум, пороги в диапазоне датчика, |порог предупреждения| &lt; |критический
              порог|.
            </p>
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
        {loading ? (
          <Loading />
        ) : sensors.length === 0 ? (
          <Empty>Датчиков нет. Создайте оборудование и датчик.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Оборудование</th>
                  <th>Датчик</th>
                  <th>Тип параметра</th>
                  <th>Диапазон</th>
                  <th>Предупр.</th>
                  <th>Критич.</th>
                  <th>Интервал, с</th>
                  <th>Включён</th>
                  <th>Последнее значение</th>
                  <th>Эмуляция</th>
                </tr>
              </thead>
              <tbody>
                {sensors.map((sensor) => {
                  const live = latest[sensor.id];
                  const message = rowMessages[sensor.id];
                  return (
                    <tr key={sensor.id}>
                      <td>{equipmentById.get(sensor.equipment_id)?.name ?? `#${sensor.equipment_id}`}</td>
                      <td>{sensor.name}</td>
                      <td>
                        {SIGNAL_TYPE_LABELS[sensor.signal_type] ?? sensor.signal_type} ({sensor.unit})
                      </td>
                      <td>
                        {sensor.min_value} … {sensor.max_value}
                      </td>
                      <td>{sensor.warning_threshold}</td>
                      <td>{sensor.critical_threshold}</td>
                      <td>{sensor.sampling_interval}</td>
                      <td>
                        <Badge tone={sensor.is_enabled ? "ok" : "neutral"}>{sensor.is_enabled ? "да" : "нет"}</Badge>
                      </td>
                      <td>
                        {live ? (
                          <>
                            {formatValue(live.value)} {sensor.unit}
                            <div className="hint">{formatTime(live.measured_at)}</div>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        {canManage ? (
                          <>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="btn btn--small"
                                disabled={pendingId === sensor.id || !sensor.is_enabled}
                                onClick={() => runAction(sensor, "start")}
                              >
                                Запуск
                              </button>
                              <button
                                type="button"
                                className="btn btn--small"
                                disabled={pendingId === sensor.id}
                                onClick={() => runAction(sensor, "stop")}
                              >
                                Стоп
                              </button>
                            </div>
                            {message && (
                              <div className={message.tone === "ok" ? "hint" : "error-note error-note--inline"}>
                                {message.text}
                              </div>
                            )}
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}