import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { useTelemetryStream } from "../api/ws";
import type { Sensor } from "../api/types";
import { Empty, ErrorNote, Loading, SIGNAL_TYPE_LABELS, formatTime, formatValue } from "../components/ui";

// Выбор периода: значение — количество последних минут истории.
const RANGES = [
  { label: "15 мин", minutes: 15 },
  { label: "1 час", minutes: 60 },
  { label: "24 часа", minutes: 1440 },
  { label: "7 дней", minutes: 10080 },
] as const;

interface Point {
  measuredAt: string;
  value: number;
}

// Хенд-писанный SVG-график без библиотек (согласно ТЗ — не добавлять библиотеку без согласования).
function LineChart({ points, unit }: { points: Point[]; unit: string }) {
  const W = 920;
  const H = 300;
  const PAD = { top: 14, right: 14, bottom: 28, left: 60 };

  const values = points.map((p) => p.value);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi === lo) {
    lo -= 1;
    hi += 1;
  } else {
    const pad = (hi - lo) * 0.1;
    lo -= pad;
    hi += pad;
  }

  const x = (i: number) =>
    points.length <= 1 ? PAD.left + (W - PAD.left - PAD.right) / 2 : PAD.left + ((W - PAD.left - PAD.right) * i) / (points.length - 1);
  const y = (v: number) => PAD.top + (H - PAD.top - PAD.bottom) * (1 - (v - lo) / (hi - lo));

  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ");

  const gridValues = [hi, (hi + lo) / 2, lo];

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`График показаний, единица: ${unit}`}>
      {gridValues.map((v, i) => (
        <g key={i}>
          <line className="chart-grid" x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} />
          <text className="chart-label" x={PAD.left - 8} y={y(v) + 4} textAnchor="end">
            {formatValue(v)}
          </text>
        </g>
      ))}
      {points.length === 1 ? (
        <circle className="chart-point" cx={x(0)} cy={y(points[0].value)} r={4} />
      ) : (
        <polyline className="chart-line" points={line} />
      )}
      {points.length > 0 && (
        <>
          <text className="chart-label" x={x(0)} y={H - 8} textAnchor="start">
            {formatTime(points[0].measuredAt)}
          </text>
          <text className="chart-label" x={x(points.length - 1)} y={H - 8} textAnchor="end">
            {formatTime(points[points.length - 1].measuredAt)}
          </text>
        </>
      )}
    </svg>
  );
}

export function Statistics() {
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [sensorId, setSensorId] = useState<number | null>(null);
  const [minutes, setMinutes] = useState(60);
  const [points, setPoints] = useState<Point[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    api
      .listSensors()
      .then((data) => {
        setSensors(data);
        setSensorId((prev) => prev ?? data[0]?.id ?? null);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  const load = useCallback(() => {
    if (sensorId === null) return;
    setLoading(true);
    api
      .listTelemetry(sensorId, minutes)
      .then((data) => {
        // API отдаёт DESC (новые первыми) — разворачиваем для графика.
        setPoints(data.map((t) => ({ measuredAt: t.measured_at, value: Number(t.value) })).reverse());
        setError(null);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [sensorId, minutes]);

  useEffect(() => {
    load();
  }, [load]);

  // Live-обновления текущего датчика добавляем в конец графика.
  useTelemetryStream((data) => {
    if (data.sensor_id !== sensorId) return;
    setPoints((prev) => [...prev.slice(-1999), { measuredAt: data.measured_at, value: data.value }]);
  });

  const stats = useMemo(() => {
    if (points.length === 0) return null;
    const values = points.map((p) => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
    return { min, max, avg, last: points[points.length - 1].value };
  }, [points]);

  const sensor = sensors.find((item) => item.id === sensorId);

  if (loading && points.length === 0) return <Loading />;

  return (
    <>
      <div className="page-head">
        <h1>Статистика</h1>
        <div className="range-buttons">
          {RANGES.map((range) => (
            <button
              key={range.minutes}
              type="button"
              className={`btn btn--small${minutes === range.minutes ? " btn--primary" : ""}`}
              onClick={() => setMinutes(range.minutes)}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      <ErrorNote error={error} />

      {sensors.length === 0 ? (
        <section className="card">
          <Empty>Датчиков нет. Создайте датчик, чтобы увидеть статистику.</Empty>
        </section>
      ) : (
        <>
          <section className="card">
            <label className="field">
              <span>Датчик</span>
              <select value={sensorId ?? ""} onChange={(e) => setSensorId(Number(e.target.value))}>
                {sensors.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({SIGNAL_TYPE_LABELS[item.signal_type] ?? item.signal_type})
                  </option>
                ))}
              </select>
            </label>
          </section>

          {stats && (
            <div className="cards-grid">
              <div className="stat-card stat-card--ok">
                <span className="stat-value">{formatValue(stats.last)}</span>
                <span className="stat-label">Текущее, {sensor?.unit}</span>
              </div>
              <div className="stat-card">
                <span className="stat-value">{formatValue(stats.min)}</span>
                <span className="stat-label">Минимум, {sensor?.unit}</span>
              </div>
              <div className="stat-card stat-card--warn">
                <span className="stat-value">{formatValue(stats.avg)}</span>
                <span className="stat-label">Среднее, {sensor?.unit}</span>
              </div>
              <div className="stat-card stat-card--error">
                <span className="stat-value">{formatValue(stats.max)}</span>
                <span className="stat-label">Максимум, {sensor?.unit}</span>
              </div>
            </div>
          )}

          <section className="card">
            <h2>Показания за выбранный период</h2>
            {loading ? (
              <Loading />
            ) : points.length === 0 ? (
              <Empty>Нет показаний за выбранный период. Запустите эмуляцию на странице «Датчики».</Empty>
            ) : (
              <>
                <LineChart points={points} unit={sensor?.unit ?? ""} />
                <p className="hint">Всего точек: {points.length}. Период: {RANGES.find((r) => r.minutes === minutes)?.label}.</p>
              </>
            )}
          </section>
        </>
      )}
    </>
  );
}