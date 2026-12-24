// WebSocket-клиент для /ws/telemetry: одно общее соединение на всех подписчиков,
// автопереподключение с экспоненциальной задержкой. Токен передаётся в подпротоколе
// Sec-WebSocket-Protocol ("bearer", <token>), а не в query-параметре — чтобы не
// светиться в логах; при неверном токене Backend отклоняет соединение.

import { useEffect, useRef, useState } from "react";
import { getToken } from "./client";
import type { AlertSeverity, AlertStatus, TelemetryQuality } from "./types";

export type ConnectionStatus = "connecting" | "connected" | "disconnected";

export interface TelemetryData {
  sensor_id: number;
  value: number;
  quality: TelemetryQuality;
  measured_at: string;
}

export type TelemetryUpdatedEvent = { type: "telemetry.updated"; data: TelemetryData };
export type AlertCreatedEvent = {
  type: "alert.created";
  data: { alert_id: number; sensor_id: number; severity: AlertSeverity; status: AlertStatus };
};
export type AlertUpdatedEvent = { type: "alert.updated"; data: { alert_id: number; status: AlertStatus } };
export type WsEvent = TelemetryUpdatedEvent | AlertCreatedEvent | AlertUpdatedEvent;

type EventHandler = (event: WsEvent) => void;
type StatusHandler = (status: ConnectionStatus) => void;

const MAX_BACKOFF_MS = 15_000;

let socket: WebSocket | null = null;
let connectionStatus: ConnectionStatus = "disconnected";
let attempts = 0;
let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
const eventHandlers = new Set<EventHandler>();
const statusHandlers = new Set<StatusHandler>();

function setStatus(next: ConnectionStatus): void {
  connectionStatus = next;
  for (const handler of statusHandlers) handler(next);
}

function isWsEvent(value: unknown): value is WsEvent {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof (value as { type: unknown }).type === "string"
  );
}

function scheduleReconnect(): void {
  if (eventHandlers.size === 0) return;
  const delay = Math.min(1000 * 2 ** attempts, MAX_BACKOFF_MS);
  attempts += 1;
  reconnectTimer = setTimeout(openSocket, delay);
}

function openSocket(): void {
  const token = getToken();
  if (!token) {
    setStatus("disconnected");
    return;
  }
  setStatus("connecting");
  const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws/telemetry`;
  const ws = new WebSocket(url, ["bearer", token]);
  socket = ws;
  ws.onopen = () => {
    attempts = 0;
    setStatus("connected");
  };
  ws.onmessage = (message) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(String(message.data));
    } catch {
      return; // Не JSON — игнорируем.
    }
    if (!isWsEvent(parsed)) return;
    for (const handler of eventHandlers) handler(parsed);
  };
  ws.onclose = () => {
    // Устаревший сокет (заменён новым, напр. при StrictMode-remount) — не переподключаться.
    if (socket !== ws) return;
    socket = null;
    if (eventHandlers.size === 0) return;
    setStatus("disconnected");
    scheduleReconnect();
  };
  ws.onerror = () => ws.close();
}

function subscribe(handler: EventHandler): () => void {
  eventHandlers.add(handler);
  if (eventHandlers.size === 1) openSocket();
  return () => {
    eventHandlers.delete(handler);
    if (eventHandlers.size === 0) {
      clearTimeout(reconnectTimer);
      const ws = socket;
      socket = null;
      setStatus("disconnected");
      if (ws?.readyState === WebSocket.OPEN) {
        ws.close();
      } else if (ws) {
        // StrictMode-remount: закрывать CONNECTING-сокет нельзя — браузер логирует
        // "WebSocket is closed before the connection is established". Закроем при open.
        ws.onopen = () => ws.close();
      }
    }
  };
}

function subscribeStatus(handler: StatusHandler): () => void {
  statusHandlers.add(handler);
  return () => statusHandlers.delete(handler);
}

// Последние показания по каждому датчику + статус соединения (для Dashboard и Sensors).
export function useTelemetryFeed(): { latest: Record<number, TelemetryData>; status: ConnectionStatus } {
  const [latest, setLatest] = useState<Record<number, TelemetryData>>({});
  const [status, setStatusState] = useState<ConnectionStatus>(connectionStatus);
  useEffect(() => {
    const offEvent = subscribe((event) => {
      if (event.type === "telemetry.updated") {
        setLatest((prev) => ({ ...prev, [event.data.sensor_id]: event.data }));
      }
    });
    const offStatus = subscribeStatus(setStatusState);
    return () => {
      offEvent();
      offStatus();
    };
  }, []);
  return { latest, status };
}

// Колбэк на каждое новое показание — для живого обновления графика (Statistics).
export function useTelemetryStream(handler: (data: TelemetryData) => void): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(
    () =>
      subscribe((event) => {
        if (event.type === "telemetry.updated") ref.current(event.data);
      }),
    [],
  );
}

// Колбэк на события уведомлений (создано/изменено статус) — для Notifications и Dashboard.
export function useAlertStream(handler: (event: AlertCreatedEvent | AlertUpdatedEvent) => void): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(
    () =>
      subscribe((event) => {
        if (event.type !== "telemetry.updated") ref.current(event);
      }),
    [],
  );
}