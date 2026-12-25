// Типы сущностей API. Соответствуют фактическим схемам Backend (репозиторий backend),
// а не docs/api-contract.md: см. расхождения в отчёте задачи.
// Поля Decimal (value, пороги) Backend может отдавать строками — перед вычислениями
// приводить через Number(), отображать можно как есть.

export type RoleName = "Operator" | "Engineer" | "Admin";

export interface Role {
  id: number;
  code: number;
  name: RoleName;
  description?: string | null;
}

export interface User {
  id: number;
  username: string;
  full_name: string;
  is_active: boolean;
  role: Role;
  created_at: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

// Формы управления пользователями (POST/PATCH /api/users, доступна только Admin).
export interface UserCreateForm {
  username: string;
  full_name: string;
  password: string;
  role_id: number;
  is_active: boolean;
}

export interface UserUpdateForm {
  full_name?: string;
  password?: string;
  role_id?: number;
  is_active?: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface Equipment {
  id: number;
  name: string;
  equipment_type: string;
  location: string;
  status: boolean; // true — активно, false — архив (деактивация без физического удаления)
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface EquipmentForm {
  name: string;
  equipment_type: string;
  location: string;
  status: boolean;
  description: string | null;
}

// Типы сигналов и единиц измерения из enums Backend (SignalType / SignalUnit).
export const SIGNAL_TYPES = ["temperature", "voltage", "current", "power", "frequency", "pressure"] as const;
export type SignalType = (typeof SIGNAL_TYPES)[number];

export const SIGNAL_UNITS = ["C", "V", "A", "W", "Hz", "Pa"] as const;
export type SignalUnit = (typeof SIGNAL_UNITS)[number];

export interface Sensor {
  id: number;
  equipment_id: number;
  name: string;
  signal_type: SignalType;
  unit: SignalUnit;
  min_value: number;
  max_value: number;
  warning_threshold: number;
  critical_threshold: number;
  sampling_interval: number; // интервал генерации показаний в секундах
  is_enabled: boolean;
}

export interface SensorForm {
  equipment_id: number;
  name: string;
  signal_type: SignalType;
  unit: SignalUnit;
  min_value: number;
  max_value: number;
  warning_threshold: number;
  critical_threshold: number;
  sampling_interval: number;
  is_enabled: boolean;
}

export type TelemetryQuality = "good" | "warning" | "bad" | "invalid";

export interface TelemetryReading {
  id: number;
  sensor_id: number;
  value: number;
  measured_at: string; // ISO 8601, UTC (timestamptz)
  quality: TelemetryQuality;
}

export type AlertSeverity = "warning" | "critical";
export type AlertStatus = "firing" | "acknowledged" | "resolved";

export interface Alert {
  id: number;
  sensor_id: number;
  telemetry_id: number;
  severity: AlertSeverity;
  status: AlertStatus;
  message: string;
  triggered_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
  acknowledged_by_id: number | null;
}

export interface EventLogEntry {
  id: number;
  // Backend использует общий enum EventType (включая значения других проектов),
  // поэтому в UI тип события — обычная строка.
  event_type: string;
  details: Record<string, unknown> | null;
  created_at: string;
  user_id: number | null;
  equipment_id: number | null;
  sensor_id: number | null;
}

export interface DashboardSummary {
  equipment: { normal: number; warning: number; alarm: number; inactive: number };
  latest_telemetry: TelemetryReading[];
  active_alerts: number;
  websocket_status: string;
}

// Ответ POST /api/sensors/{id}/start и /stop.
export interface EmulationControlResponse {
  session_id: number;
  status: string;
}