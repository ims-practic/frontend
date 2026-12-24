// Небольшие переиспользуемые UI-элементы и форматтеры.

import type { ReactNode } from "react";

export function Loading() {
  return <p className="muted">Загрузка…</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="muted">{children}</p>;
}

export function ErrorNote({ error }: { error: unknown }) {
  if (error == null) return null;
  const message = error instanceof Error ? error.message : String(error);
  return <p className="error-note">{message}</p>;
}

export type BadgeTone = "ok" | "warn" | "error" | "info" | "neutral";

export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleString("ru-RU");
}

// Decimal может приехать строкой — приводим через Number() перед отображением.
export function formatValue(value: number | string): string {
  return Number(value).toLocaleString("ru-RU", { maximumFractionDigits: 3 });
}