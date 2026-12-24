# IMS Frontend

React + TypeScript + Vite — интерфейс Industrial Equipment Monitoring System.

## Запуск

```bash
pnpm install
pnpm dev
```

Менеджер пакетов: pnpm (зафиксирован в `packageManager` в package.json).

Приложение: http://localhost:5173. В dev-режиме Vite проксирует `/api` и `/ws` на backend http://localhost:8000 (репозиторий `backend`).

## Структура

- `src/api/` — типы API, fetch-клиент с JWT, WebSocket-клиент показаний и уведомлений.
- `src/auth.tsx` — контекст авторизации, защита маршрутов, проверка ролей.
- `src/pages/` — страницы Dashboard, Equipment, Sensors, Statistics, Notifications, Event Log, Login.
- `src/components/ui.tsx` — переиспользуемые элементы (бейджи, загрузка, форматирование).
- `src/App.tsx` — маршрутизация (react-router-dom) и боковая навигация.
- `src/styles.css` — тёмная индустриальная тема: переменные цветов, карточки, навигация.

## Сборка Docker

```bash
docker build -t ims-frontend .
docker run -p 8080:80 ims-frontend
```

Двухэтапная сборка: stage 1 — node + pnpm (`pnpm build`), stage 2 — nginx с готовыми статическими файлами. Nginx раздаёт SPA и проксирует `/api` и `/ws` на сервис `backend:8000` (имя сервиса задаётся docker-compose из репозитория `ims-project`).