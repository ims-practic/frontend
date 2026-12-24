// REST-клиент: обёртка над fetch, JWT из localStorage, обработка ошибок.
// На 401/403 (кроме самой попытки входа) токен сбрасывается и пользователь
// перенаправляется на страницу входа.

import type {
  Alert,
  AlertStatus,
  DashboardSummary,
  EmulationControlResponse,
  Equipment,
  EquipmentForm,
  EventLogEntry,
  LoginRequest,
  Sensor,
  SensorForm,
  TelemetryReading,
  TokenResponse,
  User,
  UserCreateForm,
  UserUpdateForm,
} from "./types";

const TOKEN_KEY = "ims_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// FastAPI отдаёт detail как строку или как массив {msg} при ошибке валидации (422).
function extractMessage(body: unknown, fallback: string): string {
  if (body && typeof body === "object") {
    const detail = (body as { detail?: unknown }).detail;
    if (typeof detail === "string" && detail) return detail;
    if (Array.isArray(detail)) {
      const messages = detail.map((item) =>
        item && typeof item === "object" && "msg" in item ? String((item as { msg: unknown }).msg) : String(item),
      );
      if (messages.length > 0) return messages.join("; ");
    }
  }
  return fallback;
}

type Params = Record<string, string | number | boolean | undefined>;

function withParams(path: string, params?: Params): string {
  if (!params) return path;
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join("&");
  return query ? `${path}?${query}` : path;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Backend недоступен: проверьте, запущен ли сервер (localhost:8000).");
  }

  // Протухший/неверный токен или нет прав — разлогин и переход на страницу входа.
  if (
    (response.status === 401 || response.status === 403) &&
    !path.startsWith("/api/auth/login") &&
    location.pathname !== "/login"
  ) {
    clearToken();
    location.href = "/login";
  }

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      // Пустое тело ответа — используем fallback.
    }
    throw new ApiError(response.status, extractMessage(payload, `Ошибка запроса (${response.status}).`));
  }

  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  // Аутентификация.
  login: (payload: LoginRequest) => request<TokenResponse>("POST", "/api/auth/login", payload),
  me: () => request<User>("GET", "/api/auth/me"),

  // Оборудование.
  listEquipment: (params?: { search?: string; status?: boolean }) =>
    request<Equipment[]>("GET", withParams("/api/equipment", { ...params, page_size: 200 })),
  createEquipment: (data: EquipmentForm) => request<Equipment>("POST", "/api/equipment", data),
  updateEquipment: (id: number, data: Partial<EquipmentForm>) =>
    request<Equipment>("PATCH", `/api/equipment/${id}`, data),
  deleteEquipment: (id: number) => request<void>("DELETE", `/api/equipment/${id}`),

  // Датчики.
  listSensors: () => request<Sensor[]>("GET", withParams("/api/sensors", { page_size: 200 })),
  listEquipmentSensors: (equipmentId: number) => request<Sensor[]>("GET", `/api/equipment/${equipmentId}/sensors`),
  createSensor: (data: SensorForm) => request<Sensor>("POST", "/api/sensors", data),
  updateSensor: (id: number, data: Partial<SensorForm>) => request<Sensor>("PATCH", `/api/sensors/${id}`, data),
  startEmulation: (sensorId: number) => request<EmulationControlResponse>("POST", `/api/sensors/${sensorId}/start`),
  stopEmulation: (sensorId: number) => request<EmulationControlResponse>("POST", `/api/sensors/${sensorId}/stop`),

  // Показания.
  listTelemetry: (sensorId: number, lastMinutes?: number) =>
    request<TelemetryReading[]>(
      "GET",
      withParams("/api/telemetry", { sensor_id: sensorId, last_minutes: lastMinutes, page_size: 500 }),
    ),

  // Уведомления.
  listAlerts: (status?: AlertStatus) => request<Alert[]>("GET", withParams("/api/alerts", { status, page_size: 200 })),
  acknowledgeAlert: (id: number) => request<Alert>("POST", `/api/alerts/${id}/acknowledge`),
  resolveAlert: (id: number) => request<Alert>("POST", `/api/alerts/${id}/resolve`),

  // Журнал событий.
  listEvents: (params: {
    start?: string;
    end?: string;
    equipment_id?: number;
    event_type?: string;
    page?: number;
  }) => request<EventLogEntry[]>("GET", withParams("/api/events", { ...params, page_size: 100 })),

  // Сводка для Dashboard.
  dashboard: () => request<DashboardSummary>("GET", "/api/dashboard"),

  // Пользователи (эндпоинты только для роли Admin; для остальных — 403).
  listUsers: () => request<User[]>("GET", withParams("/api/users", { page_size: 200 })),
  createUser: (data: UserCreateForm) => request<User>("POST", "/api/users", data),
  updateUser: (id: number, data: UserUpdateForm) => request<User>("PATCH", `/api/users/${id}`, data),
};