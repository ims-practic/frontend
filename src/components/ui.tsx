// Небольшие переиспользуемые UI-элементы и форматтеры.

import { useEffect, useRef, type ReactNode } from "react";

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

// Русские подписи для enum-значений API (в API значения остаются на английском).
export const SEVERITY_LABELS: Record<string, string> = {
  warning: "Предупреждение",
  critical: "Критично",
};

export const STATUS_LABELS: Record<string, string> = {
  firing: "Активно",
  acknowledged: "Подтверждено",
  resolved: "Решено",
};

// Русские подписи ролей API (в API значения остаются на английском).
export const ROLE_LABELS: Record<string, string> = {
  Operator: "Оператор",
  Engineer: "Инженер",
  Admin: "Администратор",
};

export const SIGNAL_TYPE_LABELS: Record<string, string> = {
  temperature: "Температура",
  voltage: "Напряжение",
  current: "Ток",
  power: "Мощность",
  frequency: "Частота",
  pressure: "Давление",
};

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

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

// Тематическое диалоговое подтверждение вместо window.confirm:
// Escape и клик по подложке отменяют, фокус встаёт на кнопку подтверждения.
export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    confirmRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="confirm-dialog-title">
        <h2 id="confirm-dialog-title">{title}</h2>
        <p>{message}</p>
        <div className="row-actions">
          <button ref={confirmRef} type="button" className="btn btn--primary" onClick={onConfirm}>
            {confirmLabel}
          </button>
          <button type="button" className="btn" onClick={onCancel}>
            Отмена
          </button>
        </div>
      </div>
    </div>
  );
}