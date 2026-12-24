import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { useAlertStream } from "../api/ws";
import { hasRole, useAuth } from "../auth";
import type { Alert, AlertStatus, Equipment, Sensor } from "../api/types";
import {
  Badge,
  Empty,
  ErrorNote,
  Loading,
  SEVERITY_LABELS,
  STATUS_LABELS,
  formatTime,
  type BadgeTone,
} from "../components/ui";

const STATUS_FILTERS: { value: AlertStatus | "all"; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "firing", label: "Активные" },
  { value: "acknowledged", label: "Подтверждено" },
  { value: "resolved", label: "Решено" },
];

const SEVERITY_TONE: Record<string, BadgeTone> = { warning: "warn", critical: "error" };
const STATUS_TONE: Record<string, BadgeTone> = { firing: "error", acknowledged: "info", resolved: "ok" };

export function Notifications() {
  const { role } = useAuth();
  // Подтверждение: Operator и Engineer; решение: Engineer и Admin (Backend проверяет права).
  const canAcknowledge = hasRole(role, "Operator", "Engineer");
  const canResolve = hasRole(role, "Engineer", "Admin");

  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [statusFilter, setStatusFilter] = useState<AlertStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api
      .listAlerts(statusFilter === "all" ? undefined : statusFilter)
      .then((data) => {
        setAlerts(data);
        setError(null);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [statusFilter]);

  useEffect(() => {
    load();
    // Справочники для подписей датчиков — одна загрузка.
    Promise.all([api.listSensors(), api.listEquipment()])
      .then(([sensorList, equipmentList]) => {
        setSensors(sensorList);
        setEquipment(equipmentList);
      })
      .catch(() => {
        /* справочники не критичны — покажем ID */
      });
  }, [load]);

  // WebSocket: новые уведомления — перезагрузка; изменения статуса — точечное обновление.
  useAlertStream((event) => {
    if (event.type === "alert.created") {
      load();
      return;
    }
    setAlerts((prev) =>
      prev.map((alert) => (alert.id === event.data.alert_id ? { ...alert, status: event.data.status } : alert)),
    );
  });

  const act = async (alert: Alert, action: "acknowledge" | "resolve") => {
    setBusyId(alert.id);
    setActionError(null);
    try {
      const updated =
        action === "acknowledge" ? await api.acknowledgeAlert(alert.id) : await api.resolveAlert(alert.id);
      setAlerts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  };

  const sensorById = new Map(sensors.map((sensor) => [sensor.id, sensor]));
  const equipmentById = new Map(equipment.map((item) => [item.id, item]));

  const sensorLabel = (sensorId: number) => {
    const sensor = sensorById.get(sensorId);
    if (!sensor) return `#${sensorId}`;
    const equipmentName = equipmentById.get(sensor.equipment_id)?.name;
    return equipmentName ? `${sensor.name} (${equipmentName})` : sensor.name;
  };

  return (
    <>
      <div className="page-head">
        <h1>Уведомления</h1>
        <label className="field">
          <span>Статус</span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as AlertStatus | "all")}>
            {STATUS_FILTERS.map((filter) => (
              <option key={filter.value} value={filter.value}>
                {filter.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ErrorNote error={error} />
      <ErrorNote error={actionError} />

      <section className="card">
        {loading ? (
          <Loading />
        ) : alerts.length === 0 ? (
          <Empty>Уведомлений нет.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Время</th>
                  <th>Датчик</th>
                  <th>Критичность</th>
                  <th>Сообщение</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((alert) => (
                  <tr key={alert.id}>
                    <td>{formatTime(alert.triggered_at)}</td>
                    <td>{sensorLabel(alert.sensor_id)}</td>
                    <td>
                      <Badge tone={SEVERITY_TONE[alert.severity] ?? "neutral"}>
                        {SEVERITY_LABELS[alert.severity] ?? alert.severity}
                      </Badge>
                    </td>
                    <td>{alert.message}</td>
                    <td>
                      <Badge tone={STATUS_TONE[alert.status] ?? "neutral"}>
                        {STATUS_LABELS[alert.status] ?? alert.status}
                      </Badge>
                    </td>
                    <td>
                      <div className="row-actions">
                        {alert.status === "firing" && canAcknowledge && (
                          <button
                            type="button"
                            className="btn btn--small"
                            disabled={busyId === alert.id}
                            onClick={() => act(alert, "acknowledge")}
                          >
                            Подтвердить
                          </button>
                        )}
                        {alert.status === "acknowledged" && canResolve && (
                          <button
                            type="button"
                            className="btn btn--small"
                            disabled={busyId === alert.id}
                            onClick={() => act(alert, "resolve")}
                          >
                            Решить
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