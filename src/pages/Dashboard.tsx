import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { useAlertStream, useTelemetryFeed } from "../api/ws";
import type { Alert, DashboardSummary, Equipment, Sensor, TelemetryQuality } from "../api/types";
import {
  Badge,
  Empty,
  ErrorNote,
  Loading,
  SEVERITY_LABELS,
  STATUS_LABELS,
  formatTime,
  formatValue,
  type BadgeTone,
} from "../components/ui";

const QUALITY_LABELS: Record<TelemetryQuality, string> = {
  good: "норма",
  warning: "предупреждение",
  bad: "авария",
  invalid: "недостоверно",
};

const QUALITY_TONES: Record<TelemetryQuality, BadgeTone> = {
  good: "ok",
  warning: "warn",
  bad: "error",
  invalid: "neutral",
};

export function Dashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [error, setError] = useState<unknown>(null);
  const { latest, status: wsStatus } = useTelemetryFeed();

  const load = useCallback(() => {
    Promise.all([api.dashboard(), api.listSensors(), api.listEquipment(), api.listAlerts()])
      .then(([data, sensorList, equipmentList, alertList]) => {
        setSummary(data);
        setSensors(sensorList);
        setEquipment(equipmentList);
        setAlerts(alertList);
        setError(null);
      })
      .catch(setError);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Новое уведомление по WebSocket — обновляем данные.
  useAlertStream((event) => {
    if (event.type === "alert.created") load();
  });

  if (error != null) {
    return (
      <section className="card">
        <h1>Dashboard</h1>
        <ErrorNote error={error} />
        <button type="button" className="btn" onClick={load}>
          Повторить
        </button>
      </section>
    );
  }
  if (!summary) return <Loading />;

  const sensorById = new Map(sensors.map((sensor) => [sensor.id, sensor]));
  const equipmentById = new Map(equipment.map((item) => [item.id, item]));

  // Последние показания: REST-данные + обновления WebSocket поверх.
  const readings = sensors
    .map((sensor) => {
      const live = latest[sensor.id];
      const rest = summary.latest_telemetry.find((item) => item.sensor_id === sensor.id);
      const value = live ? live.value : rest?.value;
      const measuredAt = live ? live.measured_at : rest?.measured_at;
      const quality = live ? live.quality : rest?.quality;
      return { sensor, value, measuredAt, quality };
    })
    .filter(
      (row): row is { sensor: Sensor; value: number; measuredAt: string; quality: TelemetryQuality } =>
        row.value !== undefined && row.measuredAt !== undefined,
    )
    .sort((a, b) => new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime());

  const activeAlerts = alerts.filter((alert) => alert.status !== "resolved").slice(0, 10);
  const counts = summary.equipment;

  return (
    <>
      <div className="page-head">
        <h1>Dashboard</h1>
        <span className={`ws-indicator ws-indicator--${wsStatus}`}>
          <span className="ws-dot" />
          {wsStatus === "connected"
            ? "Real-time: онлайн"
            : wsStatus === "connecting"
              ? "Подключение к real-time…"
              : "Нет соединения (переподключение)"}
        </span>
      </div>

      <div className="cards-grid">
        <div className="stat-card stat-card--ok">
          <span className="stat-value">{counts.normal}</span>
          <span className="stat-label">Норма</span>
        </div>
        <div className="stat-card stat-card--warn">
          <span className="stat-value">{counts.warning}</span>
          <span className="stat-label">Предупреждение</span>
        </div>
        <div className="stat-card stat-card--error">
          <span className="stat-value">{counts.alarm}</span>
          <span className="stat-label">Авария</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{counts.inactive}</span>
          <span className="stat-label">Неактивно</span>
        </div>
      </div>

      <section className="card">
        <h2>
          Активные уведомления <Badge tone="error">{summary.active_alerts}</Badge>
        </h2>
        {activeAlerts.length === 0 ? (
          <Empty>Активных уведомлений нет.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Время</th>
                  <th>Датчик</th>
                  <th>Критичность</th>
                  <th>Статус</th>
                  <th>Сообщение</th>
                </tr>
              </thead>
              <tbody>
                {activeAlerts.map((alert) => (
                  <tr key={alert.id}>
                    <td>{formatTime(alert.triggered_at)}</td>
                    <td>{sensorById.get(alert.sensor_id)?.name ?? `#${alert.sensor_id}`}</td>
                    <td>
                      <Badge tone={alert.severity === "critical" ? "error" : "warn"}>
                        {SEVERITY_LABELS[alert.severity] ?? alert.severity}
                      </Badge>
                    </td>
                    <td>
                      <Badge tone={alert.status === "firing" ? "error" : "info"}>
                        {STATUS_LABELS[alert.status] ?? alert.status}
                      </Badge>
                    </td>
                    <td>{alert.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Последние показания датчиков</h2>
        {readings.length === 0 ? (
          <Empty>Показаний пока нет. Запустите эмуляцию на странице «Датчики».</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Датчик</th>
                  <th>Оборудование</th>
                  <th>Значение</th>
                  <th>Качество</th>
                  <th>Время измерения</th>
                </tr>
              </thead>
              <tbody>
                {readings.map((row) => (
                  <tr key={row.sensor.id}>
                    <td>{row.sensor.name}</td>
                    <td>{equipmentById.get(row.sensor.equipment_id)?.name ?? `#${row.sensor.equipment_id}`}</td>
                    <td>
                      {formatValue(row.value)} {row.sensor.unit}
                    </td>
                    <td>
                      <Badge tone={QUALITY_TONES[row.quality]}>{QUALITY_LABELS[row.quality]}</Badge>
                    </td>
                    <td>{formatTime(row.measuredAt)}</td>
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